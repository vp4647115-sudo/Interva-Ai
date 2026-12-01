import { API_ORIGIN } from "@/lib/api-base";

export type SharedCertificate = {
  name: string;
  issuer: string | null;
  cert_id: string | null;
  link: string;
  issue_date: string | null;
  expiration_date: string | null;
  certificate_type: string;
  verification_status: string;
  preview_metadata: {
    provider: string | null;
    preview_mode: "pdf" | "image" | "provider_preview" | "link" | null;
    preview_url: string | null;
  } | null;
  last_checked_at: string | null;
};

export type SharedCertificateResult =
  | { ok: true; certificate: SharedCertificate }
  | { ok: false; notFound: boolean };

export async function getSharedCertificate(token: string): Promise<SharedCertificateResult> {
  let response: Response;
  try {
    response = await fetch(
      `${API_ORIGIN}/api/public-certificates/${encodeURIComponent(token)}`,
      { cache: "no-store" },
    );
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    return { ok: false, notFound: false };
  }

  if (response.status === 404) return { ok: false, notFound: true };
  if (!response.ok) return { ok: false, notFound: false };

  const data: unknown = await response.json().catch(() => null);
  if (!data || typeof data !== "object" || !("name" in data) || !("link" in data)) {
    return { ok: false, notFound: false };
  }
  return { ok: true, certificate: data as SharedCertificate };
}
