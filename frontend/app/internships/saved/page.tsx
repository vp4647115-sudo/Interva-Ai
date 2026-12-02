"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, BookmarkX } from "lucide-react";
import Sidebar from "@/components/dashboard/Sidebar";
import InternshipCard from "@/components/internships/InternshipCard";
import InternshipHeader from "@/components/internships/InternshipHeader";
import { apiClient, type Internship } from "@/services/api";

export default function SavedInternshipsPage() {
  const [items, setItems] = useState<Internship[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await apiClient.getSavedInternships());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load saved internships.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const unsave = async (internship: Internship) => {
    try {
      await apiClient.unsaveInternship(internship.id);
      setItems((current) => current.filter((item) => item.id !== internship.id));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to remove the saved internship.");
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background md:flex-row">
      <Sidebar />
      <main className="min-w-0 flex-1 bg-surface-alt">
        <InternshipHeader />
        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
          <Link href="/internships" className="inline-flex items-center gap-2 text-xs font-bold text-ink-secondary hover:text-primary"><ArrowLeft className="h-4 w-4" /> Browse internships</Link>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink-primary">Saved internships</h1>
          <p className="mt-1 text-sm text-ink-secondary">Keep the opportunities you want to come back to in one place.</p>
          {error && <div role="alert" className="mt-5 rounded-xl border border-error/20 bg-error-soft p-4 text-sm text-error">{error}<button type="button" onClick={() => void load()} className="ml-3 font-bold underline">Try again</button></div>}
          {loading ? (
            <div aria-busy="true" className="mt-6 grid gap-4 xl:grid-cols-2">{[1, 2, 3, 4].map((n) => <div key={n} className="h-52 animate-pulse rounded-2xl bg-white" />)}</div>
          ) : !error && items.length === 0 ? (
            <div className="mt-8 rounded-[20px] border border-dashed border-border bg-white px-5 py-12 text-center">
              <BookmarkX className="mx-auto h-8 w-8 text-ink-muted" />
              <h2 className="mt-3 text-lg font-extrabold text-ink-primary">No saved internships yet</h2>
              <p className="mt-1 text-sm text-ink-secondary">Bookmark an internship to save it here and keep an eye on its deadline.</p>
              <Link href="/internships" className="mt-4 inline-flex rounded-pill bg-primary px-4 py-2.5 text-xs font-extrabold text-white hover:bg-primary-hover">Explore internships</Link>
            </div>
          ) : (
            <div className="mt-6 grid gap-4 xl:grid-cols-2">{items.map((item) => <InternshipCard key={item.id} internship={item} onSave={unsave} />)}</div>
          )}
        </div>
      </main>
    </div>
  );
}
