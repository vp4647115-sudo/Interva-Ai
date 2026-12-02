"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Heart, Signal, Sparkles } from "lucide-react";

const RATINGS = [
  { value: 1, emoji: "😠", label: "Poor" },
  { value: 2, emoji: "😟", label: "Not great" },
  { value: 3, emoji: "😐", label: "Okay" },
  { value: 4, emoji: "😃", label: "Nice" },
  { value: 5, emoji: "😍", label: "Loved it!" },
];

export default function InterviewFeedbackPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const role = searchParams.get("role") || "your";
  const reportId = searchParams.get("report");
  const notice = searchParams.get("notice");
  const duration = Number(searchParams.get("duration") || 0);

  function continueToNextStep() {
    if (reportId) {
      router.push(`/mock-interviews?report=${encodeURIComponent(reportId)}`);
      return;
    }
    router.push("/mock-interviews");
  }

  function submitFeedback() {
    if (rating === null) return;
    const feedback = {
      rating,
      comment: comment.trim(),
      role,
      durationSeconds: duration,
      submittedAt: new Date().toISOString(),
    };
    window.sessionStorage.setItem("mock-interview-feedback", JSON.stringify(feedback));
    const params = new URLSearchParams({ role, rating: String(rating), duration: String(duration) });
    if (reportId) params.set("report", reportId);
    router.push(`/mock-interviews/feedback/thanks?${params.toString()}`);
  }

  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden bg-[#101010] text-white">
      <div aria-hidden className="interview-ambient pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(29,78,216,0.42),transparent_42%),radial-gradient(ellipse_at_bottom_right,rgba(147,51,234,0.38),transparent_43%)]" />
      <header className="relative z-10 flex h-14 shrink-0 items-center justify-between border-b border-white/[0.06] px-4 sm:px-7">
        <a href="/mock-interviews" className="text-xl font-black tracking-tight">Interv<span className="text-blue-400">AI</span></a>
        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300" aria-label="Connection status">
          <Signal className="h-4 w-4" />
          Interview ended
        </div>
      </header>

      <section className="relative z-10 flex flex-1 items-center justify-center px-4 py-10">
        <div className="feedback-card w-full max-w-[550px] overflow-hidden rounded-[26px] border border-white/[0.08] bg-[#17171d]/95 shadow-[0_30px_100px_rgba(0,0,0,0.45)] backdrop-blur">
          <>
              <div className="px-6 pb-7 pt-8 text-center sm:px-10 sm:pt-10">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/10 bg-amber-300/[0.08] px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                  <Heart className="h-3 w-3 fill-pink-400 text-pink-400" /> Feedback
                </span>
                <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-[28px]">How was your experience?</h1>
                <p className="mx-auto mt-2 max-w-md text-sm leading-5 text-white/60">
                  Your review will help us improve the mock interview experience for everyone.
                </p>
                <p className="mt-2 text-xs text-white/40">{role} interview · {Math.floor(duration / 60)} min {duration % 60} sec</p>

                {notice && (
                  <p role="status" className="mt-5 rounded-xl border border-amber-300/20 bg-amber-300/[0.08] px-4 py-3 text-left text-xs leading-5 text-amber-100/85">
                    The call has ended, but a performance report could not be generated: {notice}
                  </p>
                )}

                <div className="mt-7 flex justify-center gap-2 sm:gap-5" role="group" aria-label="Rate your interview experience">
                  {RATINGS.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setRating(item.value)}
                      aria-label={`${item.value} out of 5: ${item.label}`}
                      aria-pressed={rating === item.value}
                      className={`group flex min-w-0 flex-col items-center gap-2 rounded-xl p-1 transition-transform duration-200 hover:-translate-y-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300 ${rating === item.value ? "scale-105" : ""}`}
                    >
                      <span className={`flex h-[60px] w-[60px] items-center justify-center rounded-full text-[27px] transition-all duration-200 sm:h-[72px] sm:w-[72px] sm:text-[32px] ${rating === item.value ? "bg-violet-500/25 ring-2 ring-violet-300 shadow-[0_0_24px_rgba(139,92,246,0.28)]" : "bg-white/[0.08] group-hover:bg-white/[0.14]"}`}>{item.emoji}</span>
                      <span className={`rounded-md px-2 py-1 text-[10px] font-bold sm:text-xs ${rating === item.value ? "bg-violet-400/20 text-violet-100" : "bg-white/[0.06] text-white/55"}`}>{item.label}</span>
                    </button>
                  ))}
                </div>

                <label htmlFor="interview-feedback" className="sr-only">Tell us more about your experience</label>
                <textarea
                  id="interview-feedback"
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  placeholder="Tell us more about your experience..."
                  maxLength={1000}
                  className="mt-6 min-h-24 w-full resize-y rounded-xl border border-white/[0.06] bg-white/[0.09] px-4 py-4 text-sm leading-6 text-white outline-none transition-colors placeholder:text-white/45 focus:border-blue-400/60 focus:bg-white/[0.11]"
                />
              </div>
              <div className="border-t border-white/[0.06] bg-black/10 px-6 py-5 text-center sm:px-10">
                <button
                  type="button"
                  onClick={submitFeedback}
                  disabled={rating === null}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#1260b5] px-6 py-3.5 text-sm font-bold text-white transition-all hover:bg-[#1672d0] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Sparkles className="h-4 w-4" />
                  Submit feedback
                </button>
                <button type="button" onClick={continueToNextStep} className="mt-4 px-5 py-1 text-sm font-medium text-white/65 transition-colors hover:text-white">
                  Skip
                </button>
              </div>
          </>
        </div>
      </section>
    </main>
  );
}
