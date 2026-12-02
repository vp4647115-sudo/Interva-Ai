"use client";

export const dynamic = "force-dynamic";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiClient, DashboardStats, UserOut } from "@/services/api";
import { ErrorState, Skeleton } from "@/components/ui/States";
import Sidebar from "@/components/dashboard/Sidebar";
import RequireOnboarding from "@/components/auth/RequireOnboarding";
import { firebaseAuth, prepareFirebaseAuth } from "@/lib/firebase/auth";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  ArrowRight,
  Bookmark,
  BriefcaseBusiness,
  FileBadge,
  FileText,
  FolderKanban,
  Headphones,
  MessageCircle,
  Mic2,
  Search,
  Sparkles,
  Target,
  UsersRound,
} from "lucide-react";

const SERVICE_GROUPS = [
  {
    title: "Find opportunities",
    description: "Discover roles and keep track of the ones you like.",
    services: [
      { href: "/jobs", label: "Job Search", desc: "Find openings that match your goals.", icon: Search, color: "bg-blue-50 text-blue-700" },
      { href: "/internships", label: "Internships", desc: "Find student roles matched to your skills.", icon: BriefcaseBusiness, color: "bg-violet-50 text-violet-700" },
      { href: "/saved-jobs", label: "Saved Jobs", desc: "Return to opportunities you bookmarked.", icon: Bookmark, color: "bg-amber-50 text-amber-700" },
      { href: "/application-kits", label: "Application Kits", desc: "Keep application materials together.", icon: FolderKanban, color: "bg-violet-50 text-violet-700" },
    ],
  },
  {
    title: "Build your profile",
    description: "Create polished materials that present your experience.",
    services: [
      { href: "/resume", label: "AI Resume Builder", desc: "Build and refine a role-ready resume.", icon: FileText, color: "bg-cyan-50 text-cyan-700" },
      { href: "/cover-letters", label: "Cover Letters", desc: "Create a tailored letter for each role.", icon: FileBadge, color: "bg-rose-50 text-rose-700" },
      { href: "/profile", label: "Career Profile", desc: "Update the details behind your applications.", icon: UsersRound, color: "bg-emerald-50 text-emerald-700" },
    ],
  },
  {
    title: "Prepare with AI",
    description: "Practice answering questions and improve your communication.",
    services: [
      { href: "/mock-interviews", label: "Mock Interviews", desc: "Practice role-based and company-style interviews.", icon: BriefcaseBusiness, color: "bg-indigo-50 text-indigo-700" },
      { href: "/skill-practice", label: "Skill-Based Practice", desc: "Take focused quizzes for programming and technical skills.", icon: Target, color: "bg-blue-50 text-blue-700" },
      { href: "/interview-buddy", label: "Interview Buddy", desc: "Get an AI helper for interview questions.", icon: MessageCircle, color: "bg-fuchsia-50 text-fuchsia-700" },
      { href: "/communication", label: "Communication Coach", desc: "Improve clarity, fluency, and delivery.", icon: Mic2, color: "bg-teal-50 text-teal-700" },
      { href: "/communication/live-training", label: "Live Training", desc: "Practice speaking with a live AI coach.", icon: Headphones, color: "bg-sky-50 text-sky-700" },
      { href: "/question-bank", label: "Question Bank", desc: "Explore interview questions by topic.", icon: Target, color: "bg-orange-50 text-orange-700" },
      { href: "/answer-library", label: "Answer Library", desc: "Save and organize your interview answers.", icon: Sparkles, color: "bg-purple-50 text-purple-700" },
    ],
  },
];

export default function DashboardPage() {
  return (
    <RequireOnboarding allowIncomplete>
      <DashboardContent />
    </RequireOnboarding>
  );
}

function DashboardContent() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [profile, setProfile] = useState<UserOut | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    void prepareFirebaseAuth().then(() => {
      unsubscribe = onAuthStateChanged(firebaseAuth, (user) => {
        setAuthUser(user);
        setAuthReady(true);
      });
    }).catch(() => setAuthReady(true));
    return () => unsubscribe?.();
  }, []);

  const load = useCallback(async () => {
    if (!authUser) return;
    try {
      const [s, me] = await Promise.all([apiClient.getDashboard(), apiClient.me()]);
      setStats(s);
      setProfile(me);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load dashboard.");
    }
  }, [authUser]);

  useEffect(() => {
    if (authReady && authUser) void load();
  }, [authReady, authUser, load]);

  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  if (!stats && (!authReady || authUser)) {
    return (
      <div className="flex min-h-screen flex-col bg-background md:flex-row">
        <Sidebar />
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <Skeleton className="h-10 w-72" />
          <Skeleton className="mt-6 h-40 w-full" />
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background md:flex-row">
      <Sidebar />
      <main className="min-w-0 flex-1 overflow-hidden bg-white">
        <header className="border-b border-[#e7ebf3] bg-gradient-to-r from-[#f7f5ff] via-[#f2f7ff] to-[#edf8ff] px-4 py-7 sm:px-6 lg:px-10 lg:py-9">
          <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-[#dfe5ff] bg-white/80 px-3 py-1.5 text-xs font-extrabold text-[#5149b8]">
                <Sparkles className="h-3.5 w-3.5" /> YOUR CAREER WORKSPACE
              </span>
              <h1 className="mt-4 text-3xl font-black tracking-tight text-[#242638] sm:text-4xl">
                Unlock your <span className="text-[#0879e8]">career.</span>
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#657086] sm:text-base">
                Welcome back, {profile?.full_name?.split(" ")[0] || "there"}. Explore your tools for finding jobs, building your profile, and preparing for interviews.
              </p>
            </div>
            <Link href="/profile" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#0879e8] px-5 py-3 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(8,121,232,0.2)] transition-all hover:-translate-y-0.5 hover:bg-[#066ad0]">
              Complete your profile <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </header>
        <section className="min-h-[calc(100vh-106px)] bg-[#fbfcff] px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-9">
          <div className="mx-auto max-w-7xl">
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.6fr)]">
              <div className="rounded-[22px] border border-[#e6eaf2] bg-white p-5 shadow-[0_8px_28px_rgba(33,50,80,0.04)] sm:p-6">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e7e6ff] to-[#dceeff] text-xl font-black text-[#5149b8]">
                    {(profile?.full_name ?? profile?.email ?? "U").slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-lg font-extrabold text-[#252a3b]">{profile?.full_name ?? "Your profile"}</h2>
                    <p className="truncate text-sm text-[#737e91]">{profile?.email}</p>
                    {!profile?.email_verified && (
                      <span className="mt-1 inline-block rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">Email not verified</span>
                    )}
                  </div>
                  <Link href="/profile" className="rounded-full border border-[#dfe5ef] px-4 py-2 text-xs font-bold text-[#5b6577] transition-colors hover:border-[#8da9ed] hover:text-[#4358be]">Edit profile</Link>
                </div>
                <div className="mt-6 grid gap-3 sm:grid-cols-4">
                  <div className="rounded-2xl bg-[#f7f8ff] p-4 sm:col-span-1">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-[#778198]">Profile completion</p>
                    <p className="mt-1 text-2xl font-black text-[#5149b8]">{stats?.completion_percent ?? 0}%</p>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e1e4f0]">
                      <div className="h-full rounded-full bg-gradient-to-r from-[#6655ee] to-[#2688ed] transition-all" style={{ width: `${stats?.completion_percent ?? 0}%` }} />
                    </div>
                  </div>
                  {[
                    ["Education", stats?.education_count ?? 0],
                    ["Experience", stats?.experience_count ?? 0],
                    ["Skills", stats?.skill_count ?? 0],
                  ].map(([label, value]) => (
                    <div key={label as string} className="rounded-2xl border border-[#edf0f5] bg-white p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-[#778198]">{label}</p>
                      <p className="mt-1 text-2xl font-black text-[#252a3b]">{value}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-[22px] border border-[#dcecff] bg-gradient-to-br from-[#edf5ff] via-[#f6f7ff] to-[#f2edff] p-5 sm:p-6">
                <div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#2673cc] shadow-sm"><Sparkles className="h-5 w-5" /></span>
                  <h2 className="mt-4 text-lg font-extrabold text-[#27324b]">Your next step starts here</h2>
                  <p className="mt-1.5 text-sm leading-5 text-[#68758c]">Pick a goal and jump into a tool built to help you move forward.</p>
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Link href="/jobs" className="rounded-full bg-[#0879e8] px-4 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-[#066ad0]">Find a job</Link>
                  <Link href="/mock-interviews" className="rounded-full border border-white/80 bg-white/75 px-4 py-2.5 text-xs font-extrabold text-[#42516b] transition-colors hover:bg-white">Practice interviews</Link>
                </div>
              </div>
            </div>

            {SERVICE_GROUPS.map((group) => (
              <section key={group.title} className="mt-9">
                <div className="mb-4 border-l-[3px] border-[#2688ed] pl-3">
                  <h2 className="text-lg font-extrabold text-[#273044]">{group.title}</h2>
                  <p className="mt-0.5 text-sm text-[#768196]">{group.description}</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {group.services.map((service) => {
                    const Icon = service.icon;
                    return (
                      <Link key={service.href} href={service.href} className="group flex min-h-[116px] items-start gap-4 rounded-[18px] border border-[#e6eaf1] bg-white p-4 shadow-[0_5px_18px_rgba(36,54,80,0.035)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#bfd5f5] hover:shadow-[0_12px_28px_rgba(36,80,140,0.09)]">
                        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${service.color}`}><Icon className="h-5 w-5" /></span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-sm font-extrabold text-[#2a3142]">{service.label}</span>
                            <ArrowRight className="h-4 w-4 shrink-0 text-[#9aa5b7] transition-transform group-hover:translate-x-0.5 group-hover:text-[#2877d0]" />
                          </span>
                          <span className="mt-1 block text-xs leading-5 text-[#737e91]">{service.desc}</span>
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
