import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Footer } from "@/components/marketing/Footer";
import { TopNav } from "@/components/marketing/TopNav";
import { CertificatePreviewView } from "@/components/certificates/CertificatePreviewView";
import { createPageMetadata } from "@/lib/seo";
import { getSharedCertificate } from "@/services/publicCertificates";

type SharedCertificatePageProps = { params: Promise<{ shareToken: string }> };

export async function generateMetadata({
  params,
}: SharedCertificatePageProps): Promise<Metadata> {
  const { shareToken } = await params;
  return {
    ...createPageMetadata({
    title: "Shared Certificate | IntervAi",
    description: "View a certificate shared by its owner.",
    path: `/certificate/${encodeURIComponent(shareToken)}`,
    noIndex: true,
    }),
    referrer: "no-referrer",
  };
}

export default async function SharedCertificatePage({
  params,
}: SharedCertificatePageProps) {
  const { shareToken } = await params;
  const result = await getSharedCertificate(shareToken);
  if (!result.ok && result.notFound) notFound();

  return (
    <>
      <TopNav />
      <main className="min-h-[65vh] bg-background">
        <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          {!result.ok ? (
            <section
              role="alert"
              className="rounded-card border border-error/20 bg-error-soft p-6 text-sm text-error"
            >
              This shared certificate is temporarily unavailable. Please try again later.
            </section>
          ) : (
            <article className="rounded-card border border-border bg-white p-5 shadow-card sm:p-8">
              <p className="text-sm font-bold text-primary">Shared certificate</p>
              <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-primary sm:text-4xl">
                {result.certificate.name}
              </h1>
              {result.certificate.issuer && (
                <p className="mt-2 text-sm text-ink-secondary">
                  Issued by {result.certificate.issuer}
                </p>
              )}

              <dl className="mt-6 grid gap-3 rounded-xl bg-surface-alt p-4 text-sm sm:grid-cols-2">
                {result.certificate.cert_id && (
                  <div>
                    <dt className="font-bold text-ink-primary">Credential ID</dt>
                    <dd className="mt-1 break-all text-ink-secondary">{result.certificate.cert_id}</dd>
                  </div>
                )}
                {result.certificate.issue_date && (
                  <div>
                    <dt className="font-bold text-ink-primary">Issue date</dt>
                    <dd className="mt-1 text-ink-secondary">
                      {new Date(`${result.certificate.issue_date}T00:00:00`).toLocaleDateString()}
                    </dd>
                  </div>
                )}
                {result.certificate.expiration_date && (
                  <div>
                    <dt className="font-bold text-ink-primary">Expiration date</dt>
                    <dd className="mt-1 text-ink-secondary">
                      {new Date(`${result.certificate.expiration_date}T00:00:00`).toLocaleDateString()}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="font-bold text-ink-primary">Verification</dt>
                  <dd className="mt-1 text-ink-secondary">
                    Not verified by the issuing organization
                  </dd>
                </div>
                <div>
                  <dt className="font-bold text-ink-primary">Verification source</dt>
                  <dd className="mt-1 text-ink-secondary">No official issuer check is configured</dd>
                </div>
                <div>
                  <dt className="font-bold text-ink-primary">Last checked</dt>
                  <dd className="mt-1 text-ink-secondary">
                    {result.certificate.last_checked_at
                      ? new Date(result.certificate.last_checked_at).toLocaleString()
                      : "Not checked"}
                  </dd>
                </div>
              </dl>

              <section className="mt-8">
                <h2 className="mb-3 text-lg font-bold text-ink-primary">Certificate preview</h2>
                <CertificatePreviewView
                  title={result.certificate.name}
                  sourceUrl={result.certificate.link}
                  previewUrl={result.certificate.preview_metadata?.preview_url ?? null}
                  previewMode={result.certificate.preview_metadata?.preview_mode ?? "link"}
                />
                <p className="mt-3 text-xs leading-5 text-ink-secondary">
                  A preview only displays content provided by the source. It does not confirm that
                  the certificate is authentic, current, or issued to a particular person.
                </p>
              </section>
            </article>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
