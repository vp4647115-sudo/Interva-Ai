import { API_ORIGIN } from "@/lib/api-base";
import type { ATSJob } from "@/services/atsJobs";

export type PublicATSJob = Omit<
  ATSJob,
  "organization_id" | "status" | "created_at" | "updated_at"
> & {
  company_website: string;
};

export type PublicJobResult =
  | { ok: true; job: PublicATSJob }
  | { ok: false; notFound: boolean; message: string };

async function fetchPublicJobs(path: string): Promise<
  | { ok: true; jobs: PublicATSJob[] }
  | { ok: false; message: string }
> {
  let response: Response;
  try {
    response = await fetch(`${API_ORIGIN}/api/ats/jobs${path}`, {
      next: { revalidate: 300 },
    });
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    return { ok: false, message: "Open positions are temporarily unavailable. Please try again later." };
  }

  if (!response.ok) {
    return {
      ok: false,
      message: response.status === 404
        ? "Open positions are currently unavailable."
        : "We couldn't load open positions. Please try again later.",
    };
  }

  const data: unknown = await response.json().catch(() => null);
  if (!Array.isArray(data)) {
    return { ok: false, message: "The job service returned an invalid response." };
  }
  return { ok: true, jobs: data as PublicATSJob[] };
}

export async function listPublicATSJobs() {
  return fetchPublicJobs("");
}

export async function getPublicATSJob(id: string): Promise<PublicJobResult> {
  const response = await fetch(`${API_ORIGIN}/api/ats/jobs/${encodeURIComponent(id)}`, {
    next: { revalidate: 300 },
  }).catch((error: unknown) => {
    if (!(error instanceof TypeError)) throw error;
    return null;
  });

  if (!response) {
    return {
      ok: false,
      notFound: false,
      message: "This job is temporarily unavailable. Please try again later.",
    };
  }
  if (response.status === 404) {
    return { ok: false, notFound: true, message: "This job is no longer available." };
  }
  if (!response.ok) {
    return {
      ok: false,
      notFound: false,
      message: "We couldn't load this job. Please try again later.",
    };
  }

  const job: unknown = await response.json().catch(() => null);
  if (!job || typeof job !== "object" || !("id" in job)) {
    return {
      ok: false,
      notFound: false,
      message: "The job service returned an invalid response.",
    };
  }
  return { ok: true, job: job as PublicATSJob };
}
