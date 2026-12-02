"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronDown, ChevronRight, CircleHelp, Loader2, Mic, Video } from "lucide-react";

export default function InterviewDeviceCheckPage() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const animationRef = useRef<number | null>(null);
  const micLevelRef = useRef(0);
  const [role, setRole] = useState("your interview");
  const [cameraReady, setCameraReady] = useState(false);
  const [micReady, setMicReady] = useState(false);
  const [checking, setChecking] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [cameraId, setCameraId] = useState("");
  const [microphones, setMicrophones] = useState<MediaDeviceInfo[]>([]);
  const [microphoneId, setMicrophoneId] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setRole(params.get("role")?.trim() || "your interview");
  }, []);

  useEffect(() => {
    return () => {
      if (animationRef.current !== null) cancelAnimationFrame(animationRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        void audioContextRef.current.close();
      }
    };
  }, []);

  async function checkDevices(selectedCameraId = cameraId, selectedMicrophoneId = microphoneId) {
    setChecking(true);
    setError(null);
    setCameraReady(false);
    setMicReady(false);
    setMicLevel(0);
    micLevelRef.current = 0;
    if (animationRef.current !== null) cancelAnimationFrame(animationRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      await audioContextRef.current.close();
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          ...(selectedCameraId ? { deviceId: { exact: selectedCameraId } } : { facingMode: "user" }),
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: selectedMicrophoneId ? { deviceId: { exact: selectedMicrophoneId } } : true,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const hasCamera = stream.getVideoTracks().some((track) => track.readyState === "live");
      const audioTrack = stream.getAudioTracks().find((track) => track.readyState === "live");
      setCameraReady(hasCamera);
      setMicReady(Boolean(audioTrack));

      const devices = await navigator.mediaDevices.enumerateDevices();
      const availableCameras = devices.filter((device) => device.kind === "videoinput");
      const availableMicrophones = devices.filter((device) => device.kind === "audioinput");
      setCameras(availableCameras);
      setMicrophones(availableMicrophones);
      const activeCamera = stream.getVideoTracks()[0]?.getSettings().deviceId;
      const activeMicrophone = audioTrack?.getSettings().deviceId;
      if (activeCamera) setCameraId(activeCamera);
      if (activeMicrophone) setMicrophoneId(activeMicrophone);

      if (audioTrack) {
        const audioContext = new AudioContext();
        audioContextRef.current = audioContext;
        if (audioContext.state !== "running") await audioContext.resume();
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.8;
        audioContext.createMediaStreamSource(new MediaStream([audioTrack])).connect(analyser);
        const samples = new Float32Array(analyser.fftSize);
        let lastUiUpdate = 0;
        const updateMeter = () => {
          if (audioContext.state !== "running" || audioTrack.readyState !== "live") return;
          analyser.getFloatTimeDomainData(samples);
          let sum = 0;
          let peak = 0;
          for (const sample of samples) {
            sum += sample * sample;
            peak = Math.max(peak, Math.abs(sample));
          }
          const rms = Math.sqrt(sum / samples.length);
          const signal = Math.max(rms, peak * 0.55);
          const target = Math.max(0, Math.min(1, (signal - 0.004) * 16));
          const smoothed = micLevelRef.current + (target - micLevelRef.current) * (target > micLevelRef.current ? 0.45 : 0.16);
          micLevelRef.current = smoothed;
          const now = performance.now();
          if (now - lastUiUpdate >= 40) {
            setMicLevel(smoothed);
            lastUiUpdate = now;
          }
          animationRef.current = requestAnimationFrame(updateMeter);
        };
        updateMeter();
      }

      if (!hasCamera || !audioTrack) setError("A camera or microphone was not detected. Check the device connection and try again.");
    } catch (deviceError) {
      const name = deviceError instanceof DOMException ? deviceError.name : "";
      setError(name === "NotAllowedError"
        ? "Camera and microphone access was denied. Allow access in your browser settings, then try again."
        : name === "NotFoundError"
          ? "No camera or microphone was found. Connect a device and try again."
          : "Could not access your camera or microphone. Check your device settings and try again.");
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    } finally {
      setChecking(false);
    }
  }

  function continueToLobby() {
    if (!cameraReady || !micReady) return;
    router.push(`/mock-interviews/lobby?role=${encodeURIComponent(role)}`);
  }

  return (
    <main className="min-h-screen bg-[#111111] text-white">
      <header className="flex items-center justify-between border-b border-white/10 px-5 py-4 sm:px-8">
        <a href="/mock-interviews" className="text-xl font-black tracking-tight">Interv<span className="text-blue-400">AI</span></a>
        <button type="button" className="inline-flex items-center gap-2 rounded-full border border-white/40 px-4 py-2 text-sm"><CircleHelp className="h-4 w-4" /> Help</button>
      </header>

      <div className="mx-auto grid min-h-[calc(100vh-73px)] max-w-7xl md:grid-cols-[300px_1fr]">
        <aside className="border-b border-white/10 p-6 md:border-b-0 md:border-r">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">Checks</p>
          <div className="mt-6 flex items-center gap-3 rounded-full bg-white/10 px-4 py-3 text-sm font-bold text-blue-300">
            <Video className="h-4 w-4" /> Camera &amp; Microphone Access
          </div>
          <div className="mt-8 hidden space-y-5 text-sm text-slate-400 md:block">
            <p>1. Allow camera and microphone access.</p>
            <p>2. Check your camera preview and microphone input.</p>
            <p>3. Continue to the interview lobby.</p>
          </div>
        </aside>

        <section className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-10">
          <h1 className="text-3xl font-extrabold sm:text-4xl">Camera &amp; Microphone</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-300">Check your camera and microphone before starting your {role} interview.</p>

          <div className="mt-7 rounded-3xl border border-white/20 bg-[#1d1d1d] p-5 sm:p-6">
            <div className="space-y-5">
              <div className="flex items-center gap-3 text-sm font-bold">
                {cameraReady && micReady ? <CheckCircle2 className="h-5 w-5 text-emerald-400" /> : <span className="h-5 w-5 rounded-full border border-white/30" />}
                Camera &amp; Mic Permission {cameraReady && micReady ? "Granted" : "Required"}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="flex items-center gap-3 text-sm font-bold">
                  {cameraReady ? <CheckCircle2 className="h-5 w-5 text-emerald-400" /> : <span className="h-5 w-5 rounded-full border border-white/30" />}
                  Camera Check
                </span>
                <div className="flex min-w-48 items-center gap-2 rounded-full border border-white/20 bg-black/30 px-3 py-2 text-xs transition-colors focus-within:border-blue-400">
                  <Video className="h-4 w-4 shrink-0" />
                  <select
                    value={cameraId}
                    onChange={(event) => {
                      setCameraId(event.target.value);
                      void checkDevices(event.target.value, microphoneId);
                    }}
                    disabled={cameras.length === 0 || checking}
                    className="w-full cursor-pointer appearance-none bg-transparent text-white outline-none focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                    aria-label="Select camera"
                  >
                    {cameras.length === 0 && <option value="" className="bg-[#1d1d1d]">{cameraReady ? "Camera ready" : "Detect devices first"}</option>}
                    {cameras.map((camera, index) => <option key={camera.deviceId} value={camera.deviceId} className="bg-[#1d1d1d]">{camera.label || `Camera ${index + 1}`}</option>)}
                  </select>
                  <ChevronDown className="h-4 w-4 shrink-0" />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="flex items-center gap-3 text-sm font-bold">
                  {micReady ? <CheckCircle2 className="h-5 w-5 text-emerald-400" /> : <span className="h-5 w-5 rounded-full border border-white/30" />}
                  Mic Check
                </span>
                <div className="flex min-w-48 items-center gap-2 rounded-full border border-white/20 bg-black/30 px-3 py-2 text-xs transition-colors focus-within:border-blue-400">
                  <Mic className="h-4 w-4 shrink-0" />
                  <select
                    value={microphoneId}
                    onChange={(event) => {
                      setMicrophoneId(event.target.value);
                      void checkDevices(cameraId, event.target.value);
                    }}
                    disabled={microphones.length === 0 || checking}
                    className="w-full cursor-pointer appearance-none bg-transparent text-white outline-none focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                    aria-label="Select microphone"
                  >
                    {microphones.length === 0 && <option value="" className="bg-[#1d1d1d]">{micReady ? "Microphone ready" : "Detect devices first"}</option>}
                    {microphones.map((microphone, index) => <option key={microphone.deviceId} value={microphone.deviceId} className="bg-[#1d1d1d]">{microphone.label || `Microphone ${index + 1}`}</option>)}
                  </select>
                  <ChevronDown className="h-4 w-4 shrink-0" />
                </div>
              </div>

              <div className="grid gap-4 rounded-2xl bg-[#111111] p-4 lg:grid-cols-[1.3fr_1fr]">
                <div className="relative flex min-h-52 items-center justify-center overflow-hidden rounded-xl bg-black">
                  <video ref={videoRef} autoPlay muted playsInline className="absolute inset-0 h-full w-full object-cover" />
                  {!cameraReady && <p className="relative z-10 text-sm text-slate-300">Camera preview will appear here</p>}
                </div>
                <div className="flex flex-col justify-center">
                  <p className="text-center text-sm text-slate-300">Speak to test your microphone</p>
                  <div className="mt-5 flex h-10 items-center justify-center gap-1" aria-label="Microphone input level">
                    {Array.from({ length: 18 }, (_, index) => {
                      const distanceFromCenter = Math.abs(index - 8.5) / 8.5;
                      const barLevel = Math.max(0, micLevel * 1.4 - distanceFromCenter * 0.55);
                      return (
                        <span
                          key={index}
                          className={`w-1.5 rounded-full transition-[height,opacity,background-color] duration-75 ${barLevel > 0.08 ? "bg-blue-400" : "bg-slate-600"}`}
                          style={{
                            height: `${4 + barLevel * 34}px`,
                            opacity: micReady ? 0.45 + barLevel * 0.55 : 0.25,
                          }}
                        />
                      );
                    })}
                  </div>
                  <p className="mt-3 text-center text-xs text-slate-400">{micReady ? "Microphone input is detected live" : "Microphone input appears after device detection"}</p>
                </div>
              </div>
              {error && <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
              <div className="flex justify-end pt-1">
                {!cameraReady || !micReady ? (
                  <button type="button" onClick={() => void checkDevices()} disabled={checking} className="inline-flex items-center justify-center gap-2 rounded-full bg-blue-600 px-6 py-3 text-sm font-extrabold outline-none transition-colors hover:bg-blue-500 focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#1d1d1d] disabled:opacity-50">
                    {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Video className="h-4 w-4" />} {checking ? "Checking devices…" : "Check camera & microphone"}
                  </button>
                ) : (
                  <button type="button" onClick={continueToLobby} className="inline-flex items-center justify-center gap-2 rounded-full bg-blue-600 px-6 py-3 text-sm font-extrabold outline-none transition-colors hover:bg-blue-500 focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#1d1d1d]">
                    Continue <ChevronRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
