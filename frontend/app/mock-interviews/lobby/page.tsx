"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Mic, Video } from "lucide-react";

export default function InterviewLobbyPage() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [role, setRole] = useState("Interview");
  const [cameraReady, setCameraReady] = useState(false);
  const [micReady, setMicReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setRole(params.get("role")?.trim() || "Interview");

    let active = true;
    void navigator.mediaDevices.getUserMedia({ video: true, audio: true }).then((stream) => {
      if (!active) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      setCameraReady(stream.getVideoTracks().some((track) => track.readyState === "live"));
      setMicReady(stream.getAudioTracks().some((track) => track.readyState === "live"));
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        void videoRef.current.play().catch(() => {
          if (active) setError("Camera is connected but the preview could not start. Check browser playback settings.");
        });
      }
    }).catch((deviceError: unknown) => {
      if (!active) return;
      const name = deviceError instanceof DOMException ? deviceError.name : "";
      setError(name === "NotAllowedError"
        ? "Camera or microphone permission was denied. Return to the device check and allow access."
        : "Could not reconnect your camera and microphone. Return to the device check and try again.");
    });

    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  function joinInterview() {
    if (!cameraReady || !micReady) return;
    setJoining(true);
    router.push(`/mock-interviews/live?role=${encodeURIComponent(role)}`);
  }

  return (
    <main className="flex min-h-screen flex-col bg-[#101010] text-white">
      <header className="flex items-center justify-between border-b border-white/10 px-5 py-4 sm:px-8">
        <a href="/mock-interviews" className="text-xl font-black tracking-tight">Interv<span className="text-blue-400">AI</span></a>
        <h1 className="hidden text-sm font-bold text-slate-200 sm:block">{role}</h1>
        <span className="flex items-center gap-1" aria-label="Connection status">
          {[1, 2, 3, 4].map((bar) => <span key={bar} className="w-1 rounded-full bg-emerald-400" style={{ height: `${8 + bar * 3}px` }} />)}
        </span>
      </header>

      <section className="mx-auto grid w-full max-w-7xl flex-1 items-center gap-8 px-5 py-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="relative rounded-[26px] border-[10px] border-[#24242b] bg-[#080808] p-1 shadow-[0_30px_90px_rgba(29,78,216,0.2)]">
          <video ref={videoRef} autoPlay muted playsInline className="aspect-video w-full rounded-[18px] bg-black object-cover" />
          {!cameraReady && !error && (
            <div className="absolute inset-0 flex items-center justify-center rounded-[18px] bg-black/80 text-sm text-slate-300">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Connecting your camera…
            </div>
          )}
          {cameraReady && <span className="absolute bottom-5 left-5 rounded-full border border-blue-400 bg-blue-700 px-3 py-2 text-xs font-bold">You</span>}
        </div>

        <aside className="flex flex-col items-start justify-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-300">Interview lobby</p>
          <h2 className="mt-3 text-3xl font-black leading-tight">{role}</h2>
          <p className="mt-4 flex items-center gap-3 text-sm text-slate-300">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-500 font-extrabold">I</span>
            Your AI interviewer is ready
          </p>
          <div className="mt-7 flex flex-wrap gap-2 text-xs">
            <span className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${cameraReady ? "border-white/20 bg-white/10" : "border-red-400/40 bg-red-500/10 text-red-200"}`}>
              <Video className="h-4 w-4" /> Camera {cameraReady ? "ready" : "unavailable"}
            </span>
            <span className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${micReady ? "border-white/20 bg-white/10" : "border-red-400/40 bg-red-500/10 text-red-200"}`}>
              <Mic className="h-4 w-4" /> Microphone {micReady ? "ready" : "unavailable"}
            </span>
          </div>
          {error && <p role="alert" className="mt-5 text-sm text-red-300">{error}</p>}
          <button type="button" onClick={joinInterview} disabled={!cameraReady || !micReady || joining} className="mt-8 w-full rounded-full bg-blue-600 px-8 py-4 text-base font-extrabold shadow-lg shadow-blue-950/40 hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
            {joining ? "Joining…" : "Join Now"}
          </button>
          <button type="button" onClick={() => router.push(`/mock-interviews/devices?role=${encodeURIComponent(role)}`)} className="mt-4 w-full rounded-full border border-white/20 px-8 py-3 text-sm font-bold text-slate-200 hover:bg-white/5">
            Back to camera &amp; microphone check
          </button>
        </aside>
      </section>
    </main>
  );
}
