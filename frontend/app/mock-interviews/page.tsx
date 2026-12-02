"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  HelpCircle,
  History,
  Loader2,
  RotateCcw,
  Search,
  Sparkles,
  TriangleAlert,
  Volume2,
  VolumeX,
} from "lucide-react";
import Sidebar from "@/components/dashboard/Sidebar";
import CodeEditorComponent from "@/components/interview/CodeEditorComponent";
import TestCasePanel from "@/components/interview/TestCasePanel";
import VoiceRecorderControls from "@/components/interview/VoiceRecorderControls";
import { useAudioPlayer } from "@/lib/speech/useAudioPlayer";
import { useFaceEmotionScanner } from "@/lib/speech/useFaceEmotionScanner";
import { useVoiceAnswer } from "@/lib/speech/useVoiceAnswer";
import {
  CodeRunResponse,
  finishInterviewSession,
  getInterviewReport,
  InterviewReportData,
  runCandidateCode,
  startInterviewSession,
  submitTurnAnswer,
  TurnEvaluation,
} from "@/services/interviewService";



type Phase = "setup" | "active" | "turn_feedback" | "report" | "complete";

const ROLE_CATALOG = [
  { title: "AI Engineer", category: "Technology", description: "Builds and deploys machine learning models and AI-powered systems.", companies: ["Microsoft", "Google", "NVIDIA"], skills: "Python, ML, LLMs, PyTorch" },
  { title: "Android App Developer", category: "Technology", description: "Builds native Android applications and mobile experiences.", companies: ["Google", "Uber", "Swiggy"], skills: "Kotlin, Android SDK, APIs" },
  { title: "Backend Engineer", category: "Technology", description: "Designs APIs, databases, services, and distributed systems.", companies: ["Amazon", "Atlassian", "Stripe"], skills: "Node.js, Python, SQL, APIs" },
  { title: "Frontend Developer", category: "Technology", description: "Creates accessible, performant web interfaces.", companies: ["Meta", "Netflix", "Adobe"], skills: "React, CSS, TypeScript" },
  { title: "Data Analyst", category: "Data", description: "Turns business data into insights and decisions.", companies: ["Google", "Deloitte", "Accenture"], skills: "SQL, Excel, Tableau, Python" },
  { title: "Data Scientist", category: "Data", description: "Builds statistical models and production data solutions.", companies: ["Amazon", "Meta", "Airbnb"], skills: "Statistics, Python, ML" },
  { title: "Cybersecurity Analyst", category: "Technology", description: "Protects systems, networks, applications, and data.", companies: ["IBM", "Palo Alto Networks", "CrowdStrike"], skills: "Security, SIEM, Networking" },
  { title: "DevOps Engineer", category: "Technology", description: "Automates infrastructure, delivery, and cloud operations.", companies: ["AWS", "Red Hat", "Microsoft"], skills: "Docker, Kubernetes, CI/CD" },
  { title: "Product Manager", category: "Business", description: "Defines product strategy and leads cross-functional delivery.", companies: ["Google", "Microsoft", "Flipkart"], skills: "Strategy, Research, Roadmaps" },
  { title: "Business Analyst", category: "Business", description: "Improves processes using data and stakeholder requirements.", companies: ["Deloitte", "KPMG", "Accenture"], skills: "Requirements, SQL, Reporting" },
  { title: "Digital Marketing Manager", category: "Marketing", description: "Plans campaigns across search, social, content, and analytics.", companies: ["HubSpot", "Adobe", "Unilever"], skills: "SEO, Analytics, Campaigns" },
  { title: "UI/UX Designer", category: "Design", description: "Creates intuitive user journeys and polished digital experiences.", companies: ["Figma", "Airbnb", "Spotify"], skills: "Figma, Research, Prototyping" },
  { title: "Graphic Designer", category: "Design", description: "Produces visual identities and marketing creative.", companies: ["Canva", "Adobe", "Nike"], skills: "Illustrator, Branding, Layout" },
  { title: "Financial Analyst", category: "Finance", description: "Analyzes financial performance, forecasts, and investments.", companies: ["Goldman Sachs", "JPMorgan", "EY"], skills: "Excel, Forecasting, Valuation" },
  { title: "Human Resources Specialist", category: "Business", description: "Supports hiring, employee relations, and people programs.", companies: ["Infosys", "TCS", "Accenture"], skills: "Recruiting, Policies, HRIS" },
  { title: "Sales Representative", category: "Sales", description: "Generates pipeline, builds relationships, and closes deals.", companies: ["Salesforce", "HubSpot", "Oracle"], skills: "Prospecting, Negotiation, CRM" },
];

const COMPANY_DOMAINS: Record<string, string> = {
  Microsoft: "microsoft.com",
  Google: "google.com",
  NVIDIA: "nvidia.com",
  Uber: "uber.com",
  Swiggy: "swiggy.com",
  Amazon: "amazon.com",
  Atlassian: "atlassian.com",
  Stripe: "stripe.com",
  Meta: "meta.com",
  Netflix: "netflix.com",
  Adobe: "adobe.com",
  Deloitte: "deloitte.com",
  Accenture: "accenture.com",
  Airbnb: "airbnb.com",
  IBM: "ibm.com",
  "Palo Alto Networks": "paloaltonetworks.com",
  CrowdStrike: "crowdstrike.com",
  AWS: "aws.amazon.com",
  "Red Hat": "redhat.com",
  Flipkart: "flipkart.com",
  KPMG: "kpmg.com",
  HubSpot: "hubspot.com",
  Unilever: "unilever.com",
  Figma: "figma.com",
  Spotify: "spotify.com",
  Canva: "canva.com",
  Nike: "nike.com",
  "Goldman Sachs": "goldmansachs.com",
  JPMorgan: "jpmorgan.com",
  EY: "ey.com",
  Infosys: "infosys.com",
  TCS: "tcs.com",
  Salesforce: "salesforce.com",
  Oracle: "oracle.com",
};

const COMPANY_LOGO_EXTENSIONS: Record<string, string> = {
  "Palo Alto Networks": "svg",
  Spotify: "svg",
  TCS: "svg",
};

function CompanyLogo({ company, size = 24 }: { company: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const domain = COMPANY_DOMAINS[company];

  if (!domain || failed) {
    return (
      <span
        aria-hidden="true"
        className="inline-flex shrink-0 items-center justify-center rounded-md bg-white text-xs font-extrabold text-[#374151]"
        style={{ width: size, height: size }}
      >
        {company.slice(0, 1)}
      </span>
    );
  }

  return (
    <span
      className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-white"
      style={{ width: size, height: size }}
    >
      <img
        src={`/company-logos/${company.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.${COMPANY_LOGO_EXTENSIONS[company] ?? "png"}`}
        alt={`${company} logo`}
        width={size}
        height={size}
        className="h-full w-full object-contain"
        loading="lazy"
        onError={() => setFailed(true)}
      />
    </span>
  );
}

interface PastTurnRecord {
  turnNumber: number;
  question: string;
  answer: string;
  score: number;
  verdict: string;
}

export default function MockInterviewsPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("setup");

  // Setup form state
  const [role, setRole] = useState("Backend Engineer");
  const [roleSearch, setRoleSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [companyMode, setCompanyMode] = useState(false);
  const featuredCompanies = ROLE_CATALOG.find((option) => option.title === role)?.companies ?? ROLE_CATALOG[0].companies;
  const [difficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [interviewType] = useState<"technical" | "behavioral" | "mixed">("technical");
  const [durationMinutes] = useState(30);
  const [inputMode] = useState<"text" | "voice" | "coding">("voice");
  const [autoReadQuestion] = useState(true);

  // Coding workspace state
  const [code, setCode] = useState("");
  const [codeLanguage, setCodeLanguage] = useState("python");
  const [codeExecutionOutput, setCodeExecutionOutput] = useState<CodeRunResponse | null>(null);
  const [isExecutingCode, setIsExecutingCode] = useState(false);

  // Voice & Audio Hooks
  const audioPlayer = useAudioPlayer();
  const voiceAnswer = useVoiceAnswer({
    onTranscriptChange: (text) => setAnswer(text),
  });
  const faceScanner = useFaceEmotionScanner();

  const normalizeReport = (rawReport: Partial<InterviewReportData>): InterviewReportData => {
    const report = rawReport as Partial<InterviewReportData> & Record<string, unknown>;
    const rubricScores = {
      technical: Number(report.technical_score ?? report.rubricScores?.technical ?? 0),
      communication: Number(report.communication_score ?? report.rubricScores?.communication ?? 0),
      problemSolving: Number(report.problem_solving_score ?? report.rubricScores?.problemSolving ?? 0),
      relevance: Number(report.relevance_score ?? report.rubricScores?.relevance ?? 0),
      confidence: Number(report.confidence_score ?? report.rubricScores?.confidence ?? 0),
      fluency: Number(report.fluency_score ?? report.rubricScores?.fluency ?? 0),
      grammar: Number(report.grammar_score ?? report.rubricScores?.grammar ?? 0),
    };

    return {
      sessionId: String(report.sessionId ?? ""),
      role: String(report.role ?? ""),
      overallScore: Number(report.overallScore ?? report.overall_score ?? 0),
      rubricScores,
      facialPresentation: report.facialPresentation,
      facialScore: report.facialScore ?? ((report.facial_score as number | null | undefined) ?? null),
      facialGrade: report.facialGrade ?? ((report.facial_grade as string | undefined)),
      summary: String(report.summary ?? ""),
      strengths: Array.isArray(report.strengths) ? report.strengths : [],
      improvements: Array.isArray(report.improvements) ? report.improvements : [],
      missedConcepts: Array.isArray(report.missedConcepts) ? report.missedConcepts : [],
      recommendations: Array.isArray(report.recommendations) ? report.recommendations : [],
    };
  };

  const handleRunCode = async () => {
    const codeToRun = code.trim() || answer.trim();
    if (!codeToRun) return;
    setIsExecutingCode(true);
    try {
      const res = await runCandidateCode({
        code: codeToRun,
        language: codeLanguage,
        testCases: [
          { functionName: "solution", inputs: [[2, 7, 11, 15], 9], expectedOutput: [0, 1] },
        ],
      });
      setCodeExecutionOutput(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Code execution failed.");
    } finally {
      setIsExecutingCode(false);
    }
  };


  // Active session state
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [currentTurn, setCurrentTurn] = useState(1);
  const [question, setQuestion] = useState("");
  const [topic, setTopic] = useState("");
  const [lookFors, setLookFors] = useState<string[]>([]);
  const [answer, setAnswer] = useState("");


  // Turn evaluation state
  const [activeTurnEval, setActiveTurnEval] = useState<TurnEvaluation | null>(null);
  const [pastTurns, setPastTurns] = useState<PastTurnRecord[]>([]);

  // Final Report state
  const [report, setReport] = useState<InterviewReportData | null>(null);

  // Status & timing
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Timer effect for active session
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (phase === "active" || phase === "turn_feedback") {
      interval = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [phase]);

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const handleStartInterview = async (selectedRole = role) => {
    if (!selectedRole.trim()) return;
    setError(null);
    setLoading(true);
    try {
      const res = await startInterviewSession({
        role: selectedRole.trim(),
        interviewType,
        difficulty,
        durationMinutes,
      });
      setSessionId(res.sessionId);
      setCurrentTurn(res.currentTurn);
      setQuestion(res.question);
      setTopic(res.topic || "Core Technical");
      setLookFors(res.lookFors || []);
      setAnswer("");
      voiceAnswer.resetTranscript();
      setActiveTurnEval(null);
      setPastTurns([]);
      setReport(null);
      setElapsedSeconds(0);
      faceScanner.reset();
      faceScanner.start().catch(() => undefined);
      setPhase("active");

      if (autoReadQuestion) {
        audioPlayer.speak(res.question);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start interview session.");
    } finally {
      setLoading(false);
    }
  };

  const handleStartInterviewRef = useRef(handleStartInterview);
  handleStartInterviewRef.current = handleStartInterview;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reportId = params.get("report");
    if (reportId) {
      window.history.replaceState(null, "", "/mock-interviews");
      let active = true;
      void getInterviewReport(reportId).then((result) => {
        if (!active) return;
        setRole(result.role);
        setReport(normalizeReport(result));
        setPhase("report");
      }).catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load the interview report.");
      });
      return () => {
        active = false;
      };
    }

    if (params.get("start") !== "1") return;
    const requestedRole = params.get("role");
    if (!requestedRole?.trim()) return;

    window.history.replaceState(null, "", "/mock-interviews");
    setRole(requestedRole);
    void handleStartInterviewRef.current(requestedRole);
  }, []);

  const handleSubmitTurnAnswer = async () => {
    const finalAnswer = inputMode === "coding" ? (code.trim() || answer.trim()) : answer.trim();
    if (!sessionId || !finalAnswer) return;
    voiceAnswer.stopListening();
    audioPlayer.stop();
    setError(null);
    setLoading(true);
    try {
      const res = await submitTurnAnswer(sessionId, {
        turnNumber: currentTurn,
        answer: finalAnswer,
      });

      setActiveTurnEval(res.evaluation);

      // Save past turn record
      const record: PastTurnRecord = {
        turnNumber: currentTurn,
        question,
        answer: finalAnswer,
        score: res.evaluation.score,
        verdict: res.evaluation.verdict,
      };
      setPastTurns((prev) => [...prev, record]);

      if (res.isFinished || !res.nextQuestion) {
        const repRes = await finishInterviewSession(sessionId, {
          faceAnalysis: faceScanner.summary ?? undefined,
        });
        setReport(normalizeReport(repRes.report));
        faceScanner.stop();
        setPhase("report");
      } else {
        // Store next question data ready for next turn transition
        const nextQ = res.nextQuestion;
        setPhase("turn_feedback");
        // Update state after user acknowledges feedback
        setTimeout(() => {
          setCurrentTurn(nextQ.turnNumber);
          setQuestion(nextQ.question);
          setTopic(nextQ.topic || "Technical");
          setLookFors(nextQ.lookFors || []);
          setAnswer("");
          setCodeExecutionOutput(null);
          voiceAnswer.resetTranscript();
        }, 10);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Evaluation failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleNextTurnClick = () => {
    setActiveTurnEval(null);
    setPhase("active");
    if (autoReadQuestion && question) {
      audioPlayer.speak(question);
    }
  };

  const handleFinishEarly = async () => {
    if (!sessionId) return;
    setLoading(true);
    try {
      const repRes = await finishInterviewSession(sessionId, {
        faceAnalysis: faceScanner.summary ?? undefined,
      });
      setReport(normalizeReport(repRes.report));
      faceScanner.stop();
      setPhase("report");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to generate interview report.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background md:flex-row">
      <Sidebar />
      <main className="min-w-0 flex-1 bg-[#fbfbfe]">
        {/* Header */}
        <header className="border-b border-border bg-white px-5 py-6 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
            <div className="inline-flex items-center gap-3 rounded-2xl border border-[#e5e9f7] bg-gradient-to-r from-white via-[#f8f9ff] to-[#f0f3ff] px-4 py-3 shadow-[0_8px_24px_rgba(47,90,231,0.08)]">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#6655ee] to-[#2f5ae7] text-white shadow-md shadow-blue-200">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <h1 className="bg-gradient-to-r from-[#24244a] via-[#3f43a8] to-[#2f5ae7] bg-clip-text text-2xl font-black tracking-tight text-transparent sm:text-3xl">
                  AI Mock Interview
                </h1>
                <p className="mt-0.5 text-xs font-medium text-[#71809c] sm:text-sm">
                  Practice smarter. Interview with confidence.
                </p>
              </div>
            </div>
            </div>
            {(phase === "active" || phase === "turn_feedback") && (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 rounded-pill bg-surface-alt px-4 py-2 text-xs font-bold text-ink-primary border border-border">
                  <Clock className="h-4 w-4 text-primary" /> Timer: {formatTimer(elapsedSeconds)}
                </div>
                <button
                  onClick={() => void handleFinishEarly()}
                  disabled={loading}
                  className="rounded-pill border border-error/30 bg-error-soft px-4 py-2 text-xs font-extrabold text-error hover:bg-error/10"
                >
                  End & Generate Report
                </button>
              </div>
            )}
          </div>
        </header>

        <div className="mx-auto max-w-4xl px-5 py-7 sm:px-8">
          {error && (
            <p role="alert" className="mb-6 flex items-start gap-2 rounded-card bg-error-soft p-4 text-sm font-semibold text-error">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </p>
          )}

          {/* SETUP PHASE */}
          {phase === "setup" && (
            <section className="overflow-hidden rounded-[28px] border border-[#e7ebf6] bg-white shadow-[0_18px_45px_rgba(17,17,17,0.04)]">
              <div className="bg-gradient-to-r from-[#edf4ff] via-[#f3f6ff] to-[#e7f0ff] px-5 py-8 sm:px-8 sm:py-10 lg:px-10">
                <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
                  <div className="max-w-2xl">
                    <span className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#16165f] to-[#181078] px-4 py-2 text-xs font-extrabold tracking-wide text-white shadow-[0_5px_14px_rgba(35,32,144,0.24)]">
                      <Sparkles className="h-4 w-4 text-[#d9d4ff]" />
                      AI-Powered
                    </span>

                    <h2 className="mt-4 text-[clamp(2.5rem,6vw,5rem)] font-black leading-[0.98] tracking-[-0.055em] text-ink-primary">
                      <span className="block pb-1 text-[#292a32]">Role-Based</span>
                      <span className="block pb-1 text-[#0879e8] sm:whitespace-nowrap">Mock Interview</span>
                    </h2>

                    <p className="mt-5 max-w-xl text-base leading-7 text-[#5e6e8f] sm:text-lg">
                      Master your concepts with full-length AI-powered mock interviews for 360° preparation!
                    </p>
                  </div>

                  <div className="flex items-center justify-center lg:justify-end">
                    <div className="relative h-[205px] w-full max-w-[360px]" role="img" aria-label={`Interview practice for ${featuredCompanies.join(", ")}`}>
                      <div className="absolute inset-x-8 bottom-4 h-24 rounded-full bg-[#6688de]/20 blur-2xl" />
                      <svg aria-hidden="true" viewBox="0 0 360 205" className="absolute inset-0 h-full w-full">
                        <defs>
                          <linearGradient id="laptop-screen" x1="0" x2="1" y1="0" y2="1">
                            <stop offset="0" stopColor="#f8fbff" />
                            <stop offset="1" stopColor="#bbd4f4" />
                          </linearGradient>
                          <linearGradient id="laptop-base" x1="0" x2="0.9" y1="0" y2="1">
                            <stop offset="0" stopColor="#f8fafc" />
                            <stop offset="0.5" stopColor="#9da9b8" />
                            <stop offset="1" stopColor="#e9eef4" />
                          </linearGradient>
                        </defs>
                        <path d="M92 37 Q93 32 99 32 H266 Q272 32 271 38 L261 139 H80 Z" fill="#222831" />
                        <path d="M99 39 H264 L254 130 H88 Z" fill="url(#laptop-screen)" />
                        <path d="M80 137 H261 L293 158 Q296 162 288 164 H62 Q56 162 62 158 Z" fill="url(#laptop-base)" stroke="#8895a4" strokeWidth="1.5" />
                        <path d="M127 139 H223 L232 153 H117 Z" fill="#aeb8c5" opacity=".8" />
                        <path d="M60 164 Q173 173 289 164" fill="none" stroke="#718094" strokeWidth="2" opacity=".65" />
                      </svg>
                      <div className="absolute left-[3%] top-[35%] flex w-[94%] justify-center gap-2 sm:gap-3">
                        {featuredCompanies.slice(0, 4).map((company, index) => (
                          <span
                            key={company}
                            className={`flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-xl border border-white/80 bg-white p-3 shadow-[0_10px_22px_rgba(45,55,90,0.2)] sm:h-[66px] sm:w-[66px] ${
                              index % 2 === 0 ? "-rotate-3" : "rotate-3"
                            }`}
                          >
                            <CompanyLogo company={company} size={38} />
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-t border-[#edf1f8] bg-white px-5 py-5 sm:px-8">
                <div className="flex items-center justify-end">
                  <button type="button" onClick={() => setCompanyMode((value) => !value)} className="inline-flex items-center gap-2 text-sm font-semibold text-[#2f5ae7] transition-colors hover:text-primary">
                    {companyMode ? "Role-based interview" : "Company-based interview"} <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-6 flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
                  <div className="xl:max-w-[55%]">
                    <h3 className="text-3xl font-black tracking-[-0.05em] text-ink-primary sm:text-4xl">
                      Click on <span className="text-[#2f5ae7]">Start</span> to begin
                    </h3>
                    <p className="mt-3 text-base text-[#667085]">
                      Find a role that fits your goals and start practicing
                    </p>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-3 rounded-full border border-[#dfe7fb] bg-[#f3f5ff] px-3 py-2 shadow-sm">
                      <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-white">
                        <img src="/favicon-32x32.png" alt="IntervAi" width={36} height={36} className="h-full w-full object-contain" />
                      </div>
                      <div className="text-sm font-bold text-[#1f2937]">AI Credits Available</div>
                      <div className="flex h-6 w-6 items-center justify-center rounded-full border border-[#dfe7fb] bg-white text-xs font-bold text-[#2f5ae7]">
                        i
                      </div>
                    </div>

                    <div className="flex items-center gap-2 rounded-full border border-[#dfe7fb] bg-white px-3 py-2 shadow-sm">
                      <span className="text-sm font-medium text-[#4b5563]">3</span>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <label className="flex w-full items-center gap-3 rounded-full border border-[#dfe7fb] bg-[#f9fafe] px-4 py-4 shadow-inner lg:max-w-[54%]">
                    <Search className="h-5 w-5 text-[#667085]" />
                    <input
                      value={roleSearch}
                      onChange={(e) => setRoleSearch(e.target.value)}
                      placeholder="Search for roles..."
                      className="w-full bg-transparent text-base text-ink-primary outline-none placeholder:text-[#9aa7bd]"
                    />
                  </label>

                  <div className="flex flex-wrap items-center gap-3">
                    <select value={category} onChange={(event) => setCategory(event.target.value)} className="rounded-full border border-[#dfe7fb] bg-white px-4 py-2.5 text-sm font-semibold text-[#374151] shadow-sm outline-none">
                      {["All", "Technology", "Data", "Business", "Marketing", "Design", "Finance", "Sales"].map((item) => <option key={item}>{item}</option>)}
                    </select>
                    <button type="button" onClick={() => setRoleSearch("")} className="inline-flex items-center gap-2 rounded-full border border-[#dfe7fb] bg-white px-4 py-2.5 text-sm font-semibold text-[#374151] shadow-sm">
                      Clear <RotateCcw className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-8 grid gap-5 xl:grid-cols-2">
                  {ROLE_CATALOG.filter((option) =>
                    (category === "All" || option.category === category) &&
                    (option.title.toLowerCase().includes(roleSearch.toLowerCase()) ||
                      option.description.toLowerCase().includes(roleSearch.toLowerCase()) ||
                      option.skills.toLowerCase().includes(roleSearch.toLowerCase()))
                  ).map((option) => (
                    <div key={option.title} className="rounded-[26px] border border-[#e6ebf5] bg-[#f6f8ff] p-5 shadow-[0_12px_28px_rgba(148,163,184,0.12)]">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h4 className="text-[2rem] font-black tracking-[-0.05em] text-ink-primary">{option.title}</h4>
                          <p className="mt-3 max-w-xl text-base text-[#5f6d88]">{option.description}</p>
                        </div>
                      </div>

                      <div className="mt-6 rounded-[18px] border border-[#e7ebf7] bg-white p-4">
                        <div className="flex flex-wrap gap-3">
                          {(companyMode ? option.companies : option.companies.slice(0, 3)).map((company) => (
                            <span key={company} className="inline-flex items-center gap-2 rounded-full border border-[#e6ebf5] bg-[#f8fafc] px-3 py-2 text-sm font-bold text-[#374151]">
                              <CompanyLogo company={company} />
                              {company}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="mt-6 flex items-center justify-between gap-3">
                        <span className="text-sm font-medium text-[#374151]">{option.skills}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setRole(option.title);
                            router.push(`/mock-interviews/devices?role=${encodeURIComponent(option.title)}`);
                          }}
                          disabled={loading}
                          className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-extrabold text-white shadow-[0_4px_0_#4c3dde] transition-transform hover:-translate-y-0.5 disabled:opacity-50"
                        >
                          Start <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* ACTIVE TURN PHASE */}
          {phase === "active" && (
            <section className="space-y-6">
              {/* Turn indicator */}
              <div className="flex items-center justify-between rounded-card border border-border bg-white px-5 py-3 shadow-card">
                <span className="text-xs font-extrabold text-ink-secondary uppercase tracking-wider">
                  Turn #{currentTurn} of 5
                </span>
                <div className="flex gap-2">
                  <span className="rounded-pill bg-primary-soft px-3 py-1 text-xs font-extrabold text-primary">
                    {topic}
                  </span>
                  <span className="rounded-pill bg-surface-alt px-3 py-1 text-xs font-extrabold text-ink-secondary capitalize">
                    {difficulty}
                  </span>
                </div>
              </div>

              {/* Face tracking preview */}
              <div className="rounded-card border border-border bg-white p-4 shadow-card">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-ink-secondary">
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-primary" />
                    Local camera signals
                  </div>
                  <span className="rounded-pill bg-surface-alt px-2.5 py-1 text-[10px] font-bold text-ink-secondary">
                    {faceScanner.active ? "Live" : faceScanner.summary ? "Ready" : "Waiting"}
                  </span>
                </div>
                <div className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
                  <div className="overflow-hidden rounded-card border border-border bg-black/90">
                    <video
                      ref={faceScanner.videoRef}
                      autoPlay
                      muted
                      playsInline
                      className="h-56 w-full object-cover bg-slate-950"
                    />
                  </div>
                  <div className="space-y-3 rounded-card border border-border bg-surface-alt p-4 text-xs text-ink-secondary">
                    <div>
                      <div className="font-bold text-ink-primary">Face visible</div>
                      <div className="mt-1 text-lg font-extrabold text-ink-primary">
                        {faceScanner.summary ? `${Math.round(faceScanner.summary.facePresenceRatio * 100)}%` : "--"}
                      </div>
                    </div>
                    <div>
                      <div className="font-bold text-ink-primary">Head facing camera proxy</div>
                      <div className="mt-1 text-lg font-extrabold text-ink-primary">
                        {faceScanner.summary?.headFacingCameraRatio == null
                          ? "Unknown"
                          : `${Math.round(faceScanner.summary.headFacingCameraRatio * 100)}%`}
                      </div>
                    </div>
                    <div>
                      <div className="font-bold text-ink-primary">Expression movement</div>
                      <div className="mt-1 text-lg font-extrabold text-ink-primary">
                        {faceScanner.summary?.expressionMovementMean == null
                          ? "Unknown"
                          : `${Math.round(faceScanner.summary.expressionMovementMean * 100)}%`}
                      </div>
                    </div>
                    <div>
                      <div className="font-bold text-ink-primary">Frame quality</div>
                      <div className="mt-1 text-lg font-extrabold text-ink-primary">
                        {faceScanner.summary ? `${Math.round(faceScanner.summary.frameQuality * 100)}%` : "--"}
                      </div>
                    </div>
                    <p>
                      {faceScanner.summary?.status === "insufficient_data"
                        ? "Collecting enough clear frames."
                        : faceScanner.warmupProgress < 1
                          ? `Warming up: ${Math.round(faceScanner.warmupProgress * 100)}%`
                          : "Movement signals are approximate and do not identify emotions."}
                    </p>
                    {faceScanner.error && (
                      <p className="text-error font-semibold">{faceScanner.error}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Question Card */}
              <div className="rounded-card border border-border bg-white p-6 shadow-card sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <h2 className="text-xl font-extrabold leading-8 text-ink-primary">{question}</h2>
                  <button
                    type="button"
                    onClick={() => {
                      if (audioPlayer.isPlaying) {
                        audioPlayer.stop();
                      } else {
                        audioPlayer.speak(question);
                      }
                    }}
                    className={`shrink-0 inline-flex items-center gap-1.5 rounded-pill px-3.5 py-1.5 text-xs font-extrabold transition-all border ${
                      audioPlayer.isPlaying
                        ? "bg-primary text-white border-primary animate-pulse"
                        : "bg-surface-alt text-primary border-primary/30 hover:bg-primary-soft"
                    }`}
                  >
                    {audioPlayer.isPlaying ? (
                      <>
                        <VolumeX className="h-4 w-4" /> Stop Audio
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-4 w-4" /> Listen
                      </>
                    )}
                  </button>
                </div>

                {lookFors.length > 0 && (
                  <details className="mt-4 text-sm text-ink-secondary">
                    <summary className="cursor-pointer font-bold text-primary hover:underline">
                      What a strong answer should cover
                    </summary>
                    <ul className="mt-2.5 space-y-1 rounded-card bg-surface-alt p-3.5 text-xs text-ink-secondary">
                      {lookFors.map((l, idx) => (
                        <li key={idx} className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-success shrink-0" /> {l}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}

                {/* Response Workspace — Coding Mode vs Voice/Text Mode */}
                {inputMode === "coding" ? (
                  <div className="mt-6 space-y-4">
                    <CodeEditorComponent
                      code={code}
                      language={codeLanguage}
                      onCodeChange={setCode}
                      onLanguageChange={setCodeLanguage}
                      onRunCode={() => void handleRunCode()}
                      isRunning={isExecutingCode}
                    />

                    <TestCasePanel
                      output={codeExecutionOutput}
                      isRunning={isExecutingCode}
                    />
                  </div>
                ) : (
                  <div className="mt-6 space-y-3">
                    <VoiceRecorderControls
                      isListening={voiceAnswer.isListening}
                      volumeLevel={voiceAnswer.volumeLevel}
                      interimTranscript={voiceAnswer.interimTranscript}
                      error={voiceAnswer.error}
                      onStart={() => void voiceAnswer.startListening()}
                      onStop={voiceAnswer.stopListening}
                      onClear={() => {
                        voiceAnswer.resetTranscript();
                        setAnswer("");
                      }}
                    />

                    <div className="mt-2">
                      <label className="block text-xs font-extrabold text-ink-secondary mb-2">
                        Spoken Transcript / Written Response
                      </label>
                      <textarea
                        value={answer}
                        onChange={(e) => setAnswer(e.target.value)}
                        placeholder="Type your structured answer clearly as you would explain it to an interviewer..."
                        className="min-h-48 w-full rounded-input border border-border bg-surface-alt px-4 py-3.5 text-sm leading-6 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                      />
                    </div>
                  </div>
                )}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-ink-secondary">
                    {answer.trim().length} characters
                  </p>
                  <button
                    onClick={() => void handleSubmitTurnAnswer()}
                    disabled={!answer.trim() || loading}
                    className="inline-flex items-center gap-2 rounded-pill bg-primary px-7 py-3 text-sm font-extrabold text-white shadow-[0_3px_0_#4b31d1] disabled:opacity-40"
                  >
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    {loading ? "Evaluating Answer…" : "Submit Answer"}
                  </button>
                </div>
              </div>

              {/* Past Turns Accordion */}
              {pastTurns.length > 0 && (
                <div className="rounded-card border border-border bg-white p-5 shadow-card">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-secondary flex items-center gap-2 mb-3">
                    <History className="h-4 w-4 text-primary" /> Session History ({pastTurns.length} turns)
                  </h3>
                  <div className="space-y-2.5">
                    {pastTurns.map((pt) => (
                      <div key={pt.turnNumber} className="rounded-card border border-border bg-surface-alt p-3.5 text-xs">
                        <div className="flex justify-between font-bold text-ink-primary">
                          <span>Turn #{pt.turnNumber}: {pt.question.slice(0, 70)}...</span>
                          <span className="text-primary font-extrabold">{pt.score}/100</span>
                        </div>
                        <p className="mt-1 text-ink-secondary italic">{pt.verdict}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* TURN FEEDBACK PHASE */}
          {phase === "turn_feedback" && activeTurnEval && (
            <section className="space-y-6">
              <div className="rounded-card bg-ink-primary p-7 text-center text-white shadow-card">
                <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-white/60">
                  Turn #{currentTurn - 1} Evaluation Score
                </p>
                <p className="mt-2 text-6xl font-extrabold">{activeTurnEval.score}<span className="text-2xl text-white/60">/100</span></p>
                <p className="mt-3 text-sm text-white/80 max-w-xl mx-auto">{activeTurnEval.verdict}</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-card border border-border bg-white p-5 shadow-card">
                  <h3 className="flex items-center gap-2 font-extrabold text-success">
                    <CheckCircle2 className="h-4 w-4" /> Strengths
                  </h3>
                  <ul className="mt-3 space-y-1.5 text-xs text-ink-secondary">
                    {activeTurnEval.strengths.map((s, i) => (
                      <li key={i}>• {s}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-card border border-border bg-white p-5 shadow-card">
                  <h3 className="flex items-center gap-2 font-extrabold text-warning">
                    <TriangleAlert className="h-4 w-4" /> Key Improvements
                  </h3>
                  <ul className="mt-3 space-y-1.5 text-xs text-ink-secondary">
                    {activeTurnEval.improvements.map((imp, i) => (
                      <li key={i}>• {imp}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {activeTurnEval.missedConcepts.length > 0 && (
                <div className="rounded-card border border-warning/40 bg-warning-soft p-4">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-warning">
                    Missed Concepts
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {activeTurnEval.missedConcepts.map((c, i) => (
                      <span key={i} className="rounded-pill bg-white px-3 py-1 text-xs font-bold text-ink-secondary shadow-sm">
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {activeTurnEval.followUpQuestion && (
                <div className="rounded-card border border-primary/30 bg-white p-5 shadow-card">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-primary flex items-center gap-1.5">
                    <HelpCircle className="h-4 w-4" /> Recommended Follow-up Consideration
                  </h3>
                  <p className="mt-2 text-sm font-bold text-ink-primary">{activeTurnEval.followUpQuestion}</p>
                </div>
              )}

              <button
                onClick={handleNextTurnClick}
                className="w-full inline-flex items-center justify-center gap-2 rounded-pill bg-primary px-8 py-3.5 text-sm font-extrabold text-white shadow-[0_3px_0_#4b31d1]"
              >
                Proceed to Turn #{currentTurn} <ChevronRight className="h-4 w-4" />
              </button>
            </section>
          )}

          {/* FINAL REPORT PHASE */}
          {phase === "report" && report && (
            <section className="space-y-6">
              {/* Grand score hero card */}
              <div className="rounded-card bg-gradient-to-r from-ink-primary via-ink-primary to-primary p-8 text-center text-white shadow-card">
                <div className="inline-flex items-center gap-2 rounded-pill bg-white/10 px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white">
                  <Award className="h-4 w-4" /> Interview Performance Report
                </div>
                <h2 className="mt-4 text-2xl font-extrabold">{role} Session</h2>
                <div className="mt-4 inline-flex items-baseline gap-1">
                  <span className="text-7xl font-extrabold">{report.overallScore}</span>
                  <span className="text-2xl text-white/60">/ 100</span>
                </div>
                <p className="mt-4 text-xs max-w-2xl mx-auto leading-relaxed text-white/85">
                  {report.summary}
                </p>
              </div>

              {/* Rubric scores grid */}
              <div className="rounded-card border border-border bg-white p-6 shadow-card">
                <h3 className="text-sm font-extrabold text-ink-primary flex items-center gap-2 mb-4">
                  <BarChart3 className="h-4 w-4 text-primary" /> Weighted Rubric Category Breakdown
                </h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                  <div className="rounded-card bg-surface-alt p-3.5 border border-border">
                    <span className="text-ink-secondary font-bold">Technical Depth (30%)</span>
                    <p className="mt-1 text-xl font-extrabold text-ink-primary">{report.rubricScores.technical}/100</p>
                  </div>
                  <div className="rounded-card bg-surface-alt p-3.5 border border-border">
                    <span className="text-ink-secondary font-bold">Communication (20%)</span>
                    <p className="mt-1 text-xl font-extrabold text-ink-primary">{report.rubricScores.communication}/100</p>
                  </div>
                  <div className="rounded-card bg-surface-alt p-3.5 border border-border">
                    <span className="text-ink-secondary font-bold">Problem Solving (15%)</span>
                    <p className="mt-1 text-xl font-extrabold text-ink-primary">{report.rubricScores.problemSolving}/100</p>
                  </div>
                  <div className="rounded-card bg-surface-alt p-3.5 border border-border">
                    <span className="text-ink-secondary font-bold">Relevance (15%)</span>
                    <p className="mt-1 text-xl font-extrabold text-ink-primary">{report.rubricScores.relevance}/100</p>
                  </div>
                  <div className="rounded-card bg-surface-alt p-3.5 border border-border">
                    <span className="text-ink-secondary font-bold">Confidence (10%)</span>
                    <p className="mt-1 text-xl font-extrabold text-ink-primary">{report.rubricScores.confidence}/100</p>
                  </div>
                  <div className="rounded-card bg-surface-alt p-3.5 border border-border">
                    <span className="text-ink-secondary font-bold">Fluency (5%)</span>
                    <p className="mt-1 text-xl font-extrabold text-ink-primary">{report.rubricScores.fluency}/100</p>
                  </div>
                  <div className="rounded-card bg-surface-alt p-3.5 border border-border">
                    <span className="text-ink-secondary font-bold">Grammar (5%)</span>
                    <p className="mt-1 text-xl font-extrabold text-ink-primary">{report.rubricScores.grammar}/100</p>
                  </div>
                </div>
              </div>

              {/* Strengths & Improvements */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-card border border-border bg-white p-6 shadow-card">
                  <h3 className="font-extrabold text-success flex items-center gap-2 text-sm">
                    <CheckCircle2 className="h-4 w-4" /> Core Strengths Observed
                  </h3>
                  <ul className="mt-3 space-y-2 text-xs text-ink-secondary">
                    {report.strengths.map((s, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-success font-bold">•</span> {s}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-card border border-border bg-white p-6 shadow-card">
                  <h3 className="font-extrabold text-warning flex items-center gap-2 text-sm">
                    <TriangleAlert className="h-4 w-4" /> Primary Areas for Improvement
                  </h3>
                  <ul className="mt-3 space-y-2 text-xs text-ink-secondary">
                    {report.improvements.map((imp, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-warning font-bold">•</span> {imp}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Action Plan */}
              {report.recommendations.length > 0 && (
                <div className="rounded-card border border-primary/30 bg-white p-6 shadow-card">
                  <h3 className="text-sm font-extrabold text-ink-primary flex items-center gap-2 mb-3">
                    <Sparkles className="h-4 w-4 text-primary" /> Recommended Targeted Practice Plan
                  </h3>
                  <ul className="space-y-2 text-xs text-ink-secondary">
                    {report.recommendations.map((rec, i) => (
                      <li key={i} className="flex items-start gap-2.5 rounded-card bg-surface-alt p-3 border border-border">
                        <span className="font-extrabold text-primary shrink-0">{i + 1}.</span> {rec}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-4">
                <button
                  onClick={() => setPhase("complete")}
                  className="inline-flex items-center gap-2 rounded-pill bg-primary px-8 py-3.5 text-sm font-extrabold text-white shadow-[0_3px_0_#4b31d1]"
                >
                  Continue <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </section>
          )}

          {phase === "complete" && (
            <section className="flex min-h-[620px] items-center justify-center overflow-hidden rounded-[28px] border border-[#1d2850] bg-[radial-gradient(circle_at_top,#263458_0%,#11182f_60%,#0b1020_100%)] text-center text-white shadow-[0_24px_70px_rgba(15,23,42,0.25)]">
              <div className="max-w-xl px-6">
                <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border-4 border-emerald-300/60 bg-emerald-400/20 text-emerald-300">
                  <CheckCircle2 className="h-14 w-14" />
                </div>
                <h2 className="mt-8 text-4xl font-black">Thank you for taking the interview!</h2>
                <p className="mx-auto mt-4 max-w-lg text-slate-300">Your interview responses have been recorded successfully. Your {role} report is ready.</p>
                <div className="mt-8 flex flex-wrap justify-center gap-4">
                  <button type="button" onClick={() => setPhase("report")} className="rounded-full bg-emerald-500 px-7 py-3 font-extrabold text-white">View report</button>
                  <button type="button" onClick={() => { setPhase("setup"); setSessionId(null); setReport(null); }} className="rounded-full border border-white/20 bg-white/10 px-7 py-3 font-extrabold">Start another interview</button>
                </div>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
