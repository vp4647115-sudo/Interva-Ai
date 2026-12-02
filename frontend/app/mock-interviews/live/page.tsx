"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Captions, Code2, Loader2, Mic, MicOff, Phone, Video, VideoOff, X } from "lucide-react";
import { useAudioPlayer } from "@/lib/speech/useAudioPlayer";
import { useFaceEmotionScanner } from "@/lib/speech/useFaceEmotionScanner";
import { useVoiceAnswer } from "@/lib/speech/useVoiceAnswer";
import {
  finishInterviewSession,
  startInterviewSession,
  submitTurnAnswer,
} from "@/services/interviewService";

function isCodingQuestion(prompt: string) {
  return /\b(write|implement|code|program|create|build|debug|solve|optimi[sz]e|design)\b.{0,100}\b(code|function|algorithm|program|class|script|query|sql|solution|method|component|api)\b|\b(coding challenge|live coding|technical coding|write some code)\b/i.test(prompt);
}

export default function LiveMockInterviewPage() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [role, setRole] = useState("Interview");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [currentTurn, setCurrentTurn] = useState(1);
  const [question, setQuestion] = useState("");
  const [codeEditorOpen, setCodeEditorOpen] = useState(false);
  const [codeLanguage, setCodeLanguage] = useState("python");
  const [codeDraft, setCodeDraft] = useState("");
  const [captionsOn, setCaptionsOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [externalStream, setExternalStream] = useState<MediaStream | null>(null);
  const audioPlayer = useAudioPlayer();
  const faceScanner = useFaceEmotionScanner({
    externalStream,
    enabled: Boolean(externalStream),
  });
  const voiceAnswer = useVoiceAnswer();

  useEffect(() => {
    if (question && isCodingQuestion(question)) {
      setCodeDraft("");
      setCodeEditorOpen(true);
    }
  }, [question]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setExternalStream(null);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedRole = params.get("role")?.trim() || "Interview";
    setRole(requestedRole);
    let active = true;

    async function startCall() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        setExternalStream(stream);
        setCameraOn(true);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const session = await startInterviewSession({
          role: requestedRole,
          interviewType: "technical",
          difficulty: "medium",
          durationMinutes: 30,
        });
        if (!active) return;
        setSessionId(session.sessionId);
        setCurrentTurn(session.currentTurn);
        setQuestion(session.question);
        setLoading(false);
        audioPlayer.speak(session.question);
      } catch (cause) {
        if (!active) return;
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setExternalStream(null);
        setError(cause instanceof Error ? cause.message : "Could not start the interview.");
        setLoading(false);
      }
    }

    void startCall();
    return () => {
      active = false;
      audioPlayer.stop();
      voiceAnswer.stopListening();
      faceScanner.stop();
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setElapsedSeconds((time) => time + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const formatTimer = (seconds: number) =>
    `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;

  async function submitAnswer(answerOverride?: string) {
    const answer = (answerOverride ?? voiceAnswer.transcript).trim();
    if (!sessionId || !answer || submitting) return;
    setSubmitting(true);
    setError(null);
    voiceAnswer.stopListening();
    audioPlayer.stop();
    try {
      const result = await submitTurnAnswer(sessionId, {
        turnNumber: currentTurn,
        answer,
      });
      setCodeEditorOpen(false);
      voiceAnswer.resetTranscript();
      if (result.isFinished || !result.nextQuestion) {
        await finishInterview(true);
        return;
      }
      setCurrentTurn(result.nextQuestion.turnNumber);
      setQuestion(result.nextQuestion.question);
      audioPlayer.speak(result.nextQuestion.question);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not submit your answer.");
    } finally {
      setSubmitting(false);
    }
  }

  async function finishInterview(continueCurrentSubmission = false) {
    if (submitting && !continueCurrentSubmission) return;
    setSubmitting(true);
    setError(null);
    voiceAnswer.stopListening();
    audioPlayer.stop();
    faceScanner.stop();
    let reportId: string | null = null;
    let finishNotice: string | null = null;
    try {
      if (sessionId) {
        const result = await finishInterviewSession(sessionId, {
          faceAnalysis: faceScanner.summary ?? undefined,
        });
        reportId = result.report.sessionId || sessionId;
      } else {
        finishNotice = error || "The interview session could not be started, so a performance report is unavailable.";
      }
    } catch (cause) {
      finishNotice = cause instanceof Error ? cause.message : "Could not generate the interview report.";
    } finally {
      stopCamera();
      setSubmitting(false);
    }

    const feedbackParams = new URLSearchParams({ role, duration: String(elapsedSeconds) });
    if (reportId) feedbackParams.set("report", reportId);
    if (finishNotice) feedbackParams.set("notice", finishNotice);
    router.push(`/mock-interviews/feedback?${feedbackParams.toString()}`);
  }

  function toggleCamera() {
    if (cameraOn) {
      streamRef.current?.getVideoTracks().forEach((track) => track.stop());
      setCameraOn(false);
      faceScanner.stop();
    } else {
      void navigator.mediaDevices.getUserMedia({ video: true }).then((videoStream) => {
        const [track] = videoStream.getVideoTracks();
        const current = streamRef.current;
        if (!current || !track) {
          videoStream.getTracks().forEach((mediaTrack) => mediaTrack.stop());
          return;
        }
        current.addTrack(track);
        if (videoRef.current) {
          videoRef.current.srcObject = current;
          void videoRef.current.play();
        }
        setCameraOn(true);
        void faceScanner.start();
      }).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Could not turn on the camera."));
    }
  }

  async function toggleMicrophone() {
    if (voiceAnswer.isListening) {
      voiceAnswer.stopListening();
      return;
    }
    await voiceAnswer.startListening();
  }

  const listening = voiceAnswer.isListening;

  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden bg-[#101010] text-white">
      <div aria-hidden className="interview-ambient pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(29,78,216,0.42),transparent_42%),radial-gradient(ellipse_at_bottom_right,rgba(147,51,234,0.38),transparent_43%)]" />
      <header className="relative z-10 flex h-14 shrink-0 items-center justify-between border-b border-white/[0.06] px-4 sm:px-7">
        <div className="flex items-center gap-6">
          <a href="/mock-interviews" className="text-xl font-black tracking-tight">Interv<span className="text-blue-400">AI</span></a>
          <span className="hidden text-sm font-bold text-white/85 sm:inline">{role}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-end gap-1" aria-label="Connection quality">
            {[10, 15, 20, 25].map((height) => <span key={height} className="w-1 rounded-full bg-emerald-400" style={{ height }} />)}
          </span>
          <span className="rounded-full bg-[#2b211f] px-3 py-2 font-mono text-xs font-bold">{formatTimer(elapsedSeconds)}</span>
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/20 bg-amber-400/10 px-3 py-2 text-xs font-black tracking-wider text-amber-200"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300" />LIVE</span>
        </div>
      </header>

      <section className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 pb-8 pt-3 sm:px-8">
        <div className="interview-stage relative flex min-h-[420px] flex-1 flex-col justify-center overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-br from-[#1c1c2b] via-[#201f2d] to-[#20202a] shadow-[0_30px_90px_rgba(29,78,216,0.2)] sm:min-h-[470px]">
          <div className={`mx-auto flex h-32 w-32 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-700 text-5xl font-medium shadow-[0_0_70px_rgba(124,58,237,0.35)] transition-transform duration-500 ${audioPlayer.isPlaying ? "scale-105 animate-pulse" : ""}`}>
            I
          </div>
          <p className="mt-5 text-center text-lg font-bold">{role} Interviewer</p>
          <div className="absolute bottom-4 left-4 flex items-center gap-2">
            <span className="rounded-full border border-violet-300/20 bg-violet-500/20 px-3 py-1.5 text-xs font-extrabold text-violet-100">Interviewer</span>
            <span className="rounded-full border border-white/15 bg-black/35 px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide text-white/80">
              {loading ? "CONNECTING…" : audioPlayer.isPlaying ? "SPEAKING…" : listening ? "LISTENING…" : submitting ? "THINKING…" : "READY"}
            </span>
          </div>
          <div className="absolute bottom-4 right-4 h-[96px] w-[170px] overflow-hidden rounded-xl border border-white/15 bg-black sm:h-[145px] sm:w-[260px]">
            {cameraOn ? (
              <video ref={videoRef} autoPlay muted playsInline className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-slate-400"><VideoOff className="h-7 w-7" /></div>
            )}
            <span className="absolute bottom-2 left-2 rounded-full bg-blue-700 px-2.5 py-1 text-[10px] font-bold">You</span>
            <span className="absolute bottom-2 right-2 rounded-full border border-white/20 bg-black/50 p-1.5"><Mic className={`h-3.5 w-3.5 ${listening ? "text-emerald-400" : "text-white"}`} /></span>
          </div>
          {captionsOn && question && (
            <div key={question} className="question-caption absolute left-1/2 top-5 w-[min(90%,650px)] -translate-x-1/2 rounded-xl border border-white/10 bg-black/55 px-5 py-3 text-center text-sm font-medium leading-relaxed text-white/90 shadow-lg backdrop-blur-sm sm:text-base">
              {question}
            </div>
          )}
        </div>

        {(voiceAnswer.transcript || voiceAnswer.interimTranscript || error || voiceAnswer.error) && (
          <div className="mx-auto mt-4 w-full max-w-3xl rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-sm text-white/85" aria-live="polite">
            {error || voiceAnswer.error || `${voiceAnswer.transcript} ${voiceAnswer.interimTranscript}`.trim()}
          </div>
        )}

        <div className="mt-5 flex min-h-16 items-center justify-center gap-3">
          <button type="button" onClick={() => setCaptionsOn((value) => !value)} aria-label={captionsOn ? "Hide captions" : "Show captions"} aria-pressed={captionsOn} className={`flex h-12 w-12 items-center justify-center rounded-full transition-colors ${captionsOn ? "bg-white/15 hover:bg-white/25" : "bg-white/10 hover:bg-white/20"}`}>
            <Captions className="h-5 w-5" />
          </button>
          <button type="button" onClick={toggleCamera} aria-label={cameraOn ? "Turn camera off" : "Turn camera on"} className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 transition-colors hover:bg-white/25">
            {cameraOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
          </button>
          <button type="button" onClick={() => void toggleMicrophone()} disabled={loading || submitting} aria-label={listening ? "Stop microphone" : "Start microphone"} className={`flex h-12 w-12 items-center justify-center rounded-full transition-colors disabled:opacity-50 ${listening ? "bg-emerald-600 hover:bg-emerald-500" : "bg-white/15 hover:bg-white/25"}`}>
            {listening ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
          </button>
          {question && isCodingQuestion(question) && (
            <button type="button" onClick={() => setCodeEditorOpen(true)} className="flex h-12 items-center gap-2 rounded-full border border-violet-300/20 bg-violet-500/15 px-4 text-sm font-bold text-violet-100 transition-all hover:bg-violet-500/25">
              <Code2 className="h-4 w-4" /> Code
            </button>
          )}
          {voiceAnswer.transcript.trim() && !listening && (
            <button type="button" onClick={() => void submitAnswer()} disabled={submitting} className="flex h-12 items-center gap-2 rounded-full bg-blue-600 px-5 text-sm font-extrabold transition-colors hover:bg-blue-500 disabled:opacity-50">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Send answer
            </button>
          )}
          <button type="button" onClick={() => void finishInterview()} disabled={submitting} aria-label="End interview" title="End interview" className="flex h-12 w-20 items-center justify-center rounded-full bg-red-600 transition-colors hover:bg-red-500 disabled:cursor-wait disabled:opacity-50">
            {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Phone className="h-5 w-5 rotate-[135deg]" />}
          </button>
        </div>
        <p className="mt-2 text-center text-xs text-white/60">Turn {currentTurn} of 5 · Use the microphone to answer, then select Send answer.</p>
      </section>

      {codeEditorOpen && (
        <div className="code-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setCodeEditorOpen(false);
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="code-editor-title" className="code-modal w-full max-w-3xl overflow-hidden rounded-2xl border border-white/10 bg-[#171720] shadow-[0_30px_100px_rgba(0,0,0,0.65)]">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300"><Code2 className="h-5 w-5" /></span>
                <div>
                  <h2 id="code-editor-title" className="font-bold">Your coding workspace</h2>
                  <p className="mt-0.5 text-xs text-white/50">Write your solution, then submit it as your answer.</p>
                </div>
              </div>
              <button type="button" onClick={() => setCodeEditorOpen(false)} aria-label="Close code editor" className="rounded-lg p-2 text-white/60 transition-colors hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button>
            </div>
            <div className="p-4 sm:p-6">
              <div className="mb-4 rounded-xl border border-violet-300/10 bg-violet-400/[0.06] px-4 py-3">
                <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-violet-200/70">Interviewer asks</p>
                <p className="text-sm leading-6 text-white/80">{question}</p>
              </div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <label htmlFor="code-language" className="text-xs font-semibold uppercase tracking-wider text-white/50">Language</label>
                <select id="code-language" value={codeLanguage} onChange={(event) => setCodeLanguage(event.target.value)} className="rounded-lg border border-white/10 bg-[#242430] px-3 py-2 text-sm text-white outline-none transition-colors focus:border-violet-400">
                  {["python", "javascript", "typescript", "java", "c++", "c#", "go", "sql"].map((language) => <option key={language} value={language}>{language}</option>)}
                </select>
              </div>
              <textarea
                autoFocus
                value={codeDraft}
                onChange={(event) => setCodeDraft(event.target.value)}
                placeholder={`# Write your ${codeLanguage} solution here...`}
                aria-label="Write your code solution"
                className="min-h-[280px] w-full resize-y rounded-xl border border-white/10 bg-[#0e0e14] p-4 font-mono text-sm leading-6 text-emerald-100 outline-none transition-colors placeholder:text-white/25 focus:border-violet-400/70"
                spellCheck={false}
              />
              <div className="mt-4 flex justify-end gap-3">
                <button type="button" onClick={() => setCodeEditorOpen(false)} className="rounded-full px-4 py-2.5 text-sm font-semibold text-white/65 transition-colors hover:bg-white/10 hover:text-white">Cancel</button>
                <button
                  type="button"
                  onClick={() => void submitAnswer(`\`\`\`${codeLanguage}\n${codeDraft.trim()}\n\`\`\``)}
                  disabled={!codeDraft.trim() || submitting}
                  className="inline-flex items-center gap-2 rounded-full bg-violet-600 px-5 py-2.5 text-sm font-bold text-white transition-all hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Submit solution
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
