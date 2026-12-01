import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "Recruiter Dashboard",
  description: "Manage your private IntervAi recruiter profile and company workspace.",
  path: "/recruiter/dashboard",
  noIndex: true,
});

export default function RecruiterDashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
