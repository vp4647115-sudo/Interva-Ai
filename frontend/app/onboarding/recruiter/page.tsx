"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ErrorState, Skeleton } from "@/components/ui/States";
import { PillButton } from "@/components/ui/PillButton";
import {
  getCurrentFirebaseUser,
  prepareFirebaseAuth,
  sendPhoneVerificationCode,
  verifyPhoneNumberCode,
} from "@/lib/firebase/auth";
import { apiClient, type RecruiterOnboardingInput } from "@/services/api";

const emptyForm: RecruiterOnboardingInput = {
  full_name: "",
  official_email: "",
  mobile_number: "",
  job_title: "",
  department: "",
  linkedin_url: "",
  work_experience: "",
  company_name: "",
  company_website: "",
  company_email_domain: "",
  company_location: "",
  company_industry: "",
  company_size: "",
  company_linkedin_url: "",
  company_registration_information: "",
};

const inputClass =
  "mt-1.5 w-full rounded-input border border-border bg-white px-4 py-3 text-sm text-ink-primary outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20";
const labelClass = "block text-sm font-semibold text-ink-primary";

function TextField({
  id,
  label,
  value,
  onChange,
  type = "text",
  required = false,
  placeholder,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
  autoComplete?: string;
}) {
  return (
    <label htmlFor={id} className={labelClass}>
      {label}
      <input
        id={id}
        className={inputClass}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        placeholder={placeholder}
        autoComplete={autoComplete}
      />
    </label>
  );
}

export default function RecruiterOnboardingPage() {
  const router = useRouter();
  const [form, setForm] = useState<RecruiterOnboardingInput>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [canOnboard, setCanOnboard] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [checkingCode, setCheckingCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verificationId, setVerificationId] = useState<string | null>(null);
  const [verificationCode, setVerificationCode] = useState("");
  const [phoneVerified, setPhoneVerified] = useState(false);

  const update = (key: keyof RecruiterOnboardingInput, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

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
      if (!firebaseUser.emailVerified) {
        router.replace("/auth/verify");
        return;
      }
      await firebaseUser.getIdToken(true);
      const me = await apiClient.sync();
      if (!me.account_role) {
        router.replace("/onboarding/role");
        return;
      }
      if (me.account_role !== "recruiter") {
        router.replace(
          me.onboarding_completed ? "/dashboard" : "/onboarding",
        );
        return;
      }
      if (me.onboarding_completed) {
        router.replace("/recruiter/dashboard");
        return;
      }
      setCanOnboard(true);
      const saved = await apiClient.getRecruiterOnboarding();
      if (saved) {
        setForm({
          full_name: saved.full_name,
          official_email: saved.official_email,
          mobile_number: saved.mobile_number,
          job_title: saved.job_title,
          department: saved.department ?? "",
          linkedin_url: saved.linkedin_url ?? "",
          work_experience: saved.work_experience ?? "",
          company_name: saved.company_name,
          company_website: saved.company_website,
          company_email_domain: saved.company_email_domain,
          company_location: saved.company_location,
          company_industry: saved.company_industry,
          company_size: saved.company_size,
          company_linkedin_url: saved.company_linkedin_url ?? "",
          company_registration_information:
            saved.company_registration_information ?? "",
        });
        setPhoneVerified(
          saved.mobile_verified && firebaseUser.phoneNumber === saved.mobile_number,
        );
      } else {
        setForm((current) => ({
          ...current,
          full_name: firebaseUser.displayName ?? "",
          official_email: firebaseUser.email ?? "",
          mobile_number: firebaseUser.phoneNumber ?? "",
        }));
        setPhoneVerified(Boolean(firebaseUser.phoneNumber));
      }
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "We couldn't load recruiter setup. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  async function sendCode() {
    setError(null);
    if (!/^\+[1-9]\d{7,14}$/.test(form.mobile_number.trim())) {
      setError("Enter your mobile number with its country code, for example +14155550123.");
      return;
    }
    setSendingCode(true);
    try {
      const id = await sendPhoneVerificationCode(
        form.mobile_number.trim(),
        "recruiter-phone-recaptcha",
      );
      setVerificationId(id);
      setPhoneVerified(false);
    } catch (sendError) {
      setError(
        sendError instanceof Error
          ? sendError.message
          : "We couldn't send the verification code. Check the number and try again.",
      );
    } finally {
      setSendingCode(false);
    }
  }

  async function verifyCode() {
    if (!verificationId) return;
    setError(null);
    setCheckingCode(true);
    try {
      const verifiedNumber = await verifyPhoneNumberCode(
        verificationId,
        verificationCode.trim(),
      );
      if (verifiedNumber !== form.mobile_number.trim()) {
        throw new Error("The verified number does not match the number in your profile.");
      }
      setPhoneVerified(true);
      setVerificationId(null);
      setVerificationCode("");
    } catch (verifyError) {
      setError(
        verifyError instanceof Error
          ? verifyError.message
          : "That code could not be verified. Check it and try again.",
      );
    } finally {
      setCheckingCode(false);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!phoneVerified) {
      setError("Verify your mobile number before continuing.");
      return;
    }
    setSaving(true);
    try {
      const payload: RecruiterOnboardingInput = {
        ...form,
        full_name: form.full_name.trim(),
        official_email: form.official_email.trim(),
        mobile_number: form.mobile_number.trim(),
        job_title: form.job_title.trim(),
        department: form.department?.trim() || null,
        linkedin_url: form.linkedin_url?.trim() || null,
        work_experience: form.work_experience?.trim() || null,
        company_name: form.company_name.trim(),
        company_website: form.company_website.trim(),
        company_email_domain: form.company_email_domain.trim(),
        company_location: form.company_location.trim(),
        company_industry: form.company_industry.trim(),
        company_size: form.company_size.trim(),
        company_linkedin_url: form.company_linkedin_url?.trim() || null,
        company_registration_information:
          form.company_registration_information?.trim() || null,
      };
      await apiClient.saveRecruiterOnboarding(payload);
      router.replace("/recruiter/dashboard");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "We couldn't save your recruiter profile. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="mx-auto min-h-screen max-w-4xl space-y-4 p-4 sm:p-8">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </main>
    );
  }

  if (error && !form.official_email) {
    return (
      <main className="mx-auto min-h-screen max-w-2xl p-4 sm:p-8">
        <ErrorState message={error} onRetry={() => void load()} />
      </main>
    );
  }

  if (!canOnboard) return null;

  return (
    <main className="min-h-screen bg-background px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-4xl">
        <Link href="/" className="text-xl font-extrabold tracking-tight text-primary">
          Interv<span className="text-pink-accent">Ai</span>
        </Link>
        <header className="mt-8">
          <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">
            Recruiter setup · 1 of 1
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-primary">
            Set up your recruiter profile
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-secondary">
            Add your contact and company details. Phone verification is required. Company
            verification controls access to publishing and candidate information.
          </p>
        </header>

        <form onSubmit={submit} className="mt-7 space-y-5">
          <section className="rounded-card border border-border bg-surface p-5 shadow-card sm:p-7">
            <h2 className="text-lg font-extrabold text-ink-primary">Your information</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <TextField
                id="full_name"
                label="Full name"
                value={form.full_name}
                onChange={(value) => update("full_name", value)}
                required
                autoComplete="name"
              />
              <TextField
                id="official_email"
                label="Official email"
                value={form.official_email}
                onChange={(value) => update("official_email", value)}
                type="email"
                required
                autoComplete="email"
              />
              <TextField
                id="job_title"
                label="Job title"
                value={form.job_title}
                onChange={(value) => update("job_title", value)}
                required
                autoComplete="organization-title"
              />
              <TextField
                id="department"
                label="Department"
                value={form.department ?? ""}
                onChange={(value) => update("department", value)}
                autoComplete="organization"
              />
              <div className="sm:col-span-2">
                <TextField
                  id="linkedin_url"
                  label="LinkedIn profile"
                  value={form.linkedin_url ?? ""}
                  onChange={(value) => update("linkedin_url", value)}
                  type="url"
                  placeholder="https://www.linkedin.com/in/your-profile"
                />
              </div>
              <label htmlFor="work_experience" className={`${labelClass} sm:col-span-2`}>
                Work experience
                <textarea
                  id="work_experience"
                  className={inputClass}
                  rows={3}
                  maxLength={4000}
                  value={form.work_experience ?? ""}
                  onChange={(event) => update("work_experience", event.target.value)}
                  placeholder="A short overview of your recruiting or hiring experience"
                />
              </label>
              <div className="sm:col-span-2">
                <label htmlFor="mobile_number" className={labelClass}>
                  Mobile number
                </label>
                <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                  <input
                    id="mobile_number"
                    className={`${inputClass} mt-0 min-w-0 flex-1`}
                    type="tel"
                    value={form.mobile_number}
                    onChange={(event) => {
                      update("mobile_number", event.target.value);
                      setPhoneVerified(false);
                      setVerificationId(null);
                    }}
                    placeholder="+14155550123"
                    autoComplete="tel"
                    required
                  />
                  <PillButton
                    type="button"
                    variant={phoneVerified ? "success" : "secondary"}
                    disabled={phoneVerified || sendingCode || checkingCode}
                    onClick={() => void sendCode()}
                    className="shrink-0"
                  >
                    {phoneVerified ? "Number verified" : sendingCode ? "Sending code…" : "Send code"}
                  </PillButton>
                </div>
                <p className="mt-1.5 text-xs text-ink-muted">
                  Use international format. Firebase sends a one-time verification code.
                </p>
                {verificationId && (
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <label htmlFor="verification_code" className="sr-only">
                      SMS verification code
                    </label>
                    <input
                      id="verification_code"
                      className={`${inputClass} mt-0 min-w-0 flex-1`}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={verificationCode}
                      onChange={(event) => setVerificationCode(event.target.value)}
                      placeholder="Enter the code"
                      required
                    />
                    <PillButton
                      type="button"
                      disabled={checkingCode || verificationCode.trim().length < 4}
                      onClick={() => void verifyCode()}
                      className="shrink-0"
                    >
                      {checkingCode ? "Verifying…" : "Verify number"}
                    </PillButton>
                  </div>
                )}
                <div id="recruiter-phone-recaptcha" />
              </div>
            </div>
          </section>

          <section className="rounded-card border border-border bg-surface p-5 shadow-card sm:p-7">
            <h2 className="text-lg font-extrabold text-ink-primary">Company information</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              A verified company email domain can confirm your organization. If the domains
              don’t match, the company will need an administrator review.
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <TextField
                id="company_name"
                label="Company name"
                value={form.company_name}
                onChange={(value) => update("company_name", value)}
                required
                autoComplete="organization"
              />
              <TextField
                id="company_website"
                label="Official website"
                value={form.company_website}
                onChange={(value) => update("company_website", value)}
                type="url"
                placeholder="https://company.com"
                required
                autoComplete="url"
              />
              <TextField
                id="company_email_domain"
                label="Company email domain"
                value={form.company_email_domain}
                onChange={(value) => update("company_email_domain", value)}
                placeholder="company.com"
                required
              />
              <TextField
                id="company_location"
                label="Company location"
                value={form.company_location}
                onChange={(value) => update("company_location", value)}
                required
                autoComplete="address-level2"
              />
              <TextField
                id="company_industry"
                label="Industry"
                value={form.company_industry}
                onChange={(value) => update("company_industry", value)}
                required
              />
              <label htmlFor="company_size" className={labelClass}>
                Company size
                <select
                  id="company_size"
                  className={inputClass}
                  value={form.company_size}
                  onChange={(event) => update("company_size", event.target.value)}
                  required
                >
                  <option value="">Select size</option>
                  <option value="1-10">1–10 employees</option>
                  <option value="11-50">11–50 employees</option>
                  <option value="51-200">51–200 employees</option>
                  <option value="201-500">201–500 employees</option>
                  <option value="501-1000">501–1,000 employees</option>
                  <option value="1001+">1,001+ employees</option>
                </select>
              </label>
              <TextField
                id="company_linkedin_url"
                label="Company LinkedIn page"
                value={form.company_linkedin_url ?? ""}
                onChange={(value) => update("company_linkedin_url", value)}
                type="url"
                placeholder="https://www.linkedin.com/company/..."
              />
              <label htmlFor="company_registration_information" className={labelClass}>
                Company registration information
                <textarea
                  id="company_registration_information"
                  className={inputClass}
                  rows={2}
                  maxLength={2000}
                  value={form.company_registration_information ?? ""}
                  onChange={(event) =>
                    update("company_registration_information", event.target.value)
                  }
                  placeholder="Optional registration details"
                />
              </label>
            </div>
          </section>

          <p className="text-xs leading-5 text-ink-muted">
            Your company starts in a restricted state. Until its status is verified, you
            cannot publish jobs or view sensitive candidate information.
          </p>
          {error && <p role="alert" className="rounded-xl bg-error-soft p-3 text-sm text-error">{error}</p>}
          <div className="flex flex-col-reverse justify-between gap-3 sm:flex-row sm:items-center">
            <Link href="/onboarding/role" className="text-center text-sm font-semibold text-ink-secondary hover:text-primary">
              Back to account type
            </Link>
            <PillButton
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto"
            >
              {saving ? "Saving profile…" : "Save and continue"}
            </PillButton>
          </div>
        </form>
      </div>
    </main>
  );
}
