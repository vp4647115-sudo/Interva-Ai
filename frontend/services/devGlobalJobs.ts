import type { Job } from "@/services/jobs";

const ENDPOINT = "https://devglobaljobs.com/api/v1/jobs";
const LIMIT = 25;

export type DevGlobalJobsTab = "jobs" | "internships";

interface DevGlobalJob {
  id: number;
  title: string;
  organization: string | null;
  location: string | null;
  country: string | null;
  category: string | null;
  skillCategory: string | null;
  jobType: string | null;
  salary: string | null;
  descriptionExcerpt: string | null;
  postedAt: string | null;
  url: string;
}

interface DevGlobalJobsResponse {
  meta: { total: number; limit: number; offset: number; hasMore: boolean };
  jobs: DevGlobalJob[];
}

export interface DevGlobalJobsFilters {
  tab: DevGlobalJobsTab;
  query: string;
  country: string;
  category: string;
  offset: number;
}

export interface DevGlobalJobsResult { jobs: Job[]; total: number; hasMore: boolean; }

function textFromHtml(value: string | null): string | null {
  if (!value) return null;
  // Some provider records contain HTML while others contain HTML encoded once or
  // twice. Decode first, then remove the markup so cards never render tag text.
  let text = value;
  for (let pass = 0; pass < 2; pass += 1) {
    const previous = text;
    text = text
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
      .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(parseInt(code, 10)));
    if (text === previous) break;
  }
  return text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() || null;
}

function toJob(item: DevGlobalJob): Job {
  return {
    id: `dev-global-jobs-${item.id}`, title: item.title, company: item.organization, companyLogo: null,
    location: item.location, country: item.country, city: null,
    workplaceType: item.location?.toLowerCase().includes("remote") ? "Remote" : null,
    employmentType: item.jobType, salaryMin: null, salaryMax: null, salaryCurrency: null, salaryText: item.salary,
    description: textFromHtml(item.descriptionExcerpt),
    skills: [item.category, item.skillCategory].filter((value): value is string => Boolean(value)),
    postedAt: item.postedAt, source: "Dev Global Jobs", applyUrl: item.url,
  };
}

/** Uses only the provider's documented, CORS-enabled display API. */
export async function getDevGlobalJobs(filters: DevGlobalJobsFilters, signal?: AbortSignal): Promise<DevGlobalJobsResult> {
  const params = new URLSearchParams({ limit: String(LIMIT), offset: String(filters.offset) });
  if (filters.country) params.set("country", filters.country);
  if (filters.category) params.set("category", filters.category);
  // The API provides no internship type parameter; its documented search filter keeps
  // this tab limited to live provider listings matching "internship".
  const search = filters.tab === "internships" ? ["internship", filters.query].filter(Boolean).join(" ") : filters.query;
  if (search) params.set("search", search);
  const response = await fetch(`${ENDPOINT}?${params.toString()}`, { signal });
  const data = await response.json().catch(() => null) as DevGlobalJobsResponse | null;
  if (!response.ok || !data || !Array.isArray(data.jobs) || !data.meta) throw new Error("Dev Global Jobs is unavailable right now.");
  return { jobs: data.jobs.map(toJob), total: data.meta.total, hasMore: data.meta.hasMore };
}
