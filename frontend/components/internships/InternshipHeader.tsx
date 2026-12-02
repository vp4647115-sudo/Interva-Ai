"use client";

import Link from "next/link";
import { Bell, BriefcaseBusiness, MessageCircle, Search, UserRound } from "lucide-react";

export default function InternshipHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-white/95 backdrop-blur">
      <div className="mx-auto flex min-h-14 max-w-[1440px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <form action="/internships" className="relative mx-auto w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            name="q"
            placeholder="Search internships"
            aria-label="Search internships"
            className="h-10 w-full rounded-pill border border-border bg-white pl-9 pr-4 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
          />
        </form>
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          <Link
            href="/recruiter/dashboard"
            className="hidden items-center gap-2 rounded-pill border border-primary/30 bg-primary-soft px-3 py-2 text-xs font-bold text-primary transition hover:border-primary sm:inline-flex"
          >
            <BriefcaseBusiness className="h-4 w-4" /> For Business
          </Link>
          <Link href="/internships/applications" aria-label="Application updates" title="Application updates" className="rounded-full p-2 text-ink-secondary transition hover:bg-surface-alt hover:text-primary">
            <Bell className="h-[18px] w-[18px]" />
          </Link>
          <Link href="/answer-library" aria-label="Messages and answers" title="Messages" className="rounded-full p-2 text-ink-secondary transition hover:bg-surface-alt hover:text-primary">
            <MessageCircle className="h-[18px] w-[18px]" />
          </Link>
          <Link
            href="/profile"
            aria-label="Open your profile"
            title="Your profile"
            className="ml-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-primary/20 bg-primary-soft text-primary transition hover:border-primary focus-visible:outline-offset-2"
          >
            <UserRound className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </header>
  );
}
