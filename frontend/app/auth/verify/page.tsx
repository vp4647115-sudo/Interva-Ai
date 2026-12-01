"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, sendEmailVerification } from "firebase/auth";
import { firebaseAuth, prepareFirebaseAuth } from "@/lib/firebase/auth";
import { getAuthenticatedLandingPath } from "@/lib/auth-routing";

export default function VerifyEmailPage() {
  const router = useRouter();
  const [state, setState] = useState<"loading" | "unverified" | "verified" | "signed-out">("loading");
  const [routing, setRouting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void prepareFirebaseAuth().catch((authError: unknown) => {
      if (active) {
        setError(authError instanceof Error ? authError.message : "Unable to initialize email verification.");
        setState("signed-out");
      }
    });
    // Firebase fires this on load and after the user clicks the email link and
    // returns; emailVerified flips once they've verified.
    const unsub = onAuthStateChanged(firebaseAuth, async (user) => {
      if (!active) return;
      if (!user) {
        setState("signed-out");
        return;
      }
      try {
        await user.reload();
        if (active) setState(user.emailVerified ? "verified" : "unverified");
      } catch (verificationError) {
        if (active) {
          setError(
            verificationError instanceof Error
              ? verificationError.message
              : "We couldn't check your email verification status.",
          );
          setState("unverified");
        }
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  async function resendVerification() {
    setError(null);
    try {
      if (!firebaseAuth.currentUser) throw new Error("Sign in to resend the verification email.");
      await sendEmailVerification(firebaseAuth.currentUser);
      setError("A new verification email has been sent.");
    } catch (resendError) {
      setError(
        resendError instanceof Error
          ? resendError.message
          : "We couldn't send a verification email. Please try again.",
      );
    }
  }

  async function continueToAccount() {
    setRouting(true);
    setError(null);
    try {
      router.replace(await getAuthenticatedLandingPath());
    } catch (routeError) {
      setError(
        routeError instanceof Error
          ? routeError.message
          : "We couldn't load your account. Please try again.",
      );
      setRouting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="max-w-md rounded-card bg-surface p-10 text-center shadow-card">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-2xl" aria-hidden>
          ✉️
        </div>

        {state === "loading" && <p className="mt-5 text-sm text-ink-secondary">Checking verification…</p>}

        {state === "unverified" && (
          <>
            <h1 className="mt-5 text-2xl font-extrabold">Verify your email</h1>
            <p className="mt-2 text-sm text-ink-secondary">
              We sent a verification link to your inbox. Click it, then come back here.
            </p>
            <button
              type="button"
              onClick={() => void resendVerification()}
              className="mt-6 rounded-pill border border-primary px-6 py-3 text-sm font-semibold text-primary hover:bg-primary-soft"
            >
              Resend verification email
            </button>
            {error && <p role="status" className="mt-3 text-sm text-ink-secondary">{error}</p>}
          </>
        )}

        {state === "verified" && (
          <>
            <h1 className="mt-5 text-2xl font-extrabold">Email verified 🎉</h1>
            <button
              type="button"
              disabled={routing}
              onClick={() => void continueToAccount()}
              className="mt-6 rounded-pill bg-primary px-6 py-3 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
            >
              {routing ? "Loading your account…" : "Continue to IntervAi"}
            </button>
            {error && <p role="alert" className="mt-3 text-sm text-error">{error}</p>}
          </>
        )}

        {state === "signed-out" && (
          <>
            <h1 className="mt-5 text-2xl font-extrabold">Check your inbox</h1>
            <p className="mt-2 text-sm text-ink-secondary">
              We sent a verification link to your email. Click it to activate your account, then log in.
            </p>
            <Link href="/auth/login" className="mt-6 inline-block rounded-pill bg-primary px-6 py-3 text-sm font-semibold text-white hover:bg-primary-hover">
              Back to log in
            </Link>
          </>
        )}
        {error && state === "signed-out" && <p role="alert" className="mt-3 text-sm text-error">{error}</p>}
      </div>
    </main>
  );
}
