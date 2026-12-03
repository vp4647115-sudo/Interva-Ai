"use client";

import { useSearchParams } from "next/navigation";
import Sidebar from "@/components/dashboard/Sidebar";
import DevGlobalJobsSearch from "@/components/jobs/DevGlobalJobsSearch";

export default function JobSearchPage() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "internships" ? "internships" : "jobs";
  return (
    <div className="flex min-h-screen flex-col bg-background md:flex-row">
      <Sidebar />
      <main className="min-w-0 flex-1 bg-[#fbfbfe]">
        <header className="border-b border-border bg-white px-5 py-6 sm:px-8">
          <div className="mx-auto max-w-7xl">
            <h1 className="text-3xl font-extrabold tracking-tight text-ink-primary">Jobs &amp; Internships</h1>
            <p className="mt-2 text-sm text-ink-secondary">Live listings from across the web, updated continuously.</p>
          </div>
        </header>
        <div className="mx-auto max-w-7xl px-5 py-7 sm:px-8"><DevGlobalJobsSearch initialTab={initialTab} /></div>
      </main>
    </div>
  );
}
