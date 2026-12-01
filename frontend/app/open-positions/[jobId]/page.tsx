import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Footer } from "@/components/marketing/Footer";
import { TopNav } from "@/components/marketing/TopNav";
import { getPublicATSJob } from "@/services/publicATSJobs";
import { createPageMetadata } from "@/lib/seo";

type JobPageProps = { params: Promise<{ jobId: string }> };

export async function generateMetadata({ params }: JobPageProps): Promise<Metadata> {
  const { jobId } = await params;
  const result = await getPublicATSJob(jobId);
  if (!result.ok) {
    return createPageMetadata({
      title: "Job Not Found | IntervAi",
      description: "This job posting is no longer available.",
      path: `/open-positions/${encodeURIComponent(jobId)}`,
      noIndex: true,
    });
  }
  const { job } = result;
  const description = `${job.title} at ${job.company_name} in ${job.location}. View role details and requirements.`;
  return createPageMetadata({
    title: `${job.title} at ${job.company_name} | IntervAi`,
    description: description.slice(0, 160),
    path: `/open-positions/${encodeURIComponent(job.id)}`,
  });
}

export default async function PublicJobPage({ params }: JobPageProps) {
  const { jobId } = await params;
  const result = await getPublicATSJob(jobId);
  if (!result.ok && result.notFound) notFound();

  return (
    <>
      <TopNav />
      <main className="min-h-[65vh] bg-background">
        <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          <Link href="/open-positions" className="text-sm font-bold text-primary hover:underline">
            ← All open positions
          </Link>
          {!result.ok ? (
            <div role="alert" className="mt-6 rounded-card border border-error/20 bg-error-soft p-5 text-sm text-error">
              {result.message}
            </div>
          ) : (
            <article className="mt-6 rounded-card border border-border bg-white p-5 shadow-card sm:p-8">
              <p className="text-sm font-bold text-primary">{result.job.company_name}</p>
              <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-primary sm:text-4xl">
                {result.job.title}
              </h1>
              <p className="mt-3 text-sm text-ink-secondary">
                {result.job.location} · {result.job.employment_type.replaceAll("_", " ")}
                {result.job.department ? ` · ${result.job.department}` : ""}
              </p>

              <div className="mt-6 grid gap-3 rounded-xl bg-surface-alt p-4 text-sm sm:grid-cols-2">
                {result.job.experience && <p><strong>Experience:</strong> {result.job.experience}</p>}
                {result.job.education && <p><strong>Education:</strong> {result.job.education}</p>}
                {result.job.openings > 0 && <p><strong>Openings:</strong> {result.job.openings}</p>}
                {result.job.application_deadline && (
                  <p><strong>Application deadline:</strong> {new Date(result.job.application_deadline).toLocaleDateString()}</p>
                )}
              </div>

              <section className="mt-8">
                <h2 className="text-xl font-extrabold text-ink-primary">About the role</h2>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-ink-secondary">{result.job.description}</p>
              </section>

              {result.job.responsibilities.length > 0 && (
                <section className="mt-8">
                  <h2 className="text-xl font-extrabold text-ink-primary">Responsibilities</h2>
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-ink-secondary">
                    {result.job.responsibilities.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}
                  </ul>
                </section>
              )}

              {result.job.required_skills.length > 0 && (
                <section className="mt-8">
                  <h2 className="text-xl font-extrabold text-ink-primary">Required skills</h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {result.job.required_skills.map((skill) => (
                      <span key={skill} className="rounded-pill bg-primary-soft px-3 py-1.5 text-xs font-bold text-primary">{skill}</span>
                    ))}
                  </div>
                </section>
              )}

              {result.job.preferred_skills.length > 0 && (
                <section className="mt-8">
                  <h2 className="text-xl font-extrabold text-ink-primary">Preferred skills</h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {result.job.preferred_skills.map((skill) => (
                      <span key={skill} className="rounded-pill bg-surface-alt px-3 py-1.5 text-xs font-bold text-ink-secondary">{skill}</span>
                    ))}
                  </div>
                </section>
              )}

              <section className="mt-8 rounded-xl border border-primary/20 bg-primary-soft p-4">
                <h2 className="font-bold text-ink-primary">How to apply</h2>
                <p className="mt-1 text-sm leading-6 text-ink-secondary">
                  Applications through IntervAi are not available yet. Contact the employer through its official website for application instructions.
                </p>
                <a
                  href={result.job.company_website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex min-h-11 items-center justify-center rounded-pill bg-primary px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Visit company website
                </a>
              </section>
            </article>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
