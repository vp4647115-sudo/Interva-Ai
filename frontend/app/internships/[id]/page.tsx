"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  ExternalLink,
  MapPin,
  Share2,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import Sidebar from "@/components/dashboard/Sidebar";
import InternshipCard from "@/components/internships/InternshipCard";
import InternshipHeader from "@/components/internships/InternshipHeader";
import { apiClient, type EducationEntry, type Internship, type ProfileOut, type ResumeEntry } from "@/services/api";
import { generateCoverLetter } from "@/services/aiTools";

type ApplicationProfile = {
  name: string;
  email: string;
  college: string;
  branch: string;
  year: string;
  phone: string;
};

function stipend(listing: Internship): string {
  if (!listing.is_paid || listing.stipend_max === null) return "Unpaid";
  const minimum = Number(listing.stipend_min ?? 0).toLocaleString("en-IN");
  const maximum = Number(listing.stipend_max).toLocaleString("en-IN");
  return `₹${minimum}–₹${maximum} / month`;
}

function daysLeft(deadline: string | null): number | null {
  if (!deadline) return null;
  return Math.max(0, Math.ceil((new Date(deadline).getTime() - Date.now()) / 86_400_000));
}

export default function InternshipDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;
  const [internship, setInternship] = useState<Internship | null>(null);
  const [similar, setSimilar] = useState<Internship[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [applyOpen, setApplyOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [applicationProfile, setApplicationProfile] = useState<ApplicationProfile | null>(null);
  const [resumes, setResumes] = useState<ResumeEntry[]>([]);
  const [resumeId, setResumeId] = useState("");
  const [coverNote, setCoverNote] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const listing = await apiClient.getInternship(id);
      setInternship(listing);
      const params = new URLSearchParams({ domain: listing.domain, page_size: "4", sort: "best_match" });
      const related = await apiClient.listInternships(params);
      setSimilar(related.items.filter((item) => item.id !== listing.id).slice(0, 3));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load this internship.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  const openApplication = async () => {
    setApplyOpen(true);
    setApplyError(null);
    if (applicationProfile) return;
    setProfileLoading(true);
    try {
      const [profile, education, resumeList]: [ProfileOut, EducationEntry[], ResumeEntry[]] = await Promise.all([
        apiClient.getProfile(),
        apiClient.listEducation(),
        apiClient.listResumes(),
      ]);
      const currentEducation = education[0];
      setApplicationProfile({
        name: profile.full_name ?? "",
        email: profile.email ?? "",
        college: currentEducation?.school ?? "",
        branch: currentEducation?.field_of_study ?? currentEducation?.degree ?? "",
        year: currentEducation?.end_date ? new Date(currentEducation.end_date).getFullYear().toString() : "",
        phone: profile.phone ?? "",
      });
      setResumes(resumeList);
      const parsedResume = resumeList.find((resume) => resume.status === "parsed") ?? resumeList[0];
      setResumeId(parsedResume?.id ?? "");
    } catch (reason) {
      setApplyError(reason instanceof Error ? reason.message : "Could not load your profile and resumes.");
    } finally {
      setProfileLoading(false);
    }
  };

  const updateApplicationProfile = (key: keyof ApplicationProfile, value: string) => {
    setApplicationProfile((current) => current ? { ...current, [key]: value } : current);
  };

  const uploadResume = async (file: File | undefined) => {
    if (!file) return;
    setUploadingResume(true);
    setApplyError(null);
    try {
      await apiClient.uploadResumeFile(file);
      const updatedResumes = await apiClient.listResumes();
      setResumes(updatedResumes);
      const uploaded = updatedResumes.find((resume) => resume.filename === file.name);
      if (uploaded) setResumeId(uploaded.id);
    } catch (reason) {
      setApplyError(reason instanceof Error ? reason.message : "Unable to upload the resume.");
    } finally {
      setUploadingResume(false);
    }
  };

  const draftCoverNote = async () => {
    if (!internship || !applicationProfile) return;
    setDrafting(true);
    setApplyError(null);
    try {
      const result = await generateCoverLetter({
        jobTitle: internship.title,
        company: internship.company.name,
        jobDescription: internship.description,
        candidateName: applicationProfile.name,
        skills: internship.matched_skills,
        tone: "enthusiastic",
      });
      setCoverNote(result.body);
    } catch (reason) {
      setApplyError(reason instanceof Error ? reason.message : "Unable to draft a cover note.");
    } finally {
      setDrafting(false);
    }
  };

  const submitApplication = async () => {
    if (!internship || !applicationProfile) return;
    setApplyError(null);
    if (!applicationProfile.name.trim() || !applicationProfile.email.trim() || !applicationProfile.college.trim() || !applicationProfile.phone.trim()) {
      setApplyError("Add your name, email, college, and contact number before applying. You can update these in your profile.");
      return;
    }
    if (!resumeId) {
      setApplyError("Choose an existing resume or upload a PDF before submitting.");
      return;
    }
    const requiredQuestion = internship.screening_questions.find((question) => question.required && !(answers[question.id ?? question.prompt] ?? "").trim());
    if (requiredQuestion) {
      setApplyError(`Please answer: ${requiredQuestion.prompt}`);
      return;
    }
    const profileAnswers = {
      ...answers,
      "profile.name": applicationProfile.name.trim(),
      "profile.email": applicationProfile.email.trim(),
      "profile.college": applicationProfile.college.trim(),
      "profile.branch": applicationProfile.branch.trim(),
      "profile.year": applicationProfile.year.trim(),
      "profile.phone": applicationProfile.phone.trim(),
    };
    setApplying(true);
    try {
      await apiClient.applyToInternship(internship.id, {
        resume_id: resumeId || null,
        cover_note: coverNote.trim() || null,
        answers: profileAnswers,
      });
      setSubmitted(true);
    } catch (reason) {
      setApplyError(reason instanceof Error ? reason.message : "Unable to submit your application.");
    } finally {
      setApplying(false);
    }
  };

  const toggleSave = async () => {
    if (!internship) return;
    setSavedMessage(null);
    try {
      if (internship.is_saved) await apiClient.unsaveInternship(internship.id);
      else await apiClient.saveInternship(internship.id);
      setInternship((current) => current ? { ...current, is_saved: !current.is_saved } : current);
      setSavedMessage(internship.is_saved ? "Removed from saved internships." : "Internship saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update saved internships.");
    }
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setSavedMessage("Internship link copied.");
    } catch {
      setSavedMessage("Could not copy the link. Copy it from your browser address bar.");
    }
  };

  const suggestions = useMemo(() => {
    if (!internship) return [];
    if (internship.missing_skills.length === 0) return ["Add a project that demonstrates the listed skills.", "Tailor your resume summary to this internship."];
    return [
      `Add a small project using ${internship.missing_skills[0]}.`,
      internship.missing_skills[1] ? `Practice explaining your experience with ${internship.missing_skills[1]}.` : "Add measurable outcomes to your resume.",
      "Highlight relevant coursework and learning projects in your application.",
    ];
  }, [internship]);

  if (loading) {
    return <div className="flex min-h-screen flex-col bg-background md:flex-row"><Sidebar /><main className="min-w-0 flex-1 bg-surface-alt"><InternshipHeader /><div aria-busy="true" className="mx-auto max-w-5xl animate-pulse px-4 py-8 sm:px-6"><div className="h-7 w-48 rounded bg-white" /><div className="mt-5 h-48 rounded-2xl bg-white" /><div className="mt-4 h-64 rounded-2xl bg-white" /></div></main></div>;
  }
  if (error || !internship) {
    return <div className="flex min-h-screen flex-col bg-background md:flex-row"><Sidebar /><main className="min-w-0 flex-1"><InternshipHeader /><div className="mx-auto max-w-5xl px-4 py-8 sm:px-6"><p role="alert" className="rounded-xl border border-error/20 bg-error-soft p-4 text-sm text-error">{error ?? "Internship not found."}<button type="button" onClick={() => void load()} className="ml-3 font-bold underline">Try again</button></p><Link href="/internships" className="mt-4 inline-flex text-sm font-bold text-primary">Back to internships</Link></div></main></div>;
  }

  const left = daysLeft(internship.deadline);
  const initials = internship.company.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  return (
    <div className="flex min-h-screen flex-col bg-background md:flex-row">
      <Sidebar />
      <main className="min-w-0 flex-1 bg-surface-alt pb-24 lg:pb-8">
        <InternshipHeader />
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <Link href="/internships" className="inline-flex items-center gap-2 text-xs font-bold text-ink-secondary hover:text-primary"><ArrowLeft className="h-4 w-4" /> All internships</Link>
          <div className="mt-4 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0">
              <section className="rounded-[22px] border border-border bg-white p-5 shadow-card sm:p-7">
                <div className="flex items-start gap-4">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-border bg-surface-alt text-lg font-extrabold text-primary">{initials}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">{internship.title}</h1>{internship.company.verified && <CheckCircle2 className="h-4 w-4 text-success" aria-label="Verified company" />}</div>
                    <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-ink-secondary"><Building2 className="h-4 w-4" /> {internship.company.name}</p>
                  </div>
                  <span className="hidden rounded-pill bg-success-soft px-3 py-1.5 text-xs font-extrabold text-success sm:inline-flex">{internship.match_score}% match</span>
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  <span className="rounded-pill bg-primary-soft px-3 py-1.5 text-xs font-bold capitalize text-primary">{internship.work_mode}</span>
                  <span className="rounded-pill bg-surface-alt px-3 py-1.5 text-xs font-bold text-ink-secondary">{internship.duration_months} months</span>
                  <span className="rounded-pill bg-success-soft px-3 py-1.5 text-xs font-bold text-success">{stipend(internship)}</span>
                  <span className="rounded-pill bg-surface-alt px-3 py-1.5 text-xs font-bold text-ink-secondary">{internship.openings} opening{internship.openings === 1 ? "" : "s"}</span>
                  {left !== null && <span className={`rounded-pill px-3 py-1.5 text-xs font-bold ${left <= 3 ? "bg-warning-soft text-warning" : "bg-surface-alt text-ink-secondary"}`}>{left === 0 ? "Deadline today" : `Apply within ${left} days`}</span>}
                </div>
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-ink-secondary"><span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{internship.location}</span><span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" />{internship.internship_type.replace("_", " ")}</span>{internship.deadline && <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />Deadline {new Date(internship.deadline).toLocaleDateString()}</span>}</div>
                <nav aria-label="Internship sections" className="mt-6 flex gap-5 overflow-x-auto border-t border-border pt-4 text-xs font-bold text-ink-secondary">
                  {[["about", "About the role"], ["responsibilities", "Responsibilities"], ["requirements", "Requirements"], ["company", "Company"]].map(([href, label]) => <a key={href} href={`#${href}`} className="shrink-0 hover:text-primary">{label}</a>)}
                </nav>
              </section>

              <section id="about" className="mt-4 rounded-[22px] border border-border bg-white p-5 shadow-card sm:p-6">
                <h2 className="text-lg font-extrabold text-ink-primary">About the role</h2><p className="mt-3 whitespace-pre-line text-sm leading-7 text-ink-secondary">{internship.description}</p>
              </section>
              <section id="responsibilities" className="mt-4 rounded-[22px] border border-border bg-white p-5 shadow-card sm:p-6">
                <h2 className="text-lg font-extrabold text-ink-primary">What you’ll do</h2><ul className="mt-3 space-y-2.5">{internship.responsibilities.map((item) => <li key={item} className="flex gap-2.5 text-sm leading-6 text-ink-secondary"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />{item}</li>)}</ul>
              </section>
              <section id="requirements" className="mt-4 rounded-[22px] border border-border bg-white p-5 shadow-card sm:p-6">
                <h2 className="text-lg font-extrabold text-ink-primary">Requirements &amp; skills</h2><ul className="mt-3 space-y-2">{internship.requirements.map((item) => <li key={item} className="flex gap-2.5 text-sm leading-6 text-ink-secondary"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-success" />{item}</li>)}</ul>
                <div className="mt-4 flex flex-wrap gap-2">{internship.skills.map((skill) => <span key={skill} className={`rounded-pill px-3 py-1.5 text-xs font-bold ${internship.matched_skills.includes(skill) ? "bg-success-soft text-success" : "bg-warning-soft text-warning"}`}>{skill}</span>)}</div>
              </section>
              <section className="mt-4 rounded-[22px] border border-border bg-white p-5 shadow-card sm:p-6">
                <h2 className="text-lg font-extrabold text-ink-primary">Perks &amp; certificates</h2><ul className="mt-3 grid gap-2 sm:grid-cols-2">{internship.perks.map((perk) => <li key={perk} className="flex items-center gap-2 text-sm text-ink-secondary"><CheckCircle2 className="h-4 w-4 text-success" />{perk}</li>)}</ul>
              </section>
              <section className="mt-4 rounded-[22px] border border-border bg-white p-5 shadow-card sm:p-6">
                <h2 className="text-lg font-extrabold text-ink-primary">Selection process</h2>
                <ol className="mt-4 space-y-3">{(internship.selection_process.length ? internship.selection_process : ["Application review", "Conversation with the team", "Final decision"]).map((step, index) => <li key={`${step}-${index}`} className="flex items-center gap-3 text-sm text-ink-secondary"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-extrabold text-primary">{index + 1}</span>{step}</li>)}</ol>
              </section>
              <section id="company" className="mt-4 rounded-[22px] border border-border bg-white p-5 shadow-card sm:p-6">
                <h2 className="text-lg font-extrabold text-ink-primary">About {internship.company.name}</h2><p className="mt-3 text-sm leading-6 text-ink-secondary">{internship.company.about || "Learn more about the team and its work during the application process."}</p>{internship.company.website && <a href={internship.company.website} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline">Company website <ExternalLink className="h-3 w-3" /></a>}
              </section>
            </div>

            <aside className="space-y-4 lg:sticky lg:top-20">
              <section className="rounded-[22px] border border-primary/15 bg-white p-5 shadow-card">
                <div className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-primary" /><h2 className="text-base font-extrabold text-ink-primary">Your AI match</h2></div>
                <p className="mt-3 text-3xl font-extrabold text-primary">{internship.match_score}<span className="text-lg">%</span><span className="ml-2 text-xs font-semibold text-ink-muted">profile match</span></p>
                <div className="mt-4"><h3 className="text-xs font-extrabold text-ink-primary">Skills that match</h3><div className="mt-2 flex flex-wrap gap-1.5">{internship.matched_skills.length ? internship.matched_skills.map((skill) => <span key={skill} className="rounded-pill bg-success-soft px-2.5 py-1 text-[11px] font-bold text-success">{skill}</span>) : <span className="text-xs text-ink-muted">Add skills to your profile to personalize this match.</span>}</div></div>
                {internship.missing_skills.length > 0 && <div className="mt-4"><h3 className="text-xs font-extrabold text-ink-primary">Skills to build</h3><div className="mt-2 flex flex-wrap gap-1.5">{internship.missing_skills.map((skill) => <span key={skill} className="rounded-pill bg-warning-soft px-2.5 py-1 text-[11px] font-bold text-warning">{skill}</span>)}</div></div>}
                <ul className="mt-4 space-y-2">{suggestions.map((suggestion) => <li key={suggestion} className="text-xs leading-5 text-ink-secondary">• {suggestion}</li>)}</ul>
                <div className="mt-4 grid gap-2">
                  <Link href="/resume" className="rounded-pill border border-border px-3 py-2.5 text-center text-xs font-extrabold text-ink-secondary hover:border-primary hover:text-primary">Improve my resume</Link>
                  <Link href={`/mock-interviews?role=${encodeURIComponent(internship.title)}`} className="rounded-pill bg-primary-soft px-3 py-2.5 text-center text-xs font-extrabold text-primary hover:bg-primary/15">Practice mock interview</Link>
                </div>
              </section>
              <section className="rounded-[22px] border border-border bg-white p-5 shadow-card">
                <h2 className="text-sm font-extrabold text-ink-primary">Similar internships</h2>
                {similar.length ? <div className="mt-2 divide-y divide-border">{similar.map((item) => <Link key={item.id} href={`/internships/${item.id}`} className="block py-3 first:pt-1 last:pb-0"><span className="block text-xs font-bold text-ink-primary hover:text-primary">{item.title}</span><span className="mt-1 block text-[11px] text-ink-muted">{item.company.name} · {item.location}</span></Link>)}</div> : <p className="mt-2 text-xs text-ink-muted">More roles like this are coming soon.</p>}
              </section>
            </aside>
          </div>
        </div>

        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-white/95 p-3 backdrop-blur lg:sticky lg:bottom-0 lg:mt-6">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-1 sm:px-4">
            <div className="hidden min-w-0 sm:block"><p className="truncate text-sm font-extrabold text-ink-primary">{internship.title}</p><p className="text-xs text-ink-muted">{internship.company.name}</p></div>
            <div className="ml-auto flex items-center gap-2">
              <button type="button" onClick={() => void toggleSave()} aria-label={internship.is_saved ? "Remove from saved internships" : "Save internship"} className="rounded-pill border border-border p-2.5 text-ink-secondary hover:border-primary hover:text-primary"><Bookmark className="h-4 w-4" fill={internship.is_saved ? "currentColor" : "none"} /></button>
              <button type="button" onClick={() => void share()} aria-label="Share internship" className="rounded-pill border border-border p-2.5 text-ink-secondary hover:border-primary hover:text-primary"><Share2 className="h-4 w-4" /></button>
              <button type="button" onClick={() => void openApplication()} className="rounded-pill bg-primary px-6 py-3 text-xs font-extrabold text-white hover:bg-primary-hover">Apply now</button>
            </div>
          </div>
        </div>
      </main>

      {savedMessage && <div role="status" className="fixed bottom-20 right-4 z-40 rounded-xl border border-border bg-white px-4 py-3 text-sm font-semibold text-ink-primary shadow-modal lg:bottom-6">{savedMessage}<button type="button" onClick={() => setSavedMessage(null)} aria-label="Dismiss" className="ml-3 text-ink-muted hover:text-ink-primary">×</button></div>}

      {applyOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-primary/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) { setApplyOpen(false); setSubmitted(false); } }}>
          <section role="dialog" aria-modal="true" aria-labelledby="apply-title" className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[24px] bg-white p-5 shadow-modal sm:rounded-[24px] sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div><p className="text-xs font-extrabold uppercase tracking-wider text-primary">Internship application</p><h2 id="apply-title" className="mt-1 text-xl font-extrabold text-ink-primary">{submitted ? "Application submitted!" : `Apply to ${internship.company.name}`}</h2></div>
              <button type="button" onClick={() => { setApplyOpen(false); setSubmitted(false); }} aria-label="Close application" className="rounded-full p-2 text-ink-muted hover:bg-surface-alt hover:text-ink-primary"><X className="h-5 w-5" /></button>
            </div>
            {submitted ? (
              <div className="py-8 text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success"><CheckCircle2 className="h-7 w-7" /></span>
                <p className="mt-4 text-sm text-ink-secondary">Your application for <strong>{internship.title}</strong> has been sent.</p>
                <div className="mt-5 flex flex-wrap justify-center gap-2"><button type="button" onClick={() => router.push("/internships/applications")} className="rounded-pill bg-primary px-5 py-2.5 text-xs font-extrabold text-white hover:bg-primary-hover">Track application</button><button type="button" onClick={() => { setApplyOpen(false); setSubmitted(false); }} className="rounded-pill border border-border px-5 py-2.5 text-xs font-extrabold text-ink-secondary hover:text-primary">Done</button></div>
              </div>
            ) : profileLoading ? (
              <div aria-busy="true" className="space-y-3 py-6"><div className="h-12 animate-pulse rounded-xl bg-surface-alt" /><div className="h-12 animate-pulse rounded-xl bg-surface-alt" /><div className="h-28 animate-pulse rounded-xl bg-surface-alt" /></div>
            ) : applicationProfile ? (
              <div className="mt-5 space-y-5">
                <fieldset><legend className="text-sm font-extrabold text-ink-primary">Confirm your profile details</legend><div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {([
                    ["name", "Full name", "text"],
                    ["email", "Email", "email"],
                    ["college", "College", "text"],
                    ["branch", "Branch / degree", "text"],
                    ["year", "Graduation year", "text"],
                    ["phone", "Contact number", "tel"],
                  ] as const).map(([field, label, type]) => <label key={field} className="text-xs font-bold text-ink-secondary">{label}<input type={type} required={field !== "branch" && field !== "year"} value={applicationProfile[field]} onChange={(event) => updateApplicationProfile(field, event.target.value)} className="mt-1.5 w-full rounded-input border border-border bg-white px-3 py-2.5 text-sm font-normal text-ink-primary outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" /></label>)}
                </div><Link href="/profile" className="mt-2 inline-block text-[11px] font-bold text-primary hover:underline">Edit full profile</Link></fieldset>
                <label className="block text-sm font-extrabold text-ink-primary">Choose a resume
                  <select value={resumeId} onChange={(event) => setResumeId(event.target.value)} className="mt-2 w-full rounded-input border border-border bg-white px-3 py-2.5 text-sm font-normal text-ink-primary"><option value="">No resume selected</option>{resumes.map((resume) => <option key={resume.id} value={resume.id}>{resume.filename}{resume.status === "parsed" ? " · Ready" : ` · ${resume.status}`}</option>)}</select>
                </label>
                <label className="-mt-3 block text-xs font-semibold text-ink-secondary">Or upload a resume (PDF or DOCX)
                  <input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" disabled={uploadingResume} onChange={(event) => { void uploadResume(event.target.files?.[0]); event.currentTarget.value = ""; }} className="mt-1.5 block w-full rounded-xl border border-border bg-white px-3 py-2 text-xs file:mr-3 file:rounded-pill file:border-0 file:bg-primary-soft file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-primary disabled:opacity-60" />
                </label>
                {uploadingResume && <p role="status" className="-mt-3 text-xs text-primary">Uploading resume securely…</p>}
                {resumes.length === 0 && <p className="-mt-3 text-xs text-ink-muted">No resume yet? <Link href="/resume" className="font-bold text-primary hover:underline">Create one in Resume Builder</Link></p>}
                <label className="block text-sm font-extrabold text-ink-primary">Cover note <span className="font-normal text-ink-muted">(optional)</span>
                  <textarea value={coverNote} onChange={(event) => setCoverNote(event.target.value)} rows={4} maxLength={5000} className="mt-2 w-full resize-y rounded-input border border-border bg-white px-3 py-2.5 text-sm font-normal text-ink-primary outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" placeholder="Share why this opportunity interests you." />
                </label>
                <button type="button" disabled={drafting} onClick={() => void draftCoverNote()} className="inline-flex items-center gap-2 rounded-pill border border-primary/20 bg-primary-soft px-3.5 py-2 text-xs font-extrabold text-primary hover:bg-primary/15 disabled:opacity-60"><Sparkles className="h-3.5 w-3.5" />{drafting ? "Drafting…" : "AI draft it for me"}</button>
                {internship.screening_questions.length > 0 && <fieldset><legend className="text-sm font-extrabold text-ink-primary">A few questions from the company</legend><div className="mt-3 space-y-3">{internship.screening_questions.map((question) => { const key = question.id ?? question.prompt; return <label key={key} className="block text-xs font-bold text-ink-secondary">{question.prompt}{question.required && <span className="text-error"> *</span>}<textarea value={answers[key] ?? ""} onChange={(event) => setAnswers((current) => ({ ...current, [key]: event.target.value }))} rows={2} className="mt-1.5 w-full rounded-input border border-border px-3 py-2.5 text-sm font-normal text-ink-primary outline-none focus:border-primary" /></label>; })}</div></fieldset>}
                {applyError && <p role="alert" className="rounded-xl border border-error/20 bg-error-soft p-3 text-xs text-error">{applyError}</p>}
                <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4"><button type="button" onClick={() => setApplyOpen(false)} className="rounded-pill border border-border px-4 py-2.5 text-xs font-bold text-ink-secondary hover:text-primary">Cancel</button><button type="button" disabled={applying} onClick={() => void submitApplication()} className="rounded-pill bg-primary px-5 py-2.5 text-xs font-extrabold text-white hover:bg-primary-hover disabled:opacity-60">{applying ? "Submitting…" : "Review & submit"}</button></div>
              </div>
            ) : (
              <div className="py-6"><p role="alert" className="rounded-xl border border-error/20 bg-error-soft p-3 text-sm text-error">{applyError ?? "Sign in to apply for this internship."}</p><Link href="/auth/login" className="mt-4 inline-flex rounded-pill bg-primary px-4 py-2.5 text-xs font-extrabold text-white">Sign in</Link></div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
