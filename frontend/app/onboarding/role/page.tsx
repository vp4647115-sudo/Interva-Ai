"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthCard } from "@/components/ui/AuthCard";
import { ErrorState, Skeleton } from "@/components/ui/States";
import { PillButton } from "@/components/ui/PillButton";
import { getCurrentFirebaseUser, logout, prepareFirebaseAuth } from "@/lib/firebase/auth";
import { apiClient } from "@/services/api";

type AccountRole = "candidate" | "recruiter";

const roles: {
  id: AccountRole;
  title: string;
  description: string;
  icon: React.ReactNode;
}[] = [
  {
    id: "candidate",
    title: "Candidate",
    description:
      "Practice interviews, improve your skills, discover job opportunities, and apply for positions.",
    icon: (
      <>
        <path d="M12 15a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />
        <path d="M4.5 20a7.5 7.5 0 0 1 15 0M3 4h18v16H3z" />
      </>
    ),
  },
  {
    id: "recruiter",
    title: "Job Recruiter",
    description:
      "Create your recruiter profile and company workspace for IntervAi hiring tools.",
    icon: (
      <>
        <rect x="3" y="7" width="18" height="13" rx="2" />
        <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18m-11 0v2h4v-2" />
      </>
    ),
  },
];

export default function RoleSelectionPage() {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<AccountRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [canSelectRole, setCanSelectRole] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [atsEnabled, setAtsEnabled] = useState(false);
  const [atsUnavailable, setAtsUnavailable] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await prepareFirebaseAuth();
      const firebaseUser = await getCurrentFirebaseUser();
      if (!firebaseUser) {
        router.replace("/auth/login");
        return;
      }
      await firebaseUser.reload();
      const isGoogleSignIn = firebaseUser.providerData.some(
        (provider) => provider.providerId === "google.com",
      );
      if (!firebaseUser.emailVerified && !isGoogleSignIn) {
        router.replace("/auth/verify");
        return;
      }
      await firebaseUser.getIdToken(true);
      const me = await apiClient.sync();
      if (me.account_role === "admin") {
        router.replace("/");
        return;
      }
      if (me.account_role === "candidate") {
        router.replace(me.onboarding_completed ? "/dashboard" : "/onboarding");
        return;
      }
      if (me.account_role === "recruiter") {
        router.replace(
          me.onboarding_completed ? "/recruiter/dashboard" : "/onboarding/recruiter",
        );
        return;
      }
      setCanSelectRole(true);
      try {
        const flags = await apiClient.getFeatureFlags();
        setAtsEnabled(flags.ats_enabled);
        setAtsUnavailable(false);
      } catch {
        setAtsEnabled(false);
        setAtsUnavailable(true);
      }
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "We couldn't load account setup. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  async function continueWithRole() {
    if (!selectedRole || saving) return;
    setSaving(true);
    setError(null);
    try {
      const role = await apiClient.selectAccountRole(selectedRole);
      if (role.account_role === "candidate") {
        router.replace(role.onboarding_completed ? "/dashboard" : "/onboarding");
      } else {
        router.replace(
          role.onboarding_completed ? "/recruiter/dashboard" : "/onboarding/recruiter",
        );
      }
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "We couldn't save your account type. Please try again.",
      );
      setSaving(false);
    }
  }

  async function signOutUser() {
    setSigningOut(true);
    setError(null);
    try {
      await logout();
      router.replace("/auth/login");
    } catch (signOutError) {
      setError(
        signOutError instanceof Error ? signOutError.message : "We couldn't sign you out.",
      );
      setSigningOut(false);
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-4 sm:p-6">
        <div className="w-full max-w-3xl space-y-4 rounded-card bg-surface p-6 shadow-card sm:p-10">
          <Skeleton className="mx-auto h-8 w-40" />
          <Skeleton className="mx-auto h-10 w-80 max-w-full" />
          <div className="grid gap-4 pt-3 sm:grid-cols-2">
            <Skeleton className="h-52 w-full" />
            <Skeleton className="h-52 w-full" />
          </div>
        </div>
      </main>
    );
  }

  if (error && !selectedRole) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-4 sm:p-6">
        <AuthCard>
          <ErrorState message={error} onRetry={() => void load()} />
        </AuthCard>
      </main>
    );
  }

  if (!canSelectRole) return null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4 sm:p-6">
      <section className="w-full max-w-3xl rounded-card bg-surface p-5 shadow-card sm:p-8 lg:p-10">
        <Link
          href="/"
          className="mx-auto block w-fit text-xl font-extrabold tracking-tight text-primary"
        >
          Interv<span className="text-pink-accent">Ai</span>
        </Link>
        <p className="mt-7 text-center text-xs font-bold uppercase tracking-widest text-ink-muted">
          Set up your account
        </p>
        <h1 className="mt-2 text-center text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">
          How would you like to use IntervAi?
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-center text-sm leading-6 text-ink-secondary">
          Choose the experience that fits you. Your account type is saved and won’t be asked again.
        </p>

        <div className="mt-7 grid gap-4 sm:grid-cols-2" role="group" aria-label="Account type">
          {roles.map((role) => {
            const disabled = role.id === "recruiter" && !atsEnabled;
            const selected = selectedRole === role.id;
            return (
              <button
                key={role.id}
                type="button"
                aria-pressed={selected}
                aria-disabled={disabled}
                disabled={disabled}
                onClick={() => setSelectedRole(role.id)}
                className={`min-h-48 rounded-card border p-5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-6 ${
                  selected
                    ? "border-primary bg-primary-soft"
                    : "border-border bg-surface hover:border-primary/50 hover:bg-surface-alt"
                } ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
              >
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                    selected ? "bg-white text-primary" : "bg-primary-soft text-primary"
                  }`}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-5 w-5"
                  >
                    {role.icon}
                  </svg>
                </span>
                <span className="mt-4 flex items-center justify-between gap-3">
                  <span className="font-extrabold text-ink-primary">{role.title}</span>
                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      selected ? "border-primary bg-primary text-white" : "border-border bg-white"
                    }`}
                  >
                    {selected && <span className="text-xs leading-none">✓</span>}
                  </span>
                </span>
                <span className="mt-2 block text-sm leading-6 text-ink-secondary">
                  {role.description}
                </span>
                {disabled && (
                  <span className="mt-3 block text-xs font-semibold text-ink-muted">
                    Recruiter setup is not currently available.
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {atsUnavailable && (
          <p role="status" className="mt-4 text-center text-xs text-ink-muted">
            Recruiter access is unavailable until the ATS service is enabled.
          </p>
        )}
        {error && <p role="alert" className="mt-4 text-center text-sm text-error">{error}</p>}

        <div className="mt-7 flex flex-col items-center gap-3">
          <PillButton
            type="button"
            disabled={!selectedRole || saving || (selectedRole === "recruiter" && !atsEnabled)}
            onClick={() => void continueWithRole()}
            className="w-full sm:w-auto"
          >
            {saving ? "Saving…" : "Continue"}
          </PillButton>
          <button
            type="button"
            disabled={signingOut}
            onClick={() => void signOutUser()}
            className="text-sm font-semibold text-ink-secondary hover:text-primary disabled:opacity-60"
          >
            {signingOut ? "Signing out…" : "Not you? Sign out"}
          </button>
        </div>
      </section>
    </main>
  );
}
