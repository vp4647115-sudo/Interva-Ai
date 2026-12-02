import { API_BASE } from "@/lib/api-base";

// Typed API client. Auth is handled by Firebase on the client; requests to the
// FastAPI backend carry a Firebase ID token in the Authorization header.
import { getIdToken } from "@/lib/firebase/auth";

export interface UserOut {
  id: string;
  email: string;
  full_name: string | null;
  email_verified: boolean;
  onboarding_completed: boolean;
  welcome_email_sent: boolean;
  account_role: "candidate" | "recruiter" | "admin" | null;
  profile_completion_status: "not_started" | "in_progress" | "complete";
}

export interface AccountRoleOut {
  account_role: "candidate" | "recruiter" | "admin" | null;
  onboarding_completed: boolean;
  onboarding_completed_at: string | null;
  profile_completion_status: "not_started" | "in_progress" | "complete";
}

export interface FeatureFlags {
  ats_enabled: boolean;
}

export interface RecruiterOnboarding {
  user_id: string;
  organization_id: string;
  full_name: string;
  official_email: string;
  mobile_number: string;
  mobile_verified: boolean;
  job_title: string;
  department: string | null;
  linkedin_url: string | null;
  work_experience: string | null;
  company_name: string;
  company_website: string;
  company_email_domain: string;
  company_location: string;
  company_industry: string;
  company_size: string;
  company_linkedin_url: string | null;
  company_registration_information: string | null;
  company_verification_status:
    | "domain_verified"
    | "admin_verified"
    | "pending_review"
    | "rejected";
  onboarding_completed: boolean;
}

export interface RecruiterOnboardingInput
  extends Omit<
    RecruiterOnboarding,
    "user_id" | "organization_id" | "mobile_verified" | "company_verification_status" | "onboarding_completed"
  > {}

export interface ProfileOut {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  location: string | null;
  birth_date: string | null;
  target_role: string | null;
  bio: string | null;
  subscription_plan: string;
  subscription_status: string;
  interviews_conducted: number;
  resources_count: number;
  upcoming_interviews_count: number;
  mock_interviews_count: number;
  onboarding_completed: boolean;
}

export interface ProfileIn {
  full_name?: string | null;
  phone?: string | null;
  location?: string | null;
  birth_date?: string | null;
  target_role?: string | null;
  bio?: string | null;
}

export interface EducationEntry {
  id: string;
  school: string;
  degree: string | null;
  field_of_study: string | null;
  start_date: string | null;
  end_date: string | null;
}

export interface ExperienceEntry {
  id: string;
  company: string;
  title: string;
  description: string | null;
  years: number | null;
  start_date: string | null;
  end_date: string | null;
}

export interface SkillEntry {
  id: string;
  name: string;
  level: number;
}

export interface CertificateEntry {
  id: string;
  name: string;
  cert_id: string | null;
  link: string | null;
  issuer: string | null;
  issue_date: string | null;
  expiration_date: string | null;
  storage_key?: string | null;
  certificate_type: string;
  verification_status: string;
  preview_metadata: {
    provider: string | null;
    preview_mode: string | null;
    preview_url: string | null;
  } | null;
  last_checked_at: string | null;
  share_token: string | null;
}

export interface CertificatePreview {
  source_url: string;
  certificate_type: string;
  provider: string | null;
  preview_mode: "pdf" | "image" | "provider_preview" | "link";
  preview_url: string | null;
  verification_status: "unverified";
  notice: string;
}

export interface Preferences {
  target_roles: string[];
  seniority: string | null;
  preferred_industries: string[];
}

export interface WizardState {
  completed_steps: string[];
  current_step: number;
  finished: boolean;
}

export interface DashboardStats {
  completion_percent: number;
  education_count: number;
  experience_count: number;
  skill_count: number;
}

export interface ResumeEntry {
  id: string;
  filename: string;
  storage_key: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  status: "uploaded" | "parsing" | "parsed" | "failed";
}

export interface Internship {
  id: string;
  company: {
    name: string;
    logo_url: string | null;
    website: string | null;
    about: string;
    location: string | null;
    verified: boolean;
  };
  title: string;
  description: string;
  responsibilities: string[];
  requirements: string[];
  skills: string[];
  domain: string;
  work_mode: "remote" | "onsite" | "hybrid";
  internship_type: "full_time" | "part_time";
  experience_level: "beginner" | "intermediate";
  location: string;
  duration_months: number;
  stipend_min: number | string | null;
  stipend_max: number | string | null;
  is_paid: boolean;
  openings: number;
  deadline: string | null;
  posted_at: string;
  eligibility: Record<string, unknown>;
  screening_questions: { id?: string; prompt: string; required?: boolean }[];
  perks: string[];
  selection_process: string[];
  match_score: number;
  matched_skills: string[];
  missing_skills: string[];
  is_saved: boolean;
}

export interface InternshipPage {
  items: Internship[];
  total: number;
  page: number;
  page_size: number;
}

export type InternshipApplicationStatus =
  | "applied"
  | "under_review"
  | "shortlisted"
  | "interview_scheduled"
  | "offered"
  | "rejected"
  | "withdrawn";

export interface InternshipApplication {
  id: string;
  internship: Internship;
  status: InternshipApplicationStatus;
  applied_at: string;
  updated_at: string;
  status_history: { status: InternshipApplicationStatus; at: string }[];
}

export interface InterviewSession {
  id: string;
  role: string;
  interview_type: string;
  difficulty: "easy" | "medium" | "hard";
  duration_minutes: number;
  status: "draft" | "in_progress" | "completed" | "abandoned";
  score: number | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string | null;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await getIdToken();
  const resp = await fetch(`${API_BASE}/api${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    throw new Error(body.detail ?? "Something went wrong. Please try again.");
  }
  if (resp.status === 204) return undefined as T;
  return resp.json() as Promise<T>;
}

export const apiClient = {
  me: () => request<UserOut>("/auth/me"),
  sync: () => request<UserOut>("/auth/sync", { method: "POST" }),
  getAccountRole: () => request<AccountRoleOut>("/auth/account-role"),
  selectAccountRole: (account_role: "candidate" | "recruiter") =>
    request<AccountRoleOut>("/auth/account-role", {
      method: "PUT",
      body: JSON.stringify({ account_role }),
    }),
  getFeatureFlags: () => request<FeatureFlags>("/features"),
  getRecruiterOnboarding: () =>
    request<RecruiterOnboarding | null>("/recruiter/onboarding"),
  saveRecruiterOnboarding: (payload: RecruiterOnboardingInput) =>
    request<RecruiterOnboarding>("/recruiter/onboarding", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteAccount: () => request<{ message: string }>("/auth/account", { method: "DELETE" }),
  sendLoginNotification: () =>
    request<{ message: string }>("/auth/login-notification", { method: "POST" }),

  // Profile
  getProfile: () => request<ProfileOut>("/auth/profile"),
  updateProfile: (payload: ProfileIn) =>
    request<ProfileOut>("/auth/profile", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  // Onboarding wizard state
  getWizardState: () => request<WizardState>("/onboarding/state"),
  saveWizardState: (state: WizardState) =>
    request<WizardState>("/onboarding/state", {
      method: "PUT",
      body: JSON.stringify(state),
    }),
  finishOnboarding: () =>
    request<WizardState>("/onboarding/finish", { method: "POST" }),

  // Education
  listEducation: () => request<EducationEntry[]>("/onboarding/education"),
  addEducation: (entry: Omit<EducationEntry, "id">) =>
    request<EducationEntry>("/onboarding/education", {
      method: "POST",
      body: JSON.stringify(entry),
    }),
  deleteEducation: (id: string) =>
    request<void>(`/onboarding/education/${id}`, { method: "DELETE" }),

  // Experience
  listExperience: () => request<ExperienceEntry[]>("/onboarding/experience"),
  addExperience: (entry: Omit<ExperienceEntry, "id">) =>
    request<ExperienceEntry>("/onboarding/experience", {
      method: "POST",
      body: JSON.stringify(entry),
    }),
  deleteExperience: (id: string) =>
    request<void>(`/onboarding/experience/${id}`, { method: "DELETE" }),

  // Skills
  listSkills: () => request<SkillEntry[]>("/onboarding/skills"),
  addSkill: (entry: Omit<SkillEntry, "id">) =>
    request<SkillEntry>("/onboarding/skills", {
      method: "POST",
      body: JSON.stringify(entry),
    }),
  deleteSkill: (id: string) =>
    request<void>(`/onboarding/skills/${id}`, { method: "DELETE" }),

  // Certificates
  listCertificates: () => request<CertificateEntry[]>("/onboarding/certificates"),
  previewCertificate: (url: string) =>
    request<CertificatePreview>("/onboarding/certificates/preview", {
      method: "POST",
      body: JSON.stringify({ url }),
    }),
  addCertificate: (entry: {
    name: string;
    issuer?: string | null;
    cert_id?: string | null;
    link?: string | null;
    issue_date?: string | null;
    expiration_date?: string | null;
  }) =>
    request<CertificateEntry>("/onboarding/certificates", {
      method: "POST",
      body: JSON.stringify(entry),
    }),
  updateCertificate: (
    id: string,
    entry: {
      name: string;
      issuer?: string | null;
      cert_id?: string | null;
      link?: string | null;
      issue_date?: string | null;
      expiration_date?: string | null;
    },
  ) =>
    request<CertificateEntry>(`/onboarding/certificates/${id}`, {
      method: "PUT",
      body: JSON.stringify(entry),
    }),
  setCertificateSharing: (id: string, enabled: boolean) =>
    request<CertificateEntry>(`/onboarding/certificates/${id}/share`, {
      method: "PUT",
      body: JSON.stringify({ enabled }),
    }),
  deleteCertificate: (id: string) => request<void>(`/onboarding/certificates/${id}`, { method: "DELETE" }),

  // Preferences
  getPreferences: () => request<Preferences>("/onboarding/preferences"),
  savePreferences: (prefs: Preferences) =>
    request<Preferences>("/onboarding/preferences", {
      method: "PUT",
      body: JSON.stringify(prefs),
    }),

  // Dashboard
  getDashboard: () => request<DashboardStats>("/onboarding/dashboard"),

  // Resumes (Phase 3 CRUD)
  listResumes: () => request<ResumeEntry[]>("/resumes"),
  addResume: (entry: Omit<ResumeEntry, "id" | "status">) =>
    request<ResumeEntry>("/resumes", {
      method: "POST",
      body: JSON.stringify(entry),
    }),
  updateResume: (
    id: string,
    patch: { extracted_text?: string; status?: ResumeEntry["status"] }
  ) =>
    request<ResumeEntry>(`/resumes/${id}`, {
      method: "PUT",
      body: JSON.stringify(patch),
    }),
  deleteResume: (id: string) => request<void>(`/resumes/${id}`, { method: "DELETE" }),
  uploadResumeFile: async (file: File) => {
    const token = await getIdToken();
    const form = new FormData();
    form.append("file", file);
    const response = await fetch(`${API_BASE}/api/files/resume`, {
      method: "POST",
      headers: token ? { Authorization: "Bearer " + token } : {},
      body: form,
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.detail ?? "Unable to upload the resume.");
    }
    return response.json() as Promise<{ storageKey: string; downloadUrl: string }>;
  },

  // Interview session records (Phase 3 data layer)
  listSessions: () => request<InterviewSession[]>("/interviews"),
  createSession: (input: Omit<InterviewSession, "id" | "status" | "score" | "started_at" | "finished_at" | "created_at">) =>
    request<InterviewSession>("/interviews", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  getSession: (id: string) => request<InterviewSession>(`/interviews/${id}`),
  updateSessionStatus: (
    id: string,
    patch: { status: InterviewSession["status"]; score?: number }
  ) =>
    request<InterviewSession>(`/interviews/${id}`, {
      method: "PUT",
      body: JSON.stringify(patch),
    }),
  deleteSession: (id: string) => request<void>(`/interviews/${id}`, { method: "DELETE" }),

  // Student internships
  listInternships: (filters: URLSearchParams) =>
    request<InternshipPage>(`/internships?${filters.toString()}`),
  getInternship: (id: string) => request<Internship>(`/internships/${encodeURIComponent(id)}`),
  getSavedInternships: () => request<Internship[]>("/internships/saved/list"),
  saveInternship: (id: string) =>
    request<void>(`/internships/${encodeURIComponent(id)}/saved`, { method: "POST" }),
  unsaveInternship: (id: string) =>
    request<void>(`/internships/${encodeURIComponent(id)}/saved`, { method: "DELETE" }),
  applyToInternship: (
    id: string,
    payload: { resume_id: string | null; cover_note: string | null; answers: Record<string, string> },
  ) =>
    request<InternshipApplication>(`/internships/${encodeURIComponent(id)}/applications`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getMyInternshipApplications: () =>
    request<InternshipApplication[]>("/internships/applications/mine"),
  withdrawInternshipApplication: (id: string) =>
    request<InternshipApplication>(`/internships/applications/${encodeURIComponent(id)}/withdraw`, {
      method: "PATCH",
    }),
};
