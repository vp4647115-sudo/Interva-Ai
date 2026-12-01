import { getCurrentFirebaseUser } from "@/lib/firebase/auth";
import { apiClient } from "@/services/api";

export async function getAuthenticatedLandingPath(): Promise<string> {
  const user = await getCurrentFirebaseUser();
  if (!user) return "/auth/login";

  await user.reload();
  if (!user.emailVerified) return "/auth/verify";

  const account = await apiClient.sync();
  if (!account.account_role) return "/onboarding/role";
  if (account.account_role === "recruiter") {
    return account.onboarding_completed ? "/recruiter/dashboard" : "/onboarding/recruiter";
  }
  if (account.account_role === "candidate") {
    return account.onboarding_completed ? "/dashboard" : "/onboarding";
  }
  return "/";
}
