"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, CalendarDays, LayoutGrid, List, MessageSquareText, Sparkles } from "lucide-react";
import Sidebar from "@/components/dashboard/Sidebar";
import InternshipHeader from "@/components/internships/InternshipHeader";
import { apiClient, type InternshipApplication, type InternshipApplicationStatus } from "@/services/api";

const STATUSES: InternshipApplicationStatus[] = ["applied", "under_review", "shortlisted", "interview_scheduled", "offered", "rejected", "withdrawn"];
const STATUS_LABELS: Record<InternshipApplicationStatus, string> = {
  applied: "Applied",
  under_review: "Under review",
  shortlisted: "Shortlisted",
  interview_scheduled: "Interview scheduled",
  offered: "Offered",
  rejected: "Not selected",
  withdrawn: "Withdrawn",
};

function ApplicationCard({ application, onWithdraw }: { application: InternshipApplication; onWithdraw: (id: string) => Promise<void> }) {
  const active = !["offered", "rejected", "withdrawn"].includes(application.status);
  const lastChange = application.status_history[application.status_history.length - 1];
  return (
    <article className="rounded-2xl border border-border bg-white p-4 shadow-card">
      <Link href={`/internships/${application.internship.id}`} className="font-extrabold text-ink-primary hover:text-primary">{application.internship.title}</Link>
      <p className="mt-1 text-sm text-ink-secondary">{application.internship.company.name}</p>
      <div className="mt-3 inline-flex rounded-pill bg-primary-soft px-2.5 py-1 text-[11px] font-bold text-primary">{STATUS_LABELS[application.status]}</div>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-muted"><CalendarDays className="h-3.5 w-3.5" /> Applied {new Date(application.applied_at).toLocaleDateString()}</p>
      {lastChange && <p className="mt-2 text-[11px] text-ink-muted">Last updated {new Date(lastChange.at).toLocaleDateString()}</p>}
      <ol aria-label="Application status timeline" className="mt-3 flex flex-wrap gap-1.5">
        {application.status_history.map((item, index) => <li key={`${item.status}-${item.at}`} className={`rounded-pill px-2 py-1 text-[10px] font-semibold ${index === application.status_history.length - 1 ? "bg-primary-soft text-primary" : "bg-surface-alt text-ink-muted"}`}>{STATUS_LABELS[item.status]} · {new Date(item.at).toLocaleDateString()}</li>)}
      </ol>
      {application.status === "interview_scheduled" && (
        <Link href={`/mock-interviews?role=${encodeURIComponent(application.internship.title)}`} className="mt-3 inline-flex items-center gap-1.5 rounded-pill bg-primary px-3 py-2 text-[11px] font-extrabold text-white hover:bg-primary-hover"><Sparkles className="h-3.5 w-3.5" /> Prepare with AI Mock Interview</Link>
      )}
      {active && <button type="button" onClick={() => void onWithdraw(application.id)} className="mt-3 block text-[11px] font-bold text-ink-muted underline decoration-transparent hover:text-error hover:decoration-error">Withdraw application</button>}
    </article>
  );
}

export default function InternshipApplicationsPage() {
  const [applications, setApplications] = useState<InternshipApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"board" | "list">("board");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setApplications(await apiClient.getMyInternshipApplications());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load your applications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const withdraw = async (id: string) => {
    if (!window.confirm("Withdraw this internship application? This cannot be undone.")) return;
    try {
      const updated = await apiClient.withdrawInternshipApplication(id);
      setApplications((current) => current.map((item) => item.id === id ? updated : item));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to withdraw this application.");
    }
  };

  const stats = useMemo(() => ({
    total: applications.length,
    shortlisted: applications.filter((app) => app.status === "shortlisted").length,
    interviews: applications.filter((app) => app.status === "interview_scheduled").length,
    offers: applications.filter((app) => app.status === "offered").length,
  }), [applications]);

  return (
    <div className="flex min-h-screen flex-col bg-background md:flex-row">
      <Sidebar />
      <main className="min-w-0 flex-1 bg-surface-alt">
        <InternshipHeader />
        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
          <Link href="/internships" className="inline-flex items-center gap-2 text-xs font-bold text-ink-secondary hover:text-primary"><ArrowLeft className="h-4 w-4" /> Browse internships</Link>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
            <div><h1 className="text-3xl font-extrabold tracking-tight text-ink-primary">My applications</h1><p className="mt-1 text-sm text-ink-secondary">Track every internship application from one place.</p></div>
            <div role="group" aria-label="Application view" className="flex rounded-xl border border-border bg-white p-1">
              <button type="button" aria-pressed={view === "board"} onClick={() => setView("board")} className={`rounded-lg p-2 ${view === "board" ? "bg-primary-soft text-primary" : "text-ink-muted hover:text-primary"}`}><LayoutGrid className="h-4 w-4" /><span className="sr-only">Board view</span></button>
              <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")} className={`rounded-lg p-2 ${view === "list" ? "bg-primary-soft text-primary" : "text-ink-muted hover:text-primary"}`}><List className="h-4 w-4" /><span className="sr-only">List view</span></button>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ["Total applied", stats.total],
              ["Shortlisted", stats.shortlisted],
              ["Interviews", stats.interviews],
              ["Offers", stats.offers],
            ].map(([label, count]) => <div key={label} className="rounded-2xl border border-border bg-white p-4"><p className="text-xs font-semibold text-ink-muted">{label}</p><p className="mt-1 text-2xl font-extrabold text-ink-primary">{count}</p></div>)}
          </div>

          {error && <div role="alert" className="mt-5 rounded-xl border border-error/20 bg-error-soft p-4 text-sm text-error">{error}<button type="button" onClick={() => void load()} className="ml-3 font-bold underline">Try again</button></div>}
          {loading ? (
            <div aria-busy="true" className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((n) => <div key={n} className="h-36 animate-pulse rounded-2xl bg-white" />)}</div>
          ) : !error && applications.length === 0 ? (
            <div className="mt-6 rounded-[20px] border border-dashed border-border bg-white px-5 py-12 text-center">
              <MessageSquareText className="mx-auto h-8 w-8 text-ink-muted" />
              <h2 className="mt-3 text-lg font-extrabold text-ink-primary">Your tracker is ready</h2>
              <p className="mt-1 text-sm text-ink-secondary">Apply to an internship and you’ll see its progress here.</p>
              <Link href="/internships" className="mt-4 inline-flex rounded-pill bg-primary px-4 py-2.5 text-xs font-extrabold text-white hover:bg-primary-hover">Explore internships</Link>
            </div>
          ) : !error && view === "board" ? (
            <div className="mt-6 grid gap-3 overflow-x-auto pb-2 sm:grid-cols-2 xl:grid-cols-4">
              {STATUSES.map((status) => {
                const matching = applications.filter((app) => app.status === status);
                return <section key={status} aria-label={`${STATUS_LABELS[status]} applications`} className="min-w-[220px] rounded-2xl bg-surface-alt p-3">
                  <div className="mb-3 flex items-center justify-between"><h2 className="text-xs font-extrabold text-ink-primary">{STATUS_LABELS[status]}</h2><span className="rounded-pill bg-white px-2 py-0.5 text-[10px] font-bold text-ink-muted">{matching.length}</span></div>
                  <div className="space-y-3">{matching.length ? matching.map((application) => <ApplicationCard key={application.id} application={application} onWithdraw={withdraw} />) : <p className="rounded-xl border border-dashed border-border bg-white/70 px-3 py-4 text-center text-[11px] text-ink-muted">No applications</p>}</div>
                </section>;
              })}
            </div>
          ) : !error ? (
            <div className="mt-6 space-y-3">{applications.map((application) => <ApplicationCard key={application.id} application={application} onWithdraw={withdraw} />)}</div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
