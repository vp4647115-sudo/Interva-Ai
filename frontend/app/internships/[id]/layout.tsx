import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/seo";
import { getPublicInternship } from "@/services/publicInternships";

type InternshipPageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: InternshipPageProps): Promise<Metadata> {
  const { id } = await params;
  const result = await getPublicInternship(id);
  if (!result.ok) {
    return createPageMetadata({
      title: result.notFound ? "Internship Not Found | IntervAi" : "Internship Details | IntervAi",
      description: result.message,
      path: `/internships/${encodeURIComponent(id)}`,
      noIndex: true,
    });
  }
  const listing = result.internship;
  return createPageMetadata({
    title: `${listing.title} at ${listing.company.name} | IntervAi`,
    description: `${listing.title} internship at ${listing.company.name} in ${listing.location}. View skills, eligibility, stipend, and apply.`.slice(0, 160),
    path: `/internships/${encodeURIComponent(listing.id)}`,
  });
}

export default function InternshipDetailsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
