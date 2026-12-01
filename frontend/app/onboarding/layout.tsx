import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "Account Setup",
  description: "Complete your private IntervAi account setup.",
  path: "/onboarding",
  noIndex: true,
});

export default function OnboardingLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
