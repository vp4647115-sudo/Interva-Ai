"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Check, Signal } from "lucide-react";

export default function InterviewThanksPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const role = searchParams.get("role") || "your";
  const reportId = searchParams.get("report");
  const rating = Number(searchParams.get("rating") || 0);

  function viewReport() {
    if (reportId) {
      router.push(`/mock-interviews?report=${encodeURIComponent(reportId)}`);
      return;
    }
    router.push("/mock-interviews");
  }

  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden bg-[#101010] text-white">
      <div aria-hidden className="interview-ambient pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(29,78,216,0.42),transparent_42%),radial-gradient(ellipse_at_bottom_right,rgba(147,51,234,0.38),transparent_43%)]" />
      <header className="relative z-10 flex h-14 shrink-0 items-center justify-between border-b border-white/[0.06] px-4 sm:px-7">
        <a href="/mock-interviews" className="text-xl font-black tracking-tight">Interv<span className="text-blue-400">AI</span></a>
        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300" aria-label="Connection status">
          <Signal className="h-4 w-4" />
          Interview complete
        </div>
      </header>

      <section className="relative z-10 flex flex-1 items-center justify-center px-5 py-12 text-center">
        <div className="feedback-card max-w-2xl">
          <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-full border-[3px] border-emerald-400 bg-emerald-500/15 text-emerald-300 shadow-[0_0_38px_rgba(52,211,153,0.18),inset_0_0_30px_rgba(52,211,153,0.08)] sm:h-[118px] sm:w-[118px]">
            <Check className="h-14 w-14 stroke-[2.5] sm:h-16 sm:w-16" />
          </div>
          <h1 className="mt-7 text-[clamp(1.7rem,4vw,2.4rem)] font-medium tracking-tight text-white/90">
            Thank you for taking the interview!
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-blue-100/70 sm:text-base">
            We appreciate your time and effort. Your {role} interview and feedback have been recorded successfully.
          </p>
          {rating > 0 && <p className="mt-3 text-xs text-white/45">Your feedback rating: {rating} out of 5</p>}
          <p className="mt-5 text-xs text-blue-100/65">You can view your interview report or return to IntervAI.</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={viewReport} className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-7 py-3.5 text-sm font-extrabold text-white shadow-[0_8px_24px_rgba(16,185,129,0.2)] transition-all hover:-translate-y-0.5 hover:bg-emerald-400">
              {reportId ? "View report" : "Back to interviews"}
              {reportId && <ArrowRight className="h-4 w-4" />}
            </button>
            {reportId && (
              <button type="button" onClick={() => router.push("/mock-interviews")} className="rounded-full border border-white/10 bg-white/[0.1] px-7 py-3.5 text-sm font-bold text-white/90 transition-colors hover:bg-white/[0.16]">
                Explore IntervAI
              </button>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
