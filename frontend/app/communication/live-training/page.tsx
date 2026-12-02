"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  AudioLines,
  BookOpenCheck,
  BrainCircuit,
  Camera,
  CameraOff,
  ChevronDown,
  CircleHelp,
  Clock3,
  Languages,
  MessageSquare,
  Mic,
  Mic2,
  MicOff,
  Radio,
  SpellCheck,
  Sparkles,
  Square,
  TriangleAlert,
  Volume2,
  Zap,
} from "lucide-react";
import RequireOnboarding from "@/components/auth/RequireOnboarding";
import Sidebar from "@/components/dashboard/Sidebar";
import {
  communicationApi,
  scoreLabel,
  type CommAnalysis,
  type CommMode,
  type CommSkill,
  type LiveSessionResult,
} from "@/services/communication";
import { useGeminiLive, type GeminiLiveTranscript } from "@/lib/speech/useGeminiLive";
import { useCameraStream } from "@/lib/speech/useCameraStream";
import { useFaceEmotionScanner } from "@/lib/speech/useFaceEmotionScanner";

// ── Constants ─────────────────────────────────────────────────────────────

const STARTER_QUESTIONS = [
  "Tell me about yourself.",
  "What project are you most proud of?",
  "Why are you interested in this role?",
  "Describe a challenge you overcame at work.",
  "How do you handle pressure or tight deadlines?",
];

// ── AI Avatar ─────────────────────────────────────────────────────────────

function AiAvatar({ speaking, audioLevel }: { speaking: boolean; audioLevel: number }) {
  const scale = speaking ? 1 + audioLevel * 0.35 : 1;
  const glowOpacity = speaking ? 0.3 + audioLevel * 0.5 : 0.15;
  const ringScale1 = speaking ? 1.2 + audioLevel * 0.4 : 1;
  const ringScale2 = speaking ? 1.4 + audioLevel * 0.6 : 1;
  const ringScale3 = speaking ? 1.6 + audioLevel * 0.8 : 1;

  return (
    <div className="relative flex items-center justify-center">
      {/* Outer glow */}
      <div
        className="absolute h-56 w-56 rounded-full transition-all duration-300"
        style={{
          background: `radial-gradient(circle, rgba(108,76,255,${glowOpacity}) 0%, transparent 70%)`,
          transform: `scale(${ringScale3})`,
        }}
      />

      {/* Ring 3 */}
      <div
        className="absolute h-44 w-44 rounded-full border border-primary/20 transition-all duration-200"
        style={{ transform: `scale(${ringScale3})`, opacity: speaking ? 0.4 : 0.1 }}
      />

      {/* Ring 2 */}
      <div
        className="absolute h-36 w-36 rounded-full border-2 border-primary/30 transition-all duration-200"
        style={{ transform: `scale(${ringScale2})`, opacity: speaking ? 0.5 : 0.15 }}
      />

      {/* Ring 1 */}
      <div
        className="absolute h-28 w-28 rounded-full border-2 border-primary/40 transition-all duration-150"
        style={{ transform: `scale(${ringScale1})`, opacity: speaking ? 0.6 : 0.2 }}
      />

      {/* Core orb */}
      <div
        className="relative z-10 flex h-24 w-24 items-center justify-center rounded-full shadow-lg transition-transform duration-150"
        style={{
          background: "linear-gradient(135deg, #6C4CFF 0%, #F72585 50%, #6C4CFF 100%)",
          backgroundSize: "200% 200%",
          animation: speaking ? "avatar-gradient 3s ease infinite" : "avatar-gradient 8s ease infinite",
          transform: `scale(${scale})`,
        }}
      >
        <div
          className="h-8 w-8 rounded-full bg-white/30 backdrop-blur-sm transition-all duration-200"
          style={{ transform: `scale(${speaking ? 0.8 + audioLevel * 0.4 : 0.7})` }}
        />
      </div>

      <style jsx>{`
        @keyframes avatar-gradient {
          0%, 100% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
        }
      `}</style>
    </div>
  );
}

// ── Chat message bubble ───────────────────────────────────────────────────

function ChatBubble({ msg }: { msg: GeminiLiveTranscript }) {
  const isUser = msg.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-6 ${
          isUser
            ? "rounded-br-md bg-primary text-white"
            : "rounded-bl-md bg-surface-alt text-ink-primary"
        }`}
      >
        <p className="text-[10px] font-extrabold uppercase tracking-wider opacity-60 mb-1">
          {isUser ? "You" : "AI Coach"}
        </p>
        {msg.text}
      </div>
    </div>
  );
}

// ── Score results panel ───────────────────────────────────────────────────

function ScorePanel({
  result,
  onRetry,
}: {
  result: CommAnalysis | LiveSessionResult;
  onRetry?: () => void;
}) {
  const overall = result.overallScore ?? 0;
  const skills = result.skills ?? {};
  const strengths = result.strengths ?? [];
  const weaknesses = result.weaknesses ?? [];
  const coachMessage = "coachMessage" in result ? result.coachMessage : undefined;
  const correction = "correction" in result ? result.correction : undefined;
  const explanation = "explanation" in result ? result.explanation : undefined;
  const betterVersion = "betterVersion" in result ? result.betterVersion : undefined;
  const nextExercise = result.nextExercise;

  return (
    <div className="space-y-5">
      {/* Coach lesson */}
      {(correction || betterVersion) && (
        <div className="rounded-card border border-primary/30 bg-primary-soft/50 p-5 shadow-card">
          <p className="text-xs font-extrabold uppercase tracking-wider text-primary">Coach lesson</p>
          {correction && (
            <p className="mt-3 text-sm font-extrabold leading-6 text-ink-primary">{correction}</p>
          )}
          {explanation && (
            <p className="mt-2 text-sm leading-6 text-ink-secondary">{explanation}</p>
          )}
          {betterVersion && (
            <div className="mt-4 border-l-2 border-primary pl-3">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-ink-muted">
                Try saying it like this
              </p>
              <p className="mt-1 text-sm italic leading-6 text-ink-primary">&quot;{betterVersion}&quot;</p>
            </div>
          )}
        </div>
      )}

      {/* Overall score */}
      <div className="rounded-card bg-ink-primary p-6 text-white shadow-card">
        <p className="text-xs font-extrabold uppercase tracking-wider text-white/60">
          Your communication score
        </p>
        <div className="mt-3 flex items-end gap-2">
          <span className="text-5xl font-extrabold">{overall}</span>
          <span className="mb-1 text-sm text-white/60">/ 100</span>
        </div>
        <p className="mt-2 text-sm font-bold text-pink-accent">{scoreLabel(overall)}</p>
      </div>

      {/* Skill breakdown */}
      {Object.keys(skills).length > 0 && (
        <div className="rounded-card border border-border bg-white p-5 shadow-card">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-secondary">
            Skill breakdown
          </h3>
          <div className="mt-3 space-y-2.5">
            {Object.entries(skills).map(([k, v]) => (
              <div key={k}>
                <div className="flex justify-between text-xs font-bold">
                  <span className="capitalize text-ink-secondary">{k}</span>
                  <span>{v}%</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-border/60">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${v}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Coach message */}
      {coachMessage && (
        <div className="rounded-card border border-primary/30 bg-primary-soft/50 p-5">
          <p className="text-sm leading-6 text-ink-primary">
            <span className="font-extrabold">Coach: </span>
            {coachMessage}
          </p>
        </div>
      )}

      {/* Strengths & weaknesses */}
      {strengths.length > 0 && (
        <div className="rounded-card border border-border bg-white p-5 shadow-card">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-success">
            What you did well
          </h3>
          <ul className="mt-2 space-y-1.5 text-sm text-ink-secondary">
            {strengths.map((s) => (
              <li key={s}>✓ {s}</li>
            ))}
          </ul>
          {weaknesses.length > 0 && (
            <>
              <h3 className="mt-4 text-xs font-extrabold uppercase tracking-wider text-warning">
                What to improve
              </h3>
              <ul className="mt-2 space-y-1.5 text-sm text-ink-secondary">
                {weaknesses.map((w) => (
                  <li key={w}>• {w}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      {/* Next exercise */}
      {nextExercise && (
        <div className="rounded-card border border-border bg-white p-5 shadow-card">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-secondary">
            Practice task
          </h3>
          <p className="mt-2 text-sm leading-6 text-ink-primary">{nextExercise.instruction}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 inline-flex items-center gap-2 rounded-pill bg-primary px-5 py-2.5 text-sm font-extrabold text-white hover:bg-primary-hover"
            >
              Practice Again <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      <Link
        href="/communication/progress"
        className="block rounded-pill border border-border py-3 text-center text-sm font-extrabold text-ink-secondary hover:border-primary hover:text-primary"
      >
        View progress →
      </Link>
    </div>
  );
}

// ── Main page component ───────────────────────────────────────────────────

function LiveTrainingContent() {
  const [skills, setSkills] = useState<CommSkill[]>([]);
  const [modes, setModes] = useState<CommMode[]>([]);
  const [skill, setSkill] = useState("clarity");
  const [mode, setMode] = useState("free");
  const [question, setQuestion] = useState(STARTER_QUESTIONS[0]);
  const [phase, setPhase] = useState<"setup" | "active" | "results">("setup");
  const [duration, setDuration] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [liveResult, setLiveResult] = useState<LiveSessionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showTranscript, setShowTranscript] = useState(false);
  const [shareVisualCues, setShareVisualCues] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  // Hooks
  const live = useGeminiLive();
  const camera = useCameraStream();
  const faceScanner = useFaceEmotionScanner({
    externalStream: camera.stream,
    enabled: shareVisualCues && camera.active,
    onSummary: live.setFacialSummary,
  });
  const stopLive = live.stop;
  const stopCamera = camera.stop;
  const startLive = live.start;
  const startCamera = camera.start;
  const cameraActive = camera.active;
  const getFullTranscript = live.getFullTranscript;

  // ── Load skill library ──────────────────────────────────────────────

  useEffect(() => {
    communicationApi
      .listSkills()
      .then((d) => {
        setSkills(d.skills);
        setModes(d.modes);
      })
      .catch(() => setError("Could not load the skill library."));
  }, []);

  // ── Timer ───────────────────────────────────────────────────────────

  useEffect(() => {
    if (live.listening) {
      timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [live.listening]);

  // ── Propagate live errors ───────────────────────────────────────────

  useEffect(() => {
    if (live.error) setError(live.error);
  }, [live.error]);

  // ── Auto-scroll transcript ──────────────────────────────────────────

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [live.messages]);

  // ── Auto cleanup on unmount or tab exit ──────────────────────────────

  useEffect(() => {
    return () => {
      stopLive();
      stopCamera();
    };
  }, [stopLive, stopCamera]);

  // ── Start session ───────────────────────────────────────────────────

  const toggleCamera = useCallback(async () => {
    if (cameraActive) {
      stopCamera();
      return;
    }

    await startCamera();
  }, [cameraActive, stopCamera, startCamera]);

  const startSession = useCallback(async () => {
    setError(null);
    setLiveResult(null);
    setDuration(0);

    if (shareVisualCues) await startCamera();

    setPhase("active");
    await startLive(question, skill, mode);
  }, [question, skill, mode, shareVisualCues, startLive, startCamera]);

  // ── Stop session & analyze ──────────────────────────────────────────

  const stopSession = useCallback(async () => {
    stopLive();
    stopCamera();

    const { userText, aiText } = getFullTranscript();
    if (!userText.trim()) {
      setError("We couldn't capture your speech. Check your microphone and try again.");
      setPhase("setup");
      return;
    }

    setAnalyzing(true);
    setError(null);
    try {
      const res = await communicationApi.saveLiveSession({
        userTranscript: userText,
        aiTranscript: aiText,
        skill,
        mode,
        durationSeconds: duration,
      });
      setLiveResult(res);
      setPhase("results");
    } catch (e) {
      setError(e instanceof Error ? e.message : "AI coaching is temporarily unavailable.");
      setPhase("setup");
    } finally {
      setAnalyzing(false);
    }
  }, [stopLive, stopCamera, getFullTranscript, skill, mode, duration]);

  // ── Retry with feedback ─────────────────────────────────────────────

  const retryWithFeedback = useCallback(async () => {
    const nextQ =
      liveResult && "nextQuestion" in liveResult && liveResult.nextQuestion
        ? liveResult.nextQuestion
        : question;
    setQuestion(nextQ);
    setLiveResult(null);
    setDuration(0);
    setError(null);
    setPhase("active");
    if (shareVisualCues) await startCamera();
    await startLive(nextQ, skill, mode);
  }, [liveResult, question, skill, mode, shareVisualCues, startLive, startCamera]);

  // ── Reset ───────────────────────────────────────────────────────────

  const resetSession = useCallback(() => {
    stopLive();
    stopCamera();
    setPhase("setup");
    setLiveResult(null);
    setDuration(0);
    setError(null);
  }, [stopLive, stopCamera]);

  // ── Derived values ──────────────────────────────────────────────────

  const mmss = `${String(Math.floor(duration / 60)).padStart(2, "0")}:${String(duration % 60).padStart(2, "0")}`;
  const activeSkill = skills.find((s) => s.id === skill);

  // ── Render ──────────────────────────────────────────────────────────

  return (
    <div className="flex min-h-screen flex-col bg-background md:flex-row">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
      {/* Top bar */}
      <header className="flex items-center justify-between border-b border-border bg-white px-5 py-4 sm:px-8">
        <div className="flex items-center gap-3">
          <Link
            href="/communication"
            className="flex items-center gap-1.5 rounded-pill border border-border px-3 py-1.5 text-xs font-bold text-ink-secondary hover:border-primary hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </Link>
          <div>
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.18em] text-primary">
              <Sparkles className="h-4 w-4" /> Live Training
            </div>
            <h1 className="text-lg font-extrabold tracking-tight text-ink-primary sm:text-xl">
              Face-to-Face AI Coach
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {phase === "active" && (
            <span className="rounded-pill bg-ink-primary px-4 py-1.5 text-xs font-extrabold text-white tabular-nums">
              {mmss}
            </span>
          )}
          {phase === "active" && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-xs font-extrabold ${
                live.listening
                  ? "bg-success-soft text-success"
                  : "bg-surface-alt text-ink-secondary"
              }`}
            >
              {live.listening ? (
                <>
                  <Mic className="h-3.5 w-3.5" /> Live
                </>
              ) : (
                <>
                  <MicOff className="h-3.5 w-3.5" /> Connecting
                </>
              )}
            </span>
          )}
        </div>
      </header>

      {/* Error banner */}
      {error && (
        <div
          className="mx-5 mt-4 flex items-start gap-3 rounded-card bg-error-soft p-4 text-sm text-error sm:mx-8"
          role="alert"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {/* ── SETUP PHASE ────────────────────────────────────────────── */}
      {phase === "setup" && (
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-12 sm:px-8">
          <section className="relative mt-6 overflow-hidden rounded-[26px] border border-[#e4e9f5] bg-gradient-to-r from-[#f3f0ff] via-[#edf3ff] to-[#e5f4ff] px-6 py-8 sm:px-10 sm:py-9">
            <div className="relative z-10 max-w-2xl lg:max-w-[58%]">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#211b86] px-3.5 py-1.5 text-xs font-extrabold tracking-wide text-white shadow-sm">
                <Sparkles className="h-3.5 w-3.5 text-[#dcd7ff]" /> Speak AI
              </span>
              <h2 className="mt-4 text-[clamp(2rem,5vw,3.3rem)] font-black leading-[1.05] tracking-tight text-[#34343b]">
                English Comms <span className="text-[#0879e8]">Test</span>
              </h2>
              <p className="mt-3 text-sm font-medium text-[#5e6471] sm:text-base">
                Find your spoken English level in a few minutes.
              </p>
            </div>

            <div className="relative mx-auto mt-8 flex h-36 max-w-[390px] items-center justify-center lg:absolute lg:right-8 lg:top-1/2 lg:mt-0 lg:w-[38%] lg:-translate-y-1/2">
              <div className="absolute h-36 w-36 rounded-full bg-white/70 shadow-[0_12px_35px_rgba(80,100,150,0.12)]" />
              <div className="relative flex h-28 w-20 items-center justify-center rounded-[42%] border border-white/80 bg-gradient-to-b from-[#fafcff] via-[#dce5f0] to-[#8291a3] shadow-[0_15px_24px_rgba(49,62,86,0.25)]">
                <div className="flex h-[76px] w-9 flex-col justify-center gap-1 rounded-full border border-[#677487] bg-gradient-to-b from-[#343c49] to-[#0e1724] px-1.5 shadow-inner">
                  {[0, 1, 2, 3, 4].map((line) => <span key={line} className="h-[3px] rounded-full bg-[#bdc9d8]/80" />)}
                </div>
                <div className="absolute -bottom-5 h-8 w-1 rounded-full bg-[#8794a5]" />
                <div className="absolute -bottom-6 h-1.5 w-16 rounded-full bg-[#8794a5]" />
              </div>
              {[
                { label: "Pronunciation", icon: <Mic2 className="h-4 w-4" />, className: "left-1 top-0" },
                { label: "Grammar", icon: <SpellCheck className="h-4 w-4" />, className: "right-5 top-1" },
                { label: "Vocabulary", icon: <AudioLines className="h-4 w-4" />, className: "right-0 bottom-2" },
                { label: "Fluency", icon: <BrainCircuit className="h-4 w-4" />, className: "left-3 bottom-0" },
              ].map((item) => (
                <div key={item.label} className={`absolute ${item.className} flex h-[68px] w-[68px] flex-col items-center justify-center gap-1 rounded-full border border-white bg-white/95 text-[#262b36] shadow-[0_8px_20px_rgba(57,74,110,0.14)]`}>
                  {item.icon}
                  <span className="text-[9px] font-extrabold">{item.label}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold text-ink-primary">Start Practicing</h2>
              <Link href="/communication/progress" className="inline-flex items-center gap-2 rounded-full border border-[#cfe0ff] bg-[#f7faff] px-4 py-2 text-xs font-bold text-[#1768c4] transition-colors hover:bg-[#edf5ff]">
                My Attempts <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-4 rounded-[20px] border-2 border-[#dbeafd] bg-gradient-to-r from-[#f2f8ff] to-white p-5 shadow-[0_8px_24px_rgba(43,87,150,0.05)] sm:p-6">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#dbeaff] to-[#a7c8f2] text-[#174c87] shadow-inner">
                    <Languages className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-[#202b3c]">English Communication Practice</h3>
                    <p className="mt-1 text-sm text-[#66748a]">Get personal AI feedback after your practice session.</p>
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[11px] font-semibold text-[#556274]">
                      <span className="inline-flex items-center gap-1.5"><CircleHelp className="h-3.5 w-3.5" /> One live session</span>
                      <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" /> A few minutes</span>
                      <span className="inline-flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5" /> Personalized feedback</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void startSession()}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#0879e8] px-7 py-3 text-sm font-extrabold text-white shadow-[0_5px_14px_rgba(8,121,232,0.2)] transition-all hover:-translate-y-0.5 hover:bg-[#066ad0]"
                >
                  <Mic className="h-4 w-4" /> Start Practice
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowCustomize((value) => !value)}
                aria-expanded={showCustomize}
                className="mt-5 inline-flex items-center gap-2 border-t border-[#e3ebf5] pt-4 text-xs font-bold text-[#33618e] transition-colors hover:text-[#0879e8]"
              >
                Customize your practice
                <ChevronDown className={`h-4 w-4 transition-transform ${showCustomize ? "rotate-180" : ""}`} />
              </button>

              {showCustomize && (
                <div className="mt-4 grid gap-5 border-t border-[#e3ebf5] pt-5 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-ink-secondary">Training skill</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {skills.map((item) => (
                        <button key={item.id} type="button" onClick={() => setSkill(item.id)} className={`rounded-full border px-3 py-2 text-xs font-bold transition-colors ${skill === item.id ? "border-[#3185dd] bg-[#e8f3ff] text-[#1264b3]" : "border-[#dfe5ec] bg-white text-[#586575] hover:border-[#9fc4e9]"}`}>
                          {item.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-ink-secondary">Conversation style</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {modes.map((item) => (
                        <button key={item.id} type="button" onClick={() => setMode(item.id)} className={`rounded-full border px-3 py-2 text-xs font-bold transition-colors ${mode === item.id ? "border-[#3185dd] bg-[#e8f3ff] text-[#1264b3]" : "border-[#dfe5ec] bg-white text-[#586575] hover:border-[#9fc4e9]"}`}>
                          {item.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-ink-secondary">Choose a starter question</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {STARTER_QUESTIONS.map((item) => (
                        <button key={item} type="button" onClick={() => setQuestion(item)} className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${question === item ? "border-[#3185dd] bg-[#e8f3ff] text-[#1264b3]" : "border-[#dfe5ec] bg-white text-[#586575] hover:border-[#9fc4e9]"}`}>
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#e3e8ef] bg-white p-4 sm:col-span-2">
                    <input type="checkbox" checked={shareVisualCues} onChange={(event) => setShareVisualCues(event.target.checked)} className="mt-1 h-4 w-4 accent-primary" />
                    <span>
                      <span className="block text-sm font-extrabold text-ink-primary">Enable optional camera coaching</span>
                      <span className="mt-1 block text-xs leading-5 text-ink-muted">Video stays on this device. Gemini receives only quality-qualified summaries of presentation cues, never camera frames.</span>
                    </span>
                  </label>
                  <div className="flex items-center gap-2 text-xs text-[#66748a] sm:col-span-2"><span className="font-bold text-[#26364a]">Selected:</span> {activeSkill?.name ?? "Communication"} · {modes.find((item) => item.id === mode)?.name ?? "Free conversation"} · “{question}”</div>
                </div>
              )}
            </div>
          </section>

          <section className="mt-10">
            <h2 className="text-lg font-extrabold text-ink-primary">How the practice test works</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { number: "1", title: "Read the question", description: "Take a moment to think about your response.", icon: <CircleHelp className="h-6 w-6" />, color: "bg-[#fff8df] text-[#815c00]", iconColor: "text-[#353535]" },
                { number: "2", title: "Record your answer", description: "Speak naturally. You can stop and try again.", icon: <Mic2 className="h-6 w-6" />, color: "bg-[#e2f0ff] text-[#07529a]", iconColor: "text-[#353535]" },
                { number: "3", title: "Get instant feedback", description: "Review your score, transcript, and one practical tip.", icon: <Zap className="h-6 w-6" />, color: "bg-[#fde8ef] text-[#b32658]", iconColor: "text-[#353535]" },
                { number: "4", title: "Check your CEFR score", description: "See your communication level after your submission.", icon: <Award className="h-6 w-6" />, color: "bg-[#eee9ff] text-[#5141a6]", iconColor: "text-[#353535]" },
              ].map((item) => (
                <div key={item.number} className={`relative min-h-[156px] overflow-hidden rounded-2xl p-4 shadow-[0_6px_20px_rgba(36,54,80,0.04)] sm:p-5 ${item.color}`}>
                  <span aria-hidden="true" className="absolute -right-1 -top-5 select-none text-[92px] font-black leading-none text-black/[0.08]">{item.number}</span>
                  <div className={`relative flex h-9 w-9 items-center justify-center ${item.iconColor}`}>{item.icon}</div>
                  <div className="relative mt-7">
                    <h3 className="text-sm font-extrabold">{item.title}</h3>
                    <p className="mt-1.5 text-[11px] leading-4 opacity-80">{item.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="relative mt-10 overflow-hidden rounded-[24px] border border-[#e5eaf2] bg-white px-5 py-7 sm:px-8">
            <div className="pointer-events-none absolute inset-x-0 bottom-14 h-24 bg-[linear-gradient(180deg,rgba(197,220,255,0.05),rgba(176,216,240,0.5),rgba(222,212,255,0.55))]" />
            <div className="relative">
              <div className="text-center">
                <p className="text-xs font-semibold text-[#788397]">A simple guide to spoken English levels</p>
                <h2 className="mt-1 text-lg font-extrabold text-[#263247]">CEFR level reference</h2>
              </div>
              <div className="mt-6 grid grid-cols-3 gap-y-5 sm:grid-cols-6">
                {[
                  { level: "A1", name: "Beginner", range: "0 – 3.0", color: "text-[#75808e]" },
                  { level: "A2", name: "Elementary", range: "3.0 – 4.0", color: "text-[#75808e]" },
                  { level: "B1", name: "Intermediate", range: "4.0 – 5.5", color: "text-[#b55e4f]" },
                  { level: "B2", name: "Upper-intermediate", range: "5.5 – 6.5", color: "text-[#b55e4f]" },
                  { level: "C1", name: "Advanced", range: "6.5 – 8.5", color: "text-[#a77b2e]" },
                  { level: "C2", name: "Proficient", range: "8.5 – 9.0", color: "text-[#a77b2e]" },
                ].map((item) => (
                  <div key={item.level} className={`relative z-10 flex flex-col items-center ${item.color}`}>
                    <span className="text-2xl font-black tracking-tight">{item.level}</span>
                    <span className="mt-1 text-[10px] font-bold text-[#3d4654]">{item.name}</span>
                    <span className="mt-0.5 text-[9px] text-[#8290a1]">{item.range}</span>
                  </div>
                ))}
              </div>
              <div className="relative z-10 mt-6 flex flex-wrap justify-center gap-2 sm:gap-0">
                {[
                  { label: "Pronunciation", icon: <Mic2 className="h-5 w-5" />, color: "border-[#c7e0fa] bg-[#c4e0fa] text-[#125b9a]" },
                  { label: "Fluency", icon: <AudioLines className="h-5 w-5" />, color: "border-[#f8d7bd] bg-[#fbe0c9] text-[#a75a19]" },
                  { label: "Grammar", icon: <SpellCheck className="h-5 w-5" />, color: "border-[#bcebd7] bg-[#c1efdb] text-[#21805a]" },
                  { label: "Vocabulary", icon: <Languages className="h-5 w-5" />, color: "border-[#f4cadb] bg-[#f6d1df] text-[#b23d69]" },
                  { label: "Relevance", icon: <BrainCircuit className="h-5 w-5" />, color: "border-[#d5cdf5] bg-[#d9d2fa] text-[#5d50aa]" },
                ].map((item) => (
                  <div key={item.label} className={`flex h-[90px] w-[90px] flex-col items-center justify-center gap-2 rounded-full border-2 shadow-sm sm:h-[102px] sm:w-[102px] sm:-ml-1 ${item.color}`}>
                    {item.icon}<span className="text-[10px] font-semibold">{item.label}</span>
                  </div>
                ))}
              </div>
              <p className="relative z-10 mt-4 text-center text-[11px] text-[#788397]">Scores reflect individual speaking dimensions; CEFR is shown as a learning reference.</p>
            </div>
          </section>
        </main>
      )}

      {/* ── ACTIVE PHASE (Google Meet Style Interface) ───────────────────────── */}
      {phase === "active" && (
        <main className="flex flex-1 flex-col">
          {/* Split screen: user camera (left) + AI avatar (right) */}
          <div className="flex flex-1 flex-col lg:flex-row">
            {/* Left: User camera / Voice mode box */}
            <div className="relative flex flex-1 items-center justify-center bg-ink-primary/95 p-6">
              <div className="relative overflow-hidden rounded-2xl shadow-lg w-full max-w-[480px] min-h-[260px] flex items-center justify-center bg-ink-primary/90">
                {camera.active ? (
                  <video
                    ref={camera.videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="h-full w-full object-cover min-h-[260px]"
                    style={{ transform: "scaleX(-1)" }}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center p-6 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/10 text-white shadow-inner mb-3">
                      <CameraOff className="h-8 w-8 text-white/50" />
                    </div>
                    <p className="text-sm font-extrabold text-white">Camera is Off</p>
                    <p className="mt-1 text-xs text-white/60">
                      Session continues uninterrupted in voice mode.
                    </p>
                    {camera.error && (
                      <p role="alert" className="mt-2 max-w-xs text-xs text-red-200">
                        {camera.error}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => void toggleCamera()}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-pill bg-primary px-4 py-1.5 text-xs font-bold text-white shadow-md hover:bg-primary-hover transition"
                    >
                      <Camera className="h-3.5 w-3.5" /> Turn On Camera
                    </button>
                  </div>
                )}

                {camera.active && shareVisualCues && (
                  <p className="absolute left-3 top-3 rounded-full bg-ink-primary/80 px-3 py-1.5 text-xs font-bold text-white">
                    {faceScanner.error
                      ? "Local analysis unavailable"
                      : faceScanner.warmupProgress < 1
                        ? `Local analysis warming up ${Math.round(faceScanner.warmupProgress * 100)}%`
                        : faceScanner.summary?.status === "available"
                          ? "Local signals ready"
                          : "Waiting for clear face frames"}
                  </p>
                )}

                {/* User label overlay */}
                <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-pill bg-ink-primary/80 px-3 py-1.5 backdrop-blur-sm">
                  <div className={`h-2 w-2 rounded-full ${live.listening ? "bg-success animate-pulse" : "bg-ink-muted"}`} />
                  <span className="text-xs font-extrabold text-white">You</span>
                </div>

                {/* Google Meet style camera overlay button */}
                <button
                  type="button"
                  onClick={() => void toggleCamera()}
                  title={camera.active ? "Turn camera off" : "Turn camera on"}
                  className={`absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full transition shadow-md ${
                    camera.active ? "bg-ink-primary/70 text-white hover:bg-ink-primary" : "bg-error text-white hover:bg-error/90"
                  }`}
                >
                  {camera.active ? <Camera className="h-4 w-4" /> : <CameraOff className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Right: AI Avatar */}
            <div className="relative flex flex-1 items-center justify-center bg-[#fbfbfe] p-6">
              <div className="flex flex-col items-center gap-6">
                <AiAvatar speaking={live.aiSpeaking} audioLevel={live.aiAudioLevel} />

                {/* AI status */}
                <div className="text-center">
                  <p className="text-lg font-extrabold text-ink-primary">AI Coach</p>
                  <div className="mt-1.5 flex items-center justify-center gap-2">
                    {live.aiSpeaking ? (
                      <>
                        <span className="relative flex h-2.5 w-2.5">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
                        </span>
                        <span className="text-xs font-bold text-primary">Speaking…</span>
                      </>
                    ) : live.listening ? (
                      <>
                        <span className="h-2.5 w-2.5 rounded-full bg-success" />
                        <span className="text-xs font-bold text-success">Listening…</span>
                      </>
                    ) : live.connected ? (
                      <>
                        <Volume2 className="h-3.5 w-3.5 animate-pulse text-ink-muted" />
                        <span className="text-xs font-bold text-ink-muted">Connecting…</span>
                      </>
                    ) : (
                      <span className="text-xs font-bold text-ink-muted">Ready</span>
                    )}
                  </div>
                </div>

                {/* Skill badge */}
                <span className="rounded-pill bg-primary-soft px-3 py-1.5 text-xs font-extrabold text-primary">
                  {activeSkill?.name ?? "Communication"} · {modes.find((m) => m.id === mode)?.name ?? "Free"}
                </span>
              </div>
            </div>
          </div>

          {/* Transcript panel */}
          {showTranscript && (
            <div className="border-t border-border bg-white px-5 sm:px-8">
              <div className="mx-auto max-w-4xl">
                <div className="max-h-48 overflow-y-auto py-4 space-y-3">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-ink-muted">
                    Live transcript
                  </p>
                  {live.messages.length === 0 && (
                    <p className="text-sm text-ink-muted">
                      {live.listening ? "AI coach is starting the conversation…" : "Connecting…"}
                    </p>
                  )}
                  {live.messages.map((msg, i) => (
                    <ChatBubble key={`${msg.role}-${i}`} msg={msg} />
                  ))}
                  <div ref={transcriptEndRef} />
                </div>
              </div>
            </div>
          )}

          {/* Google Meet Style Bottom Control Bar */}
          <div className="border-t border-border bg-white px-5 py-4 sm:px-8">
            <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-3">
              {/* Google Meet Camera Toggle Button */}
              <button
                type="button"
                onClick={() => void toggleCamera()}
                title={camera.active ? "Turn camera off" : "Turn camera on"}
                className={`inline-flex items-center gap-2 rounded-pill px-4 py-2.5 text-sm font-extrabold transition border ${
                  camera.active
                    ? "border-border bg-white text-ink-primary hover:bg-surface-alt"
                    : "border-error/30 bg-error-soft text-error hover:bg-error/10"
                }`}
              >
                {camera.active ? (
                  <>
                    <Camera className="h-4 w-4 text-primary" />
                    Camera On
                  </>
                ) : (
                  <>
                    <CameraOff className="h-4 w-4 text-error" />
                    Camera Off
                  </>
                )}
              </button>

              {/* Transcript toggle */}
              <button
                type="button"
                onClick={() => setShowTranscript((v) => !v)}
                className={`inline-flex items-center gap-2 rounded-pill border px-4 py-2.5 text-sm font-bold transition ${
                  showTranscript
                    ? "border-primary bg-primary-soft text-primary"
                    : "border-border text-ink-secondary hover:border-primary hover:text-primary"
                }`}
              >
                <MessageSquare className="h-4 w-4" />
                {showTranscript ? "Hide" : "Show"} Transcript
                {live.messages.length > 0 && (
                  <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-extrabold text-primary">
                    {live.messages.length}
                  </span>
                )}
              </button>

              {/* End session */}
              {live.listening ? (
                <button
                  type="button"
                  onClick={() => void stopSession()}
                  disabled={analyzing}
                  className="inline-flex items-center gap-2 rounded-pill bg-error px-6 py-2.5 text-sm font-extrabold text-white hover:bg-error/90 disabled:opacity-50"
                >
                  <Square className="h-4 w-4" />
                  {analyzing ? "Analyzing…" : "End Training & Score"}
                </button>
              ) : !analyzing && !live.connected ? (
                <button
                  type="button"
                  onClick={() => void startSession()}
                  className="inline-flex items-center gap-2 rounded-pill bg-primary px-6 py-3 text-sm font-extrabold text-white shadow-[0_3px_0_#4b31d1] hover:bg-primary-hover"
                >
                  <Radio className="h-4 w-4" /> Reconnect
                </button>
              ) : analyzing ? (
                <div className="flex items-center gap-2 text-sm font-bold text-ink-secondary">
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  Analyzing your session…
                </div>
              ) : null}

              {/* Reset */}
              <button
                type="button"
                onClick={resetSession}
                disabled={analyzing}
                className="rounded-pill border border-border px-5 py-2.5 text-sm font-bold text-ink-secondary hover:border-primary hover:text-primary disabled:opacity-50"
              >
                Reset
              </button>
            </div>
          </div>
        </main>
      )}

      {/* ── RESULTS PHASE ──────────────────────────────────────────── */}
      {phase === "results" && liveResult && (
        <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8 sm:px-8">
          <div className="mb-6 text-center">
            <h2 className="text-2xl font-extrabold text-ink-primary">Training Complete</h2>
            <p className="mt-2 text-sm text-ink-secondary">
              Here&apos;s your detailed communication analysis from this session.
            </p>
          </div>

          <ScorePanel result={liveResult} onRetry={retryWithFeedback} />

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={resetSession}
              className="rounded-pill border border-border px-6 py-2.5 text-sm font-bold text-ink-secondary hover:border-primary hover:text-primary"
            >
              Start New Training Session
            </button>
          </div>
        </main>
      )}
      </div>
    </div>
  );
}

export default function LiveTrainingPage() {
  return (
    <RequireOnboarding>
      <LiveTrainingContent />
    </RequireOnboarding>
  );
}
