"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import JobCard from "@/components/jobs/JobCard";
import JobDetails from "@/components/jobs/JobDetails";
import { EmptyJobs, JobSkeleton, JobsError } from "@/components/jobs/JobStates";
import { getDevGlobalJobs, type DevGlobalJobsTab } from "@/services/devGlobalJobs";
import type { Job } from "@/services/jobs";

const countries = ["US", "IN", "GB", "CA", "AU", "DE", "Remote"];
const categories = ["technology", "engineering", "business", "government", "healthcare", "education", "international"];

export default function DevGlobalJobsSearch({ initialTab = "jobs" }: { initialTab?: DevGlobalJobsTab }) {
  const [tab, setTab] = useState<DevGlobalJobsTab>(initialTab);
  const [query, setQuery] = useState("");
  const [country, setCountry] = useState("");
  const [category, setCategory] = useState("");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Job | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async (offset: number, append = false) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    if (append) setLoadingMore(true); else setLoading(true);
    setError(null);
    try {
      const result = await getDevGlobalJobs({ tab, query: query.trim(), country, category, offset }, controller.signal);
      setJobs((current) => append ? [...current, ...result.jobs] : result.jobs);
      setTotal(result.total);
      setHasMore(result.hasMore);
    } catch (reason) {
      if ((reason as Error).name !== "AbortError") setError(reason instanceof Error ? reason.message : "Unable to load jobs.");
    } finally {
      if (abortRef.current === controller) { setLoading(false); setLoadingMore(false); }
    }
  }, [tab, query, country, category]);

  // Search/filter changes are applied only on submit, so typing never burns API quota.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(0); return () => abortRef.current?.abort(); }, [tab]);

  return <>
    <div className="rounded-card border border-border bg-white p-5 shadow-card sm:p-6">
      <div className="mb-5 flex gap-2 border-b border-border" role="tablist" aria-label="Opportunity type">
        {(["jobs", "internships"] as DevGlobalJobsTab[]).map((item) => <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => { if (item !== tab) { setTab(item); setJobs([]); } }} className={`border-b-2 px-4 py-2.5 text-sm font-extrabold capitalize ${tab === item ? "border-primary text-primary" : "border-transparent text-ink-secondary hover:text-primary"}`}>{item}</button>)}
      </div>
      <form onSubmit={(event) => { event.preventDefault(); void load(0); }} className="grid gap-3 lg:grid-cols-[1fr_180px_180px_auto]">
        <label className="relative"><Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${tab} by title or keyword`} className="w-full rounded-input border border-border bg-surface-alt py-3 pl-11 pr-4 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" /></label>
        <select value={country} onChange={(event) => setCountry(event.target.value)} aria-label="Country" className="rounded-input border border-border bg-surface-alt px-3 py-3 text-sm"><option value="">Any country</option>{countries.map((value) => <option key={value} value={value}>{value}</option>)}</select>
        <select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Category" className="rounded-input border border-border bg-surface-alt px-3 py-3 text-sm"><option value="">Any category</option>{categories.map((value) => <option key={value} value={value}>{value}</option>)}</select>
        <button type="submit" disabled={loading} className="rounded-input bg-primary px-7 py-3 text-sm font-extrabold text-white shadow-[0_3px_0_#4b31d1] hover:bg-primary-hover disabled:opacity-50">Search</button>
      </form>
    </div>
    <div className="mt-6">
      {loading && <div className="grid gap-4 lg:grid-cols-2">{Array.from({ length: 6 }).map((_, index) => <JobSkeleton key={index} />)}</div>}
      {!loading && error && <JobsError onRetry={() => void load(0)} />}
      {!loading && !error && jobs.length === 0 && <EmptyJobs message={`No ${tab} found`} hint="Try another keyword, country, or category." />}
      {!loading && !error && jobs.length > 0 && <><p className="mb-4 text-sm text-ink-secondary">{total.toLocaleString()} {tab} found</p><div className="grid gap-4 lg:grid-cols-2">{jobs.map((job) => <JobCard key={job.id} job={job} onOpen={setSelected} />)}</div>{hasMore && <div className="mt-8 text-center"><button type="button" onClick={() => void load(jobs.length, true)} disabled={loadingMore} className="rounded-pill border border-border px-6 py-3 text-sm font-extrabold text-ink-secondary hover:border-primary hover:text-primary disabled:opacity-50">{loadingMore ? "Loading…" : "Load more"}</button></div>}</>}
      <p className="mt-8 text-center text-xs text-ink-muted"><a href="https://devglobaljobs.com" target="_blank" rel="noopener noreferrer" className="font-bold text-primary hover:underline">Powered by Dev Global Jobs</a></p>
    </div>
    {selected && <JobDetails job={selected} onClose={() => setSelected(null)} />}
  </>;
}
