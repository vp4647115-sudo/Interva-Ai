import { API_BASE } from "@/lib/api-base";
import { getIdToken } from "@/lib/firebase/auth";

export type JobStatus = "draft" | "published" | "closed" | "archived";
export type EmploymentType =
  | "full_time"
  | "part_time"
  | "contract"
  | "temporary"
  | "internship";
export type ApplicationQuestionType =
  | "short_text"
  | "long_text"
  | "yes_no"
  | "single_choice";

export interface ApplicationQuestion {
  prompt: string;
  question_type: ApplicationQuestionType;
  required: boolean;
  options: string[];
}

export interface ATSJobInput {
  title: string;
  department: string | null;
  description: string;
  responsibilities: string[];
  required_skills: string[];
  preferred_skills: string[];
  experience: string | null;
  education: string | null;
  employment_type: EmploymentType;
  location: string;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string | null;
  application_deadline: string | null;
  openings: number;
  interview_requirements: string[];
  application_questions: ApplicationQuestion[];
  required_documents: string[];
}

export interface ATSJob extends ATSJobInput {
  id: string;
  organization_id: string;
  company_name: string;
  status: JobStatus;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface GenerateJobDescriptionInput {
  title: string;
  department: string | null;
  responsibilities: string[];
  required_skills: string[];
  preferred_skills: string[];
  experience: string | null;
  education: string | null;
  employment_type: EmploymentType;
  location: string;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getIdToken();
  if (!token) throw new Error("Please sign in again to manage jobs.");

  const response = await fetch(`${API_BASE}/api/recruiter/jobs${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(init.headers ?? {}),
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof body.detail === "string" ? body.detail : "We couldn't complete that job action.",
    );
  }
  return body as T;
}

export const listATSJobs = () => request<ATSJob[]>("");

export const createATSJob = (input: ATSJobInput) =>
  request<ATSJob>("", { method: "POST", body: JSON.stringify(input) });

export const updateATSJob = (id: string, input: ATSJobInput) =>
  request<ATSJob>(`/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });

export const publishATSJob = (id: string) =>
  request<ATSJob>(`/${encodeURIComponent(id)}/publish`, { method: "POST" });

export const closeATSJob = (id: string) =>
  request<ATSJob>(`/${encodeURIComponent(id)}/close`, { method: "POST" });

export const duplicateATSJob = (id: string) =>
  request<ATSJob>(`/${encodeURIComponent(id)}/duplicate`, { method: "POST" });

export const archiveATSJob = (id: string) =>
  request<ATSJob>(`/${encodeURIComponent(id)}/archive`, { method: "POST" });

export const generateATSJobDescription = (input: GenerateJobDescriptionInput) =>
  request<{ review_required: true; description: string; responsibilities: string[] }>(
    "/generate-description",
    { method: "POST", body: JSON.stringify(input) },
  );
