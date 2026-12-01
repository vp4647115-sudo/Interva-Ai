"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Archive,
  BriefcaseBusiness,
  CheckCircle2,
  Copy,
  Loader2,
  PencilLine,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import RequireOnboarding from "@/components/auth/RequireOnboarding";
import Sidebar from "@/components/dashboard/Sidebar";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { PillButton } from "@/components/ui/PillButton";
import {
  archiveATSJob,
  closeATSJob,
  createATSJob,
  duplicateATSJob,
  generateATSJobDescription,
  listATSJobs,
  publishATSJob,
  updateATSJob,
  type ATSJob,
  type ATSJobInput,
  type ApplicationQuestion,
  type ApplicationQuestionType,
  type EmploymentType,
  type JobStatus,
} from "@/services/atsJobs";

const fieldClass =
  "mt-1.5 w-full rounded-input border border-border bg-white px-4 py-3 text-sm text-ink-primary outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20";
const labelClass = "block text-sm font-semibold text-ink-primary";
const statusClass: Record<JobStatus, string> = {
  draft: "bg-surface-alt text-ink-secondary",
  published: "bg-success-soft text-success",
  closed: "bg-warning-soft text-warning",
  archived: "bg-error-soft text-error",
};

interface JobDraftForm extends Omit<
  ATSJobInput,
  | "department"
  | "experience"
  | "education"
  | "salary_min"
  | "salary_max"
  | "salary_currency"
  | "application_deadline"
> {
  department: string;
  experience: string;
  education: string;
  salary_min: string;
  salary_max: string;
  salary_currency: string;
  application_deadline: string;
}

function blankForm(): JobDraftForm {
  return {
    title: "",
    department: "",
    description: "",
    responsibilities: [],
    required_skills: [],
    preferred_skills: [],
    experience: "",
    education: "",
    employment_type: "full_time",
    location: "",
    salary_min: "",
    salary_max: "",
    salary_currency: "",
    application_deadline: "",
    openings: 1,
    interview_requirements: [],
    application_questions: [],
    required_documents: [],
  };
}

function formFromJob(job: ATSJob | null): JobDraftForm {
  if (!job) return blankForm();
  return {
    title: job.title,
    department: job.department ?? "",
    description: job.description,
    responsibilities: job.responsibilities ?? [],
    required_skills: job.required_skills ?? [],
    preferred_skills: job.preferred_skills ?? [],
    experience: job.experience ?? "",
    education: job.education ?? "",
    employment_type: job.employment_type,
    location: job.location,
    salary_min: job.salary_min?.toString() ?? "",
    salary_max: job.salary_max?.toString() ?? "",
    salary_currency: job.salary_currency ?? "",
    application_deadline: job.application_deadline?.slice(0, 10) ?? "",
    openings: job.openings,
    interview_requirements: job.interview_requirements ?? [],
    application_questions: job.application_questions ?? [],
    required_documents: job.required_documents ?? [],
  };
}

function linesToList(value: string): string[] {
  return value.split("\n").map((line) => line.trim()).filter(Boolean);
}

function toJobInput(form: JobDraftForm): ATSJobInput {
  const salaryMin = form.salary_min.trim() ? Number(form.salary_min) : null;
  const salaryMax = form.salary_max.trim() ? Number(form.salary_max) : null;
  const deadline = form.application_deadline
    ? new Date(`${form.application_deadline}T23:59:59`).toISOString()
    : null;
  return {
    ...form,
    department: form.department.trim() || null,
    experience: form.experience.trim() || null,
    education: form.education.trim() || null,
    salary_min: salaryMin,
    salary_max: salaryMax,
    salary_currency: salaryMin !== null ? form.salary_currency.trim().toUpperCase() || null : null,
    application_deadline: deadline,
  };
}

function TextField({
  label,
  value,
  onChange,
  type = "text",
  required = false,
  min,
  max,
  step,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <label className={labelClass}>
      {label}
      <input
        className={fieldClass}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        min={min}
        max={max}
        step={step}
      />
    </label>
  );
}

function TextArea({
  label,
  value,
  onChange,
  placeholder,
  required = false,
  rows = 4,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  rows?: number;
}) {
  return (
    <label className={labelClass}>
      {label}
      <textarea
        className={`${fieldClass} resize-y`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
        rows={rows}
      />
    </label>
  );
}

function JobEditor({
  initialJob,
  companyName,
  onCancel,
  onSave,
}: {
  initialJob: ATSJob | null;
  companyName: string;
  onCancel: () => void;
  onSave: (input: ATSJobInput, job: ATSJob | null) => Promise<void>;
}) {
  const [form, setForm] = useState<JobDraftForm>(() => formFromJob(initialJob));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    setForm(formFromJob(initialJob));
    setError(null);
    setNotice(null);
  }, [initialJob]);

  const update = <K extends keyof JobDraftForm>(key: K, value: JobDraftForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const updateQuestion = (index: number, patch: Partial<ApplicationQuestion>) => {
    setForm((current) => ({
      ...current,
      application_questions: current.application_questions.map((question, itemIndex) =>
        itemIndex === index ? { ...question, ...patch } : question,
      ),
    }));
  };

  const generateDescription = async () => {
    setError(null);
    setNotice(null);
    setGenerating(true);
    try {
      const generated = await generateATSJobDescription({
        title: form.title,
        department: form.department.trim() || null,
        responsibilities: form.responsibilities,
        required_skills: form.required_skills,
        preferred_skills: form.preferred_skills,
        experience: form.experience.trim() || null,
        education: form.education.trim() || null,
        employment_type: form.employment_type,
        location: form.location,
      });
      update("description", generated.description);
      update("responsibilities", generated.responsibilities);
      setNotice("AI draft generated. Review and edit it before saving.");
    } catch (generationError) {
      setError(generationError instanceof Error ? generationError.message : "AI assistance is unavailable.");
    } finally {
      setGenerating(false);
    }
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      await onSave(toJobInput(form), initialJob);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "We couldn't save this job.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-card border border-border bg-white p-5 shadow-card sm:p-7">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-primary">
            {initialJob ? "Edit job" : "New job draft"}
          </p>
          <h2 className="mt-1 text-xl font-extrabold text-ink-primary">
            {initialJob ? initialJob.title : "Create a job posting"}
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">Company: {companyName}</p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close job editor"
          className="rounded-lg p-2 text-ink-secondary hover:bg-surface-alt focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {error && <div role="alert" className="mb-5 rounded-xl bg-error-soft p-3 text-sm text-error">{error}</div>}
      {notice && <div role="status" className="mb-5 rounded-xl bg-success-soft p-3 text-sm text-success">{notice}</div>}

      <form onSubmit={submit} className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Job title" value={form.title} onChange={(value) => update("title", value)} required />
          <TextField label="Department" value={form.department ?? ""} onChange={(value) => update("department", value)} />
          <label className={labelClass}>
            Employment type
            <select
              className={fieldClass}
              value={form.employment_type}
              onChange={(event) => update("employment_type", event.target.value as EmploymentType)}
            >
              <option value="full_time">Full-time</option>
              <option value="part_time">Part-time</option>
              <option value="contract">Contract</option>
              <option value="temporary">Temporary</option>
              <option value="internship">Internship</option>
            </select>
          </label>
          <TextField label="Location" value={form.location} onChange={(value) => update("location", value)} required />
          <TextField label="Experience" value={form.experience ?? ""} onChange={(value) => update("experience", value)} />
          <TextField label="Education" value={form.education ?? ""} onChange={(value) => update("education", value)} />
          <TextField label="Number of openings" type="number" min={1} max={10000} value={form.openings} onChange={(value) => update("openings", Number(value))} required />
          <TextField label="Application deadline" type="date" value={form.application_deadline} onChange={(value) => update("application_deadline", value)} />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="Minimum salary" type="number" min={0} step={0.01} value={form.salary_min} onChange={(value) => update("salary_min", value)} />
          <TextField label="Maximum salary" type="number" min={0} step={0.01} value={form.salary_max} onChange={(value) => update("salary_max", value)} />
          <TextField label="Currency (ISO code)" value={form.salary_currency ?? ""} onChange={(value) => update("salary_currency", value.toUpperCase())} />
        </div>

        <TextArea label="Job description" value={form.description} onChange={(value) => update("description", value)} required rows={7} />
        <div className="flex flex-wrap items-center gap-3">
          <PillButton type="button" variant="secondary" size="sm" disabled={generating || saving} onClick={() => void generateDescription()}>
            {generating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            {generating ? "Drafting..." : "Draft with AI"}
          </PillButton>
          <span className="text-xs text-ink-muted">AI output is only a draft; review before saving.</span>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <TextArea label="Responsibilities (one per line)" value={form.responsibilities.join("\n")} onChange={(value) => update("responsibilities", linesToList(value))} rows={5} />
          <TextArea label="Interview requirements (one per line)" value={form.interview_requirements.join("\n")} onChange={(value) => update("interview_requirements", linesToList(value))} rows={5} />
          <TextArea label="Required skills (one per line)" value={form.required_skills.join("\n")} onChange={(value) => update("required_skills", linesToList(value))} rows={4} />
          <TextArea label="Preferred skills (one per line)" value={form.preferred_skills.join("\n")} onChange={(value) => update("preferred_skills", linesToList(value))} rows={4} />
          <TextArea label="Required documents (one per line)" value={form.required_documents.join("\n")} onChange={(value) => update("required_documents", linesToList(value))} rows={3} />
        </div>

        <fieldset className="space-y-4 rounded-xl border border-border p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <legend className="font-bold text-ink-primary">Application questions</legend>
              <p className="mt-1 text-xs text-ink-secondary">These questions will define the application form for this job.</p>
            </div>
            <PillButton
              type="button"
              variant="secondary"
              size="sm"
              disabled={form.application_questions.length >= 50}
              onClick={() =>
                update("application_questions", [
                  ...form.application_questions,
                  { prompt: "", question_type: "short_text", required: true, options: [] },
                ])
              }
            >
              <Plus className="mr-1.5 h-4 w-4" /> Add question
            </PillButton>
          </div>
          {form.application_questions.map((question, index) => (
            <div key={index} className="grid gap-3 rounded-xl bg-surface-alt p-3 sm:grid-cols-[1fr_auto]">
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField
                  label={`Question ${index + 1}`}
                  value={question.prompt}
                  onChange={(value) => updateQuestion(index, { prompt: value })}
                  required
                />
                <label className={labelClass}>
                  Response type
                  <select
                    className={fieldClass}
                    value={question.question_type}
                    onChange={(event) => {
                      const questionType = event.target.value as ApplicationQuestionType;
                      updateQuestion(index, {
                        question_type: questionType,
                        options: questionType === "single_choice" ? question.options : [],
                      });
                    }}
                  >
                    <option value="short_text">Short text</option>
                    <option value="long_text">Long text</option>
                    <option value="yes_no">Yes / No</option>
                    <option value="single_choice">Single choice</option>
                  </select>
                </label>
                {question.question_type === "single_choice" && (
                  <div className="sm:col-span-2">
                    <TextArea
                      label="Choices (one per line; at least two)"
                      value={question.options.join("\n")}
                      onChange={(value) => updateQuestion(index, { options: linesToList(value) })}
                      required
                      rows={3}
                    />
                  </div>
                )}
                <label className="inline-flex items-center gap-2 text-sm font-medium text-ink-secondary">
                  <input
                    type="checkbox"
                    checked={question.required}
                    onChange={(event) => updateQuestion(index, { required: event.target.checked })}
                    className="h-4 w-4 accent-primary"
                  />
                  Required response
                </label>
              </div>
              <button
                type="button"
                aria-label={`Remove question ${index + 1}`}
                onClick={() =>
                  update("application_questions", form.application_questions.filter((_, itemIndex) => itemIndex !== index))
                }
                className="h-10 rounded-lg p-2 text-error hover:bg-error-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          ))}
        </fieldset>

        <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
          <PillButton type="button" variant="ghost" onClick={onCancel} disabled={saving || generating}>Cancel</PillButton>
          <PillButton type="submit" disabled={saving || generating}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
            {saving ? "Saving..." : "Save draft"}
          </PillButton>
        </div>
      </form>
    </section>
  );
}

function JobCard({
  job,
  busy,
  onAction,
  onEdit,
}: {
  job: ATSJob;
  busy: boolean;
  onAction: (job: ATSJob, action: "publish" | "close" | "duplicate" | "archive") => void;
  onEdit: (job: ATSJob) => void;
}) {
  const salary =
    job.salary_min !== null && job.salary_max !== null
      ? `${job.salary_currency ?? ""} ${job.salary_min.toLocaleString()} – ${job.salary_max.toLocaleString()}`
      : null;
  return (
    <article className="rounded-card border border-border bg-white p-5 shadow-card transition-shadow hover:shadow-lg sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="break-words text-lg font-extrabold text-ink-primary">{job.title}</h3>
            <span className={`rounded-pill px-3 py-1 text-xs font-bold capitalize ${statusClass[job.status]}`}>
              {job.status}
            </span>
          </div>
          <p className="mt-1 text-sm text-ink-secondary">
            {job.company_name} · {job.location} · {job.employment_type.replaceAll("_", " ")}
          </p>
          {job.department && <p className="mt-1 text-xs text-ink-muted">{job.department}</p>}
          {salary && <p className="mt-2 text-sm font-semibold text-ink-primary">{salary}</p>}
          <p className="mt-3 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-ink-secondary">{job.description}</p>
          {job.status === "published" && (
            <Link
              href={`/open-positions/${encodeURIComponent(job.id)}`}
              className="mt-3 inline-flex text-sm font-bold text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              View public listing
            </Link>
          )}
        </div>
        <div className="flex flex-wrap gap-2 sm:justify-end">
          {(job.status === "draft" || job.status === "closed") && (
            <PillButton type="button" variant="secondary" size="sm" disabled={busy} onClick={() => onEdit(job)}>
              <PencilLine className="mr-1.5 h-4 w-4" /> Edit
            </PillButton>
          )}
          {job.status === "published" ? (
            <PillButton type="button" variant="secondary" size="sm" disabled={busy} onClick={() => onAction(job, "close")}>
              Close
            </PillButton>
          ) : job.status !== "archived" ? (
            <PillButton type="button" size="sm" disabled={busy} onClick={() => onAction(job, "publish")}>
              Publish
            </PillButton>
          ) : null}
          {job.status !== "archived" && (
            <PillButton type="button" variant="ghost" size="sm" disabled={busy} onClick={() => onAction(job, "duplicate")}>
              <Copy className="mr-1.5 h-4 w-4" /> Duplicate
            </PillButton>
          )}
          {job.status !== "archived" && job.status !== "published" && (
            <PillButton type="button" variant="ghost" size="sm" disabled={busy} onClick={() => onAction(job, "archive")}>
              <Archive className="mr-1.5 h-4 w-4" /> Archive
            </PillButton>
          )}
        </div>
      </div>
    </article>
  );
}

function RecruiterJobsContent() {
  const [jobs, setJobs] = useState<ATSJob[]>([]);
  const [companyName, setCompanyName] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editingJob, setEditingJob] = useState<ATSJob | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [busyJobId, setBusyJobId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [jobList, { apiClient }] = await Promise.all([
        listATSJobs(),
        import("@/services/api"),
      ]);
      const recruiter = await apiClient.getRecruiterOnboarding();
      setJobs(jobList);
      setCompanyName(recruiter?.company_name ?? "");
    } catch (loadFailure) {
      setLoadError(loadFailure instanceof Error ? loadFailure.message : "We couldn't load recruiter jobs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (input: ATSJobInput, current: ATSJob | null) => {
    const saved = current
      ? await updateATSJob(current.id, input)
      : await createATSJob(input);
    setJobs((currentJobs) =>
      current
        ? currentJobs.map((job) => (job.id === saved.id ? saved : job))
        : [saved, ...currentJobs],
    );
    setEditingJob(null);
    setEditorOpen(false);
    setNotice(current ? "Job draft updated." : "Job draft saved.");
  };

  const runAction = async (
    job: ATSJob,
    action: "publish" | "close" | "duplicate" | "archive",
  ) => {
    setBusyJobId(job.id);
    setActionError(null);
    setNotice(null);
    try {
      const changed =
        action === "publish"
          ? await publishATSJob(job.id)
          : action === "close"
            ? await closeATSJob(job.id)
            : action === "duplicate"
              ? await duplicateATSJob(job.id)
              : await archiveATSJob(job.id);
      setJobs((currentJobs) =>
        action === "duplicate"
          ? [changed, ...currentJobs]
          : currentJobs.map((item) => (item.id === changed.id ? changed : item)),
      );
      const messages = {
        publish: "Job published.",
        close: "Job closed.",
        duplicate: "A new draft was created.",
        archive: "Job archived.",
      } as const;
      setNotice(messages[action]);
    } catch (actionFailure) {
      setActionError(actionFailure instanceof Error ? actionFailure.message : "We couldn't complete that job action.");
    } finally {
      setBusyJobId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-background md:flex-row">
        <Sidebar role="recruiter" />
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="mt-6 h-48 w-full" />
          <Skeleton className="mt-4 h-40 w-full" />
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background md:flex-row">
      <Sidebar role="recruiter" />
      <main className="min-w-0 flex-1 overflow-hidden">
        <header className="border-b border-border bg-white px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-primary">Recruiter workspace</p>
              <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-ink-primary">Job management</h1>
              <p className="mt-2 text-sm text-ink-secondary">Create drafts and manage verified job postings.</p>
            </div>
            {!editorOpen && (
              <PillButton
                type="button"
                onClick={() => {
                  setEditingJob(null);
                  setEditorOpen(true);
                  setNotice(null);
                }}
              >
                <Plus className="mr-2 h-4 w-4" /> Create job
              </PillButton>
            )}
          </div>
        </header>

        <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {loadError ? (
            <ErrorState message={loadError} onRetry={() => { setLoading(true); void load(); }} />
          ) : (
            <>
              {actionError && <div role="alert" className="rounded-xl bg-error-soft p-4 text-sm text-error">{actionError}</div>}
              {notice && <div role="status" className="rounded-xl bg-success-soft p-4 text-sm text-success">{notice}</div>}
              {editorOpen && (
                <JobEditor
                  key={editingJob?.id ?? "new"}
                  initialJob={editingJob}
                  companyName={companyName}
                  onCancel={() => {
                    setEditorOpen(false);
                    setEditingJob(null);
                  }}
                  onSave={save}
                />
              )}
              {jobs.length === 0 ? (
                <EmptyState
                  title="No jobs yet"
                  description="Create a draft with your verified company information. Candidate applications are not enabled yet."
                  action={
                    !editorOpen && (
                      <PillButton type="button" onClick={() => setEditorOpen(true)}>
                        <Plus className="mr-2 h-4 w-4" /> Create your first job
                      </PillButton>
                    )
                  }
                />
              ) : (
                <section aria-label="Your jobs" className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-ink-secondary">
                    <BriefcaseBusiness className="h-4 w-4" />
                    {jobs.length} {jobs.length === 1 ? "job" : "jobs"}
                  </div>
                  {jobs.map((job) => (
                    <JobCard
                      key={job.id}
                      job={job}
                      busy={busyJobId === job.id}
                      onAction={(selected, action) => void runAction(selected, action)}
                      onEdit={(selected) => {
                        setEditingJob(selected);
                        setEditorOpen(true);
                        setNotice(null);
                      }}
                    />
                  ))}
                </section>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}

export default function RecruiterJobsPage() {
  return (
    <RequireOnboarding requiredRole="recruiter">
      <RecruiterJobsContent />
    </RequireOnboarding>
  );
}
