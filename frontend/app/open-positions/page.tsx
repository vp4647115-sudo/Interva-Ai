import Link from "next/link";
import { Footer } from "@/components/marketing/Footer";
import { TopNav } from "@/components/marketing/TopNav";
import { createPageMetadata } from "@/lib/seo";
import { listPublicATSJobs } from "@/services/publicATSJobs";

export const metadata = createPageMetadata({
  title: "Open Positions | IntervAi",
  description: "Explore current job openings published by verified organizations using IntervAi.",
  path: "/open-positions",
});

export default async function OpenPositionsPage() {
  const result = await listPublicATSJobs();
  return (
    <>
      <TopNav />
      <main className="min-h-[65vh] bg-background">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Career opportunities</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-primary sm:text-4xl">Open positions</h1>
            <p className="mt-3 text-sm leading-6 text-ink-secondary">
              Current openings published by verified organizations.
            </p>
          </div>

          {!result.ok ? (
            <div role="alert" className="mt-8 rounded-card border border-error/20 bg-error-soft p-5 text-sm text-error">
              {result.message}
            </div>
          ) : result.jobs.length === 0 ? (
            <div className="mt-8 rounded-card border border-border bg-white p-8 text-center shadow-card">
              <h2 className="text-lg font-bold text-ink-primary">No open positions right now</h2>
              <p className="mt-2 text-sm text-ink-secondary">Please check back later for new opportunities.</p>
            </div>
          ) : (
            <ul className="mt-8 grid gap-4 md:grid-cols-2">
              {result.jobs.map((job) => (
                <li key={job.id}>
                  <Link
                    href={`/open-positions/${encodeURIComponent(job.id)}`}
                    className="block h-full rounded-card border border-border bg-white p-5 shadow-card transition-shadow hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-6"
                  >
                    <h2 className="text-lg font-extrabold text-ink-primary">{job.title}</h2>
                    <p className="mt-1 text-sm font-semibold text-primary">{job.company_name}</p>
                    <p className="mt-2 text-sm text-ink-secondary">
                      {job.location} · {job.employment_type.replaceAll("_", " ")}
                    </p>
                    {job.department && <p className="mt-1 text-xs text-ink-muted">{job.department}</p>}
                    <p className="mt-4 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-ink-secondary">
                      {job.description}
                    </p>
                    <span className="mt-5 inline-flex text-sm font-bold text-primary">View position</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
