"use client";

import Link from "next/link";
import { useState } from "react";
import { Bookmark, BriefcaseBusiness, CalendarClock, CheckCircle2, Clock3, MapPin, Wallet } from "lucide-react";
import type { Internship } from "@/services/api";

function stipend(listing: Internship): string {
  if (!listing.is_paid || listing.stipend_max === null) return "Unpaid";
  const minimum = Number(listing.stipend_min ?? 0).toLocaleString("en-IN");
  const maximum = Number(listing.stipend_max).toLocaleString("en-IN");
  return `₹${minimum}–${maximum} / month`;
}

function daysLeft(deadline: string | null): number | null {
  if (!deadline) return null;
  return Math.max(0, Math.ceil((new Date(deadline).getTime() - Date.now()) / 86_400_000));
}

export default function InternshipCard({
  internship,
  onSave,
}: {
  internship: Internship;
  onSave: (internship: Internship) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const left = daysLeft(internship.deadline);
  const initials = internship.company.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  async function toggleSave() {
    if (saving) return;
    setSaving(true);
    try {
      await onSave(internship);
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="group rounded-[18px] border border-border bg-white p-4 shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-modal sm:p-5">
      <div className="flex items-start gap-3.5">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-alt text-sm font-extrabold text-primary">
          {initials}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link href={`/internships/${internship.id}`} className="text-left text-base font-extrabold text-ink-primary transition hover:text-primary focus-visible:rounded-sm">
              {internship.title}
            </Link>
            {internship.company.verified && <CheckCircle2 className="h-4 w-4 text-success" aria-label="Verified company" />}
          </div>
          <p className="mt-0.5 truncate text-sm font-medium text-ink-secondary">{internship.company.name}</p>
        </div>
        <div className="hidden shrink-0 flex-col items-center sm:flex" aria-label={`${internship.match_score}% profile match`}>
          <span className="flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-success/50 bg-success-soft text-sm font-extrabold text-success">
            {internship.match_score}%
          </span>
          <span className="mt-1 text-[10px] font-semibold text-ink-muted">match</span>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-ink-secondary">
        <span className="inline-flex items-center gap-1.5"><BriefcaseBusiness className="h-3.5 w-3.5" /> {internship.internship_type === "part_time" ? "Part time" : "Full time"}</span>
        <span className="hidden h-3 w-px bg-border sm:block" />
        <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {internship.work_mode === "remote" ? "Work from home" : `${internship.work_mode === "hybrid" ? "Hybrid" : "On-site"} · ${internship.location}`}</span>
        <span className="hidden h-3 w-px bg-border sm:block" />
        <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" /> {internship.duration_months} months</span>
      </div>

      <p className="mt-3 line-clamp-2 text-sm leading-6 text-ink-secondary">{internship.description}</p>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {internship.skills.slice(0, 4).map((skill) => (
            <span key={skill} className="rounded-pill bg-surface-alt px-2.5 py-1 text-[11px] font-semibold text-ink-secondary">{skill}</span>
          ))}
          {internship.skills.length > 4 && <span className="rounded-pill bg-surface-alt px-2.5 py-1 text-[11px] font-semibold text-ink-muted">+{internship.skills.length - 4}</span>}
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-pill bg-success-soft px-2.5 py-1 text-xs font-bold text-success">
          <Wallet className="h-3.5 w-3.5" /> {stipend(internship)}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-ink-muted">
          <span>Posted {new Date(internship.posted_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
          {left !== null && <span className={left <= 3 ? "inline-flex items-center gap-1 font-bold text-warning" : "inline-flex items-center gap-1 text-ink-secondary"}><CalendarClock className="h-3.5 w-3.5" /> {left === 0 ? "Deadline today" : `${left} days left`}</span>}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void toggleSave()}
            disabled={saving}
            title={internship.is_saved ? "Remove from saved internships" : "Save internship"}
            aria-label={internship.is_saved ? `Unsave ${internship.title}` : `Save ${internship.title}`}
            className={`rounded-lg p-2 transition hover:bg-primary-soft hover:text-primary disabled:opacity-50 ${internship.is_saved ? "text-primary" : "text-ink-muted"}`}
          >
            <Bookmark className="h-4 w-4" fill={internship.is_saved ? "currentColor" : "none"} />
          </button>
          <Link href={`/internships/${internship.id}`} className="rounded-pill bg-primary px-4 py-2 text-xs font-extrabold text-white transition hover:bg-primary-hover focus-visible:outline-offset-2">
            View &amp; Apply
          </Link>
        </div>
      </div>
    </article>
  );
}
