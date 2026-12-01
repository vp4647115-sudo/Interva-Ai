import type { MetadataRoute } from "next";
import { API_ORIGIN } from "@/lib/api-base";
import { SITE_URL } from "@/lib/site";

const publicRoutes = [
  "",
  "/about",
  "/blog",
  "/careers",
  "/contact",
  "/cookies",
  "/documentation",
  "/faq",
  "/help-center",
  "/interview-guides",
  "/press-kit",
  "/privacy",
  "/question-bank",
  "/open-positions",
  "/terms",
];

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date();
  const staticEntries: MetadataRoute.Sitemap = publicRoutes.map((route) => ({
    url: new URL(route || "/", SITE_URL).toString(),
    lastModified,
    changeFrequency: route === "" ? ("weekly" as const) : ("monthly" as const),
    priority: route === "" ? 1 : 0.6,
  }));

  let publishedJobs: Array<{ id: string; published_at: string }> = [];
  try {
    const response = await fetch(`${API_ORIGIN}/api/ats/jobs`, {
      next: { revalidate },
    });
    if (response.ok) {
      const payload: unknown = await response.json();
      if (Array.isArray(payload)) {
        publishedJobs = payload.filter(
          (job): job is { id: string; published_at: string } =>
            typeof job === "object" &&
            job !== null &&
            "id" in job &&
            typeof job.id === "string" &&
            "published_at" in job &&
            typeof job.published_at === "string",
        );
      }
    } else if (response.status !== 404) {
      console.warn(`Sitemap could not load public ATS jobs (HTTP ${response.status}).`);
    }
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    console.warn("Sitemap could not load public ATS jobs from the API.");
  }

  return [
    ...staticEntries,
    ...publishedJobs.map((job) => ({
      url: new URL(`/open-positions/${encodeURIComponent(job.id)}`, SITE_URL).toString(),
      lastModified: new Date(job.published_at),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
