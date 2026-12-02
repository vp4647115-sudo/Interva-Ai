"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Atom,
  BarChart3,
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
  Code2,
  Filter,
  Megaphone,
  Palette,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import Sidebar from "@/components/dashboard/Sidebar";
import InternshipCard from "@/components/internships/InternshipCard";
import InternshipHeader from "@/components/internships/InternshipHeader";
import { ErrorState } from "@/components/ui/States";
import { apiClient, type Internship } from "@/services/api";
import { useRouter } from "next/navigation";

const DOMAINS = [
  { label: "Data Analysis", value: "Data", icon: BarChart3 },
  { label: "Data Science", value: "AI/ML", icon: Atom },
  { label: "Software Development", value: "Web Development", icon: Code2 },
  { label: "Digital Marketing", value: "Marketing", icon: Megaphone },
  { label: "Web Development", value: "Web Development", icon: Code2 },
  { label: "Design", value: "Design", icon: Palette },
];

const EMPTY_FILTERS = {
  domain: "",
  workMode: "",
  location: "",
  duration: "",
  paid: "",
  internshipType: "",
  experience: "",
  posted: "",
  minStipend: 0,
  eligible: false,
  sort: "best_match",
};

type Filters = typeof EMPTY_FILTERS;

const FEATURED = [
  { title: "AI & Data", domain: "AI/ML", description: "Explore internships using data to solve real problems.", icon: Atom },
  { title: "Build for the web", domain: "Web Development", description: "Join teams creating their next generation of products.", icon: Code2 },
  { title: "Make an impact", domain: "Marketing", description: "Find purposeful roles in marketing, design, and more.", icon: Sparkles },
];

function SkeletonCard() {
  return (
    <div aria-hidden="true" className="animate-pulse rounded-[18px] border border-border bg-white p-5">
      <div className="flex gap-3"><span className="h-12 w-12 rounded-xl bg-surface-alt" /><span className="flex-1"><span className="block h-4 w-2/3 rounded bg-surface-alt" /><span className="mt-2 block h-3 w-1/3 rounded bg-surface-alt" /></span></div>
      <span className="mt-5 block h-3 w-full rounded bg-surface-alt" />
      <span className="mt-3 block h-3 w-4/5 rounded bg-surface-alt" />
      <span className="mt-5 block h-9 rounded bg-surface-alt" />
    </div>
  );
}

export default function InternshipsPage() {
  const router = useRouter();
  useEffect(() => { router.replace("/jobs?tab=internships"); }, [router]);
  return <div className="min-h-screen bg-background" aria-busy="true" />;
}

function LegacyInternshipsPage() {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [items, setItems] = useState<Internship[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const pageSize = 8;

  const load = useCallback(async (requestedPage: number, currentQuery: string, currentFilters: Filters) => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ page: String(requestedPage), page_size: String(pageSize), sort: currentFilters.sort });
    if (currentQuery.trim()) params.set("search", currentQuery.trim());
    if (currentFilters.domain) params.set("domain", currentFilters.domain);
    if (currentFilters.workMode) params.set("work_mode", currentFilters.workMode);
    if (currentFilters.location.trim()) params.set("location", currentFilters.location.trim());
    if (currentFilters.duration) params.set("duration_months", currentFilters.duration);
    if (currentFilters.paid) params.set("paid", currentFilters.paid);
    if (currentFilters.internshipType) params.set("internship_type", currentFilters.internshipType);
    if (currentFilters.experience) params.set("experience_level", currentFilters.experience);
    if (currentFilters.posted) params.set("posted_within_days", currentFilters.posted);
    if (currentFilters.minStipend > 0) params.set("min_stipend", String(currentFilters.minStipend));
    if (currentFilters.eligible) params.set("eligible_student", "true");
    try {
      const result = await apiClient.listInternships(params);
      setItems(result.items);
      setTotal(result.total);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load internships.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialQuery = params.get("q") ?? "";
    if (initialQuery) setQuery(initialQuery);
    const initialDomain = params.get("domain") ?? "";
    if (initialDomain) setFilters((current) => ({ ...current, domain: initialDomain }));
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(page, query, filters), query ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [page, query, filters, load]);

  const updateFilter = (key: keyof Filters, value: string | number | boolean) => {
    setPage(1);
    setFilters((current) => ({ ...current, [key]: value }));
  };

  const saveInternship = useCallback(async (internship: Internship) => {
    try {
      if (internship.is_saved) await apiClient.unsaveInternship(internship.id);
      else await apiClient.saveInternship(internship.id);
      await load(page, query, filters);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update saved internships.");
    }
  }, [filters, load, page, query]);

  const clearFilters = () => {
    setQuery("");
    setFilters(EMPTY_FILTERS);
    setPage(1);
  };

  const pages = Math.max(1, Math.ceil(total / pageSize));
  const recommended = useMemo(() => [...items].sort((a, b) => b.match_score - a.match_score).slice(0, 3), [items]);
  const activeFilters = Number(Boolean(filters.domain))
    + Number(Boolean(filters.workMode))
    + Number(Boolean(filters.location))
    + Number(Boolean(filters.duration))
    + Number(Boolean(filters.paid))
    + Number(Boolean(filters.internshipType))
    + Number(Boolean(filters.experience))
    + Number(Boolean(filters.posted))
    + Number(filters.minStipend > 0)
    + Number(filters.eligible);

  const filterForm = (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <select aria-label="Work mode" value={filters.workMode} onChange={(event) => updateFilter("workMode", event.target.value)} className="rounded-input border border-border bg-white px-3 py-2.5 text-sm">
        <option value="">All work modes</option><option value="remote">Remote</option><option value="onsite">On-site</option><option value="hybrid">Hybrid</option>
      </select>
      <input aria-label="Location" value={filters.location} onChange={(event) => updateFilter("location", event.target.value)} placeholder="Location" className="rounded-input border border-border bg-white px-3 py-2.5 text-sm" />
      <select aria-label="Duration" value={filters.duration} onChange={(event) => updateFilter("duration", event.target.value)} className="rounded-input border border-border bg-white px-3 py-2.5 text-sm">
        <option value="">Any duration</option><option value="2">1–2 months</option><option value="3">3 months</option><option value="6">6 months</option>
      </select>
      <select aria-label="Stipend" value={filters.paid} onChange={(event) => updateFilter("paid", event.target.value)} className="rounded-input border border-border bg-white px-3 py-2.5 text-sm">
        <option value="">Any stipend</option><option value="false">Unpaid</option><option value="true">Paid</option>
      </select>
      <select aria-label="Internship type" value={filters.internshipType} onChange={(event) => updateFilter("internshipType", event.target.value)} className="rounded-input border border-border bg-white px-3 py-2.5 text-sm">
        <option value="">Full-time or part-time</option><option value="full_time">Full-time</option><option value="part_time">Part-time</option>
      </select>
      <select aria-label="Experience level" value={filters.experience} onChange={(event) => updateFilter("experience", event.target.value)} className="rounded-input border border-border bg-white px-3 py-2.5 text-sm">
        <option value="">All experience levels</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option>
      </select>
      <select aria-label="Posted date" value={filters.posted} onChange={(event) => updateFilter("posted", event.target.value)} className="rounded-input border border-border bg-white px-3 py-2.5 text-sm">
        <option value="">Any posted date</option><option value="7">Past week</option><option value="30">Past month</option>
      </select>
      <label className="flex items-center gap-2 rounded-input border border-border bg-white px-3 py-2.5 text-xs font-semibold text-ink-secondary">
        <input type="checkbox" checked={filters.eligible} onChange={(event) => updateFilter("eligible", event.target.checked)} className="h-4 w-4 accent-primary" />
        Diploma / 1st–4th year eligible
      </label>
      <label className="flex items-center gap-3 rounded-input border border-border bg-white px-3 py-2 text-xs font-semibold text-ink-secondary sm:col-span-2 lg:col-span-4">
        <span className="shrink-0">Minimum monthly stipend</span>
        <input type="range" min="0" max="30000" step="5000" value={filters.minStipend} onChange={(event) => updateFilter("minStipend", Number(event.target.value))} className="w-full accent-primary" aria-label="Minimum stipend range" />
        <span className="w-16 shrink-0 text-right">{filters.minStipend ? `₹${filters.minStipend.toLocaleString("en-IN")}+` : "Any"}</span>
      </label>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-background md:flex-row">
      <Sidebar />
      <main className="min-w-0 flex-1 bg-surface-alt">
        <InternshipHeader />
        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <section aria-labelledby="internships-heading">
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-primary">Find your next step</p>
              <h1 id="internships-heading" className="mt-2 text-3xl font-extrabold tracking-tight text-ink-primary sm:text-4xl">
                {total || 12} Internships for Students
              </h1>
              <p className="mt-1.5 text-sm text-ink-secondary">Find a role where you can learn, contribute, and grow your career.</p>
              <div className="mt-3 flex flex-wrap gap-3 text-xs font-bold">
                <Link href="/internships/saved" className="text-primary hover:underline">Saved internships</Link>
                <Link href="/internships/applications" className="text-primary hover:underline">My applications</Link>
              </div>
              <div className="mt-5 flex gap-2 overflow-x-auto pb-2">
                {DOMAINS.map(({ label, value, icon: Icon }) => (
                  <button key={label} type="button" onClick={() => updateFilter("domain", filters.domain === value ? "" : value)} className={`inline-flex shrink-0 items-center gap-2 rounded-pill border px-4 py-2 text-xs font-semibold transition ${filters.domain === value ? "border-primary bg-primary-soft text-primary" : "border-border bg-white text-ink-primary hover:border-primary/40 hover:text-primary"}`}>
                    <Icon className="h-3.5 w-3.5 text-primary" /> {label}
                  </button>
                ))}
              </div>
            </section>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setShowFilters((visible) => !visible)} aria-expanded={showFilters} className="inline-flex items-center gap-2 rounded-pill border border-border bg-white px-3.5 py-2 text-xs font-bold text-ink-secondary hover:border-primary/40 hover:text-primary">
                <Filter className="h-3.5 w-3.5" /> Filters{activeFilters > 0 && <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] text-white">{activeFilters}</span>}
              </button>
              <select aria-label="Sort internships" value={filters.sort} onChange={(event) => updateFilter("sort", event.target.value)} className="rounded-pill border border-border bg-white px-3 py-2 text-xs font-semibold text-ink-secondary">
                <option value="best_match">Best Match</option><option value="newest">Newest</option><option value="stipend">Highest Stipend</option><option value="deadline">Deadline Soon</option>
              </select>
              {activeFilters > 0 && <button type="button" onClick={clearFilters} className="ml-auto text-xs font-bold text-primary hover:underline">Clear filters</button>}
            </div>
            {showFilters && (
              <>
                <div className="mt-3 hidden rounded-2xl border border-border bg-white p-4 shadow-card lg:block">{filterForm}</div>
                <div className="fixed inset-0 z-40 flex items-end bg-ink-primary/40 backdrop-blur-[2px] lg:hidden" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowFilters(false); }}>
                  <section role="dialog" aria-modal="true" aria-labelledby="filter-sheet-title" className="max-h-[85vh] w-full overflow-y-auto rounded-t-[24px] bg-white p-5 shadow-modal">
                    <div className="mb-4 flex items-center justify-between"><div><h2 id="filter-sheet-title" className="text-lg font-extrabold text-ink-primary">Filter internships</h2><p className="mt-0.5 text-xs text-ink-muted">Narrow down your search</p></div><button type="button" onClick={() => setShowFilters(false)} aria-label="Close filters" className="rounded-full p-2 text-ink-muted hover:bg-surface-alt"><X className="h-5 w-5" /></button></div>
                    {filterForm}
                    <button type="button" onClick={() => setShowFilters(false)} className="mt-4 w-full rounded-pill bg-primary px-4 py-3 text-sm font-extrabold text-white hover:bg-primary-hover">Show internships</button>
                  </section>
                </div>
              </>
            )}

            <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
              <section className="min-w-0">
                {!loading && !error && items.length > 0 && (
                  <section aria-labelledby="recommended-heading" className="mb-6">
                    <div className="mb-3 flex items-center justify-between">
                      <div><h2 id="recommended-heading" className="text-base font-extrabold text-ink-primary">Recommended for you</h2><p className="mt-0.5 text-xs text-ink-muted">Based on your profile and skills</p></div>
                      <Sparkles className="h-4 w-4 text-primary" />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {recommended.map((internship) => (
                        <Link key={internship.id} href={`/internships/${internship.id}`} className="rounded-2xl border border-primary/15 bg-white p-3.5 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-card">
                          <span className="flex items-center justify-between gap-3"><span className="truncate text-sm font-bold text-ink-primary">{internship.title}</span><span className="shrink-0 rounded-pill bg-success-soft px-2 py-1 text-[10px] font-extrabold text-success">{internship.match_score}%</span></span>
                          <span className="mt-1 block truncate text-xs text-ink-secondary">{internship.company.name} · {internship.domain}</span>
                        </Link>
                      ))}
                    </div>
                  </section>
                )}

                <div className="mb-3 flex items-end justify-between gap-2">
                  <div><h2 className="text-lg font-extrabold text-ink-primary">All internships</h2><p className="text-xs text-ink-muted">{loading ? "Finding opportunities…" : `${total} opportunities`}</p></div>
                  <button type="button" onClick={() => setShowFilters((visible) => !visible)} className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-secondary hover:text-primary lg:hidden"><SlidersHorizontal className="h-3.5 w-3.5" /> Filter</button>
                </div>
                {error ? (
                  <ErrorState message={error} onRetry={() => void load(page, query, filters)} />
                ) : loading ? (
                  <div aria-label="Loading internships" aria-busy="true" className="space-y-3">{Array.from({ length: 4 }).map((_, index) => <SkeletonCard key={index} />)}</div>
                ) : items.length === 0 ? (
                  <div className="rounded-[20px] border border-dashed border-border bg-white px-5 py-12 text-center">
                    <Search className="mx-auto h-8 w-8 text-ink-muted" />
                    <h3 className="mt-3 text-lg font-extrabold text-ink-primary">No internships found</h3>
                    <p className="mx-auto mt-1 max-w-sm text-sm text-ink-secondary">Try another search or clear some filters to see more opportunities.</p>
                    <button type="button" onClick={clearFilters} className="mt-4 rounded-pill bg-primary px-4 py-2 text-xs font-extrabold text-white hover:bg-primary-hover">Clear filters</button>
                  </div>
                ) : (
                  <>
                    <div className="space-y-3">{items.map((internship) => <InternshipCard key={internship.id} internship={internship} onSave={saveInternship} />)}</div>
                    <div className="mt-5 flex items-center justify-between rounded-2xl border border-border bg-white px-4 py-3">
                      <p className="text-xs text-ink-muted">Page {page} of {pages}</p>
                      <div className="flex gap-2">
                        <button type="button" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} aria-label="Previous page" className="rounded-lg border border-border p-2 text-ink-secondary hover:text-primary disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
                        <button type="button" disabled={page >= pages} onClick={() => setPage((current) => Math.min(pages, current + 1))} aria-label="Next page" className="rounded-lg border border-border p-2 text-ink-secondary hover:text-primary disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
                      </div>
                    </div>
                  </>
                )}
              </section>

              <aside className="hidden lg:block">
                <div className="sticky top-20 rounded-[20px] border border-border bg-white p-4 shadow-card">
                  <h2 className="text-sm font-extrabold text-ink-primary">Featured</h2>
                  <div className="mt-3 space-y-3">
                    {FEATURED.map(({ title, domain, description, icon: Icon }) => (
                      <Link key={title} href={`/internships?domain=${encodeURIComponent(domain)}`} className="group flex gap-3 rounded-xl p-2 transition hover:bg-surface-alt">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-alt text-primary"><Icon className="h-5 w-5" /></span>
                        <span className="min-w-0 flex-1"><span className="block text-xs font-extrabold text-ink-primary group-hover:text-primary">{title}</span><span className="mt-1 block text-[11px] leading-4 text-ink-muted">{description}</span></span>
                        <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-ink-muted transition group-hover:translate-x-0.5 group-hover:text-primary" />
                      </Link>
                    ))}
                  </div>
                  <div className="mt-3 rounded-2xl bg-primary-soft p-3.5">
                    <p className="text-xs font-extrabold text-primary">Make your profile stand out</p>
                    <p className="mt-1 text-[11px] leading-4 text-ink-secondary">Add your skills and education to get more relevant match scores.</p>
                    <Link href="/profile" className="mt-2 inline-flex items-center gap-1 text-[11px] font-extrabold text-primary hover:underline">Complete profile <ArrowRight className="h-3 w-3" /></Link>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
