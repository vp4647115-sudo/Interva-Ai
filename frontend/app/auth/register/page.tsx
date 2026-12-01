"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Link from "next/link";
import { useEffect, useState } from "react";
import { FirebaseError } from "firebase/app";
import { useRouter } from "next/navigation";

import { AuthCard } from "@/components/ui/AuthCard";
import { AuthTrustPanel } from "@/components/auth/AuthTrustPanel";
import { PillButton } from "@/components/ui/PillButton";
import { getAuthenticatedLandingPath } from "@/lib/auth-routing";
import {
  registerWithEmail,
  loginWithGoogle,
  prepareFirebaseAuth,
} from "@/lib/firebase/auth";
import { apiClient } from "@/services/api";

const schema = z.object({
  fullName: z.string().min(1, "Name is required"),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Use at least 8 characters"),
  consentTerms: z.literal(true, "You must accept the Terms and Privacy Policy"),
  consentAnalytics: z.boolean().optional(),
});
type FormData = z.infer<typeof schema>;

function queueLoginNotification() {
  void apiClient.sendLoginNotification().catch((err: unknown) => {
    console.error("Could not queue the login notification email.", err);
  });
}

function friendlyError(err: unknown): string {
  if (err instanceof FirebaseError) {
    // Log the exact code so 400s from identitytoolkit are diagnosable.
    console.error("[firebase/auth]", err.code, err.message);
    switch (err.code) {
      case "auth/email-already-in-use":
        return "An account with this email already exists. Try logging in.";
      case "auth/weak-password":
        return "Password is too weak — use at least 8 characters.";
      case "auth/invalid-email":
        return "That email address doesn't look right.";
      case "auth/operation-not-allowed":
      case "auth/admin-restricted-operation":
        return "Email sign-up isn't enabled yet. Enable the Email/Password provider in the Firebase console.";
      case "auth/api-key-not-valid":
        return "Firebase API key is invalid — check NEXT_PUBLIC_FIREBASE_* in .env.local.";
      case "auth/network-request-failed":
        return "Network error. Check your connection and try again.";
      case "auth/popup-closed-by-user":
        return "Google sign-in was cancelled.";
      case "auth/popup-blocked":
        return "Your browser blocked the Google sign-in window. Allow pop-ups for this site and try again.";
      case "auth/unauthorized-domain":
        return "This domain is not authorized for Google sign-in. Add it to Firebase Authentication's authorized domains.";
      default:
        return err.message;
    }
  }
  console.error(err);
  return "Something went wrong. Please try again.";
}

export default function RegisterPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  useEffect(() => {
    let active = true;

    async function initializeAuth() {
      try {
        await prepareFirebaseAuth();
        if (active) setAuthReady(true);

        if (active) {
          const user = await getAuthenticatedLandingPath();
          if (user !== "/auth/login") router.replace(user);
        }
      } catch (err) {
        if (!active) return;
        setServerError(friendlyError(err));
        setAuthReady(true);
        setBusy(false);
      }
    }

    void initializeAuth();
    return () => {
      active = false;
    };
  }, [router]);

  async function onSubmit(data: FormData) {
    setServerError(null);
    setBusy(true);
    try {
      await registerWithEmail(data.fullName, data.email, data.password);
      setSuccess("Account created! Check your inbox to verify your email.");
      router.replace("/auth/verify");
    } catch (err) {
      setServerError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function onGoogle() {
    setServerError(null);
    setBusy(true);
    try {
      const credential = await loginWithGoogle();
      if (!credential.user) throw new Error("Google did not return a signed-in user.");
      queueLoginNotification();
      router.replace(await getAuthenticatedLandingPath());
    } catch (err) {
      setServerError(friendlyError(err));
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen">
      <div className="flex flex-1 items-center justify-center bg-background p-6">
        <AuthCard>
          <h1 className="text-2xl font-extrabold">Create your account</h1>
          <p className="mt-1 text-sm text-ink-secondary">Start practicing in under five minutes.</p>

          <button
            type="button"
            onClick={onGoogle}
            disabled={busy || !authReady}
            className="mt-6 flex w-full items-center justify-center gap-3 rounded-pill border border-border bg-white px-6 py-3 text-sm font-semibold hover:bg-surface-alt disabled:opacity-50"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
              <path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.1h6.5c-.1 1.1-.8 2.7-2.4 3.8l3.7 2.9c2.3-2.1 3.7-5.1 3.7-8.6z" />
              <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.7-2.9c-1 .7-2.4 1.2-4.2 1.2-3.2 0-6-2.1-6.9-5.1L1.2 17.2C3.2 21.2 7.3 24 12 24z" />
              <path fill="#FBBC05" d="M5.1 14.3a7.4 7.4 0 010-4.6L1.2 6.8a12 12 0 000 10.4l3.9-2.9z" />
              <path fill="#EA4335" d="M12 4.7c1.8 0 3 .8 3.7 1.4l3.3-3.2C17.9 1.1 15.2 0 12 0 7.3 0 3.2 2.8 1.2 6.8l3.9 2.9C6 6.8 8.8 4.7 12 4.7z" />
            </svg>
            Sign up with Google
          </button>

          <div className="my-6 flex items-center gap-4 text-xs text-ink-muted">
            <span className="h-px flex-1 bg-border" /> OR <span className="h-px flex-1 bg-border" />
          </div>

          {success ? (
            <div role="status" className="rounded-2xl bg-success-soft p-4 text-sm text-success">
              {success}
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
              <div>
                <label htmlFor="fullName" className="text-sm font-semibold">Full name</label>
                <input id="fullName" autoComplete="name" {...register("fullName")}
                  className="mt-1 w-full rounded-input border border-border px-4 py-3 text-sm focus:border-primary focus:outline-none"
                  aria-invalid={!!errors.fullName} />
                {errors.fullName && <p role="alert" className="mt-1 text-xs text-error">{errors.fullName.message}</p>}
              </div>
              <div>
                <label htmlFor="email" className="text-sm font-semibold">Email</label>
                <input id="email" type="email" autoComplete="email" {...register("email")}
                  className="mt-1 w-full rounded-input border border-border px-4 py-3 text-sm focus:border-primary focus:outline-none"
                  aria-invalid={!!errors.email} />
                {errors.email && <p role="alert" className="mt-1 text-xs text-error">{errors.email.message}</p>}
              </div>
              <div>
                <label htmlFor="password" className="text-sm font-semibold">Password</label>
                <input id="password" type="password" autoComplete="new-password" {...register("password")}
                  className="mt-1 w-full rounded-input border border-border px-4 py-3 text-sm focus:border-primary focus:outline-none"
                  aria-invalid={!!errors.password} />
                {errors.password && <p role="alert" className="mt-1 text-xs text-error">{errors.password.message}</p>}
              </div>

              {/* Granular consent — never a single blanket checkbox (rule.md §6) */}
              <div className="space-y-2 text-sm">
                <label className="flex items-start gap-2">
                  <input type="checkbox" {...register("consentTerms")} className="mt-0.5" />
                  <span>
                    I agree to the <Link href="/" className="text-primary underline">Terms</Link> and{" "}
                    <Link href="/privacy" className="text-primary underline">Privacy Policy</Link>.
                  </span>
                </label>
                {errors.consentTerms && (
                  <p role="alert" className="text-xs text-error">{errors.consentTerms.message}</p>
                )}
                <label className="flex items-start gap-2">
                  <input type="checkbox" {...register("consentAnalytics")} className="mt-0.5" />
                  <span>Send me product tips and updates (optional).</span>
                </label>
              </div>

              {serverError && <p role="alert" className="text-sm text-error">{serverError}</p>}

              <PillButton type="submit" disabled={busy} className="w-full">
                {busy ? "Creating account…" : "Create account"}
              </PillButton>
            </form>
          )}

          <p className="mt-6 text-center text-sm text-ink-secondary">
            Already have an account?{" "}
            <Link href="/auth/login" className="font-semibold text-primary hover:underline">Log in</Link>
          </p>
        </AuthCard>
      </div>
      <AuthTrustPanel />
    </main>
  );
}
