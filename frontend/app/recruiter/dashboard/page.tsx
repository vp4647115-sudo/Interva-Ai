"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ErrorState, Skeleton } from "@/components/ui/States";
import Sidebar from "@/components/dashboard/Sidebar";
import RequireOnboarding from "@/components/auth/RequireOnboarding";
import { apiClient, type RecruiterOnboarding } from "@/services/api";

const verificationLabels: Record<
  RecruiterOnboarding["company_verification_status"],
  { label: string; className: string; description: string }
> = {
  domain_verified: {
    label: "Domain verified",
    className: "bg-success-soft text-success",
    description: "Your verified account email domain matches the company domain.",
  },
  admin_verified: {
    label: "Verified by IntervAi",
    className: "bg-success-soft text-success",
    description: "An IntervAi administrator has reviewed and verified this company.",
  },
  pending_review: {
    label: "Pending review",
    className: "bg-warning-soft text-warning",
    description: "An administrator must review the company before hiring access is enabled.",
  },
  rejected: {
    label: "Not verified",
    className: "bg-error-soft text-error",
    description: "This company was not approved. Contact support if you believe this is incorrect.",
  },
};

function RecruiterDashboardContent() {
  const [profile, setProfile] = useState<RecruiterOnboarding | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setError(null);
    try {
      const saved = await apiClient.getRecruiterOnboarding();
      if (!saved) {
        setError("Your recruiter profile is not available. Please complete recruiter setup.");
        return;
      }
      setProfile(saved);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "We couldn't load your recruiter dashboard. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-background md:flex-row">
        <Sidebar role="recruiter" />
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <Skeleton className="h-10 w-72" />
          <Skeleton className="mt-6 h-48 w-full" />
          <Skeleton className="mt-5 h-40 w-full" />
        </main>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="flex min-h-screen flex-col bg-background md:flex-row">
        <Sidebar role="recruiter" />
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <ErrorState
            message={error ?? "Your recruiter profile could not be found."}
            onRetry={() => {
              setLoading(true);
              void load();
            }}
          />
          <p className="mt-4 text-center text-sm text-ink-secondary">
            Need to finish setup?{" "}
            <Link href="/onboarding/recruiter" className="font-semibold text-primary">
              Continue recruiter onboarding
            </Link>
          </p>
        </main>
      </div>
    );
  }

  const verification = verificationLabels[profile.company_verification_status];
  return (
    <div className="flex min-h-screen flex-col bg-background md:flex-row">
      <Sidebar role="recruiter" />
      <main className="min-w-0 flex-1 overflow-hidden">
        <header className="border-b border-border bg-white px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
          <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">Recruiter workspace</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-ink-primary sm:text-4xl">
            Welcome, {profile.full_name.split(" ")[0]}
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Company setup and hiring access for {profile.company_name}.
          </p>
        </header>

        <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <section
            id="company-verification"
            className="rounded-card border border-border bg-surface p-5 shadow-card sm:p-7"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-ink-primary">Company verification</h2>
                <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-secondary">
                  {verification.description}
                </p>
              </div>
              <span className={`inline-flex w-fit shrink-0 rounded-pill px-3 py-1.5 text-xs font-bold ${verification.className}`}>
                {verification.label}
              </span>
            </div>
            <div className="mt-5 grid gap-3 border-t border-border pt-5 sm:grid-cols-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Recruiter email</p>
                <p className="mt-1 break-all text-sm font-semibold text-ink-primary">{profile.official_email}</p>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Verified mobile</p>
                <p className="mt-1 text-sm font-semibold text-ink-primary">
                  {profile.mobile_number}
                  {profile.mobile_verified && <span className="ml-2 text-xs font-semibold text-success">Verified</span>}
                </p>
              </div>
            </div>
          </section>

          <section
            id="company-profile"
            className="rounded-card border border-border bg-surface p-5 shadow-card sm:p-7"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-ink-primary">Company profile</h2>
                <p className="mt-1 text-sm text-ink-secondary">Organization details provided during setup.</p>
              </div>
              <a
                href={profile.company_website}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all text-sm font-semibold text-primary hover:underline"
              >
                Visit company website
              </a>
            </div>
            <dl className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ["Company", profile.company_name],
                ["Email domain", profile.company_email_domain],
                ["Location", profile.company_location],
                ["Industry", profile.company_industry],
                ["Company size", profile.company_size],
                ["Recruiter title", profile.job_title],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs font-bold uppercase tracking-wide text-ink-muted">{label}</dt>
                  <dd className="mt-1 break-words text-sm font-semibold text-ink-primary">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section
            id="recruiter-profile"
            className="rounded-card border border-border bg-surface p-5 shadow-card sm:p-7"
          >
            <h2 className="text-lg font-extrabold text-ink-primary">Recruiter profile</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-ink-muted">Name and role</dt>
                <dd className="mt-1 text-sm font-semibold text-ink-primary">
                  {profile.full_name} · {profile.job_title}
                  {profile.department ? ` · ${profile.department}` : ""}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-ink-muted">Experience</dt>
                <dd className="mt-1 whitespace-pre-wrap text-sm text-ink-secondary">
                  {profile.work_experience || "Not provided"}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-card border border-primary/20 bg-primary-soft p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-extrabold text-ink-primary">Job management</h2>
                <p className="mt-1 max-w-3xl text-sm leading-6 text-ink-secondary">
                  Create and manage job drafts. Publishing requires verified company details.
                  Candidate applications and screening are not available yet.
                </p>
              </div>
              <Link
                href="/recruiter/jobs"
                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-pill bg-primary px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Manage jobs
              </Link>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

export default function RecruiterDashboardPage() {
  return (
    <RequireOnboarding requiredRole="recruiter">
      <RecruiterDashboardContent />
    </RequireOnboarding>
  );
}
