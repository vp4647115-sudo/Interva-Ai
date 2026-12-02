import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "Student Internships",
  description: "Discover internships, see your skill match, and track your applications with IntervAi.",
  path: "/internships",
  noIndex: true,
});

export default function InternshipsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
