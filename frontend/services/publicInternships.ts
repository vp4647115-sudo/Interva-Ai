import { API_ORIGIN } from "@/lib/api-base";
import type { Internship } from "@/services/api";

export type PublicInternshipResult =
  | { ok: true; internship: Internship }
  | { ok: false; notFound: boolean; message: string };

export async function getPublicInternship(id: string): Promise<PublicInternshipResult> {
  let response: Response | null;
  try {
    response = await fetch(`${API_ORIGIN}/api/internships/${encodeURIComponent(id)}`, {
      next: { revalidate: 300 },
    });
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    return {
      ok: false,
      notFound: false,
      message: "This internship is temporarily unavailable. Please try again later.",
    };
  }

  if (response.status === 404) {
    return { ok: false, notFound: true, message: "This internship is no longer available." };
  }
  if (!response.ok) {
    return {
      ok: false,
      notFound: false,
      message: "We couldn't load this internship. Please try again later.",
    };
  }

  const listing: unknown = await response.json().catch(() => null);
  if (!listing || typeof listing !== "object" || !("id" in listing) || !("title" in listing)) {
    return {
      ok: false,
      notFound: false,
      message: "The internship service returned an invalid response.",
    };
  }
  return { ok: true, internship: listing as Internship };
}
