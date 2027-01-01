import type { Metadata } from "next";
import { DistrictsPage, DocumentsPage, HistoryPage } from "@/components/shared/PublishedPages";
import { PublicMembersPage } from "@/components/shared/PublicMembersPage";
import { ResultsPage } from "@/components/shared/ResultsPage";
import { TeamPage } from "@/components/shared/TeamPage";
import { complianceLinks, publishedPages } from "@/data/navigation";
import { site } from "@/data/site";

type PageProps = {
  params: Promise<{ slug: string }>;
};

// Any address not listed in publishedPages is a normal 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(publishedPages).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const title = publishedPages[slug];
  return { title, description: `${title} of the ${site.name}.` };
}

// Each page says "No Data Found" until the association publishes something for it.
export default async function Page({ params }: PageProps) {
  const { slug } = await params;
  const title = publishedPages[slug];
  if (slug === "history") return <HistoryPage />;
  if (slug === "district-associations") return <DistrictsPage />;
  if (slug === "registered-archers") return <PublicMembersPage title={title} role="archer" />;
  if (slug === "coaches") return <PublicMembersPage title={title} role="coach" />;
  if (slug === "technical-officials") return <PublicMembersPage title={title} role="technical_official" />;
  if (slug === "results") return <ResultsPage title={title} />;
  if (slug === "committees") return <TeamPage title="Committees" />;
  if (slug === "office-staff") return <TeamPage title="Office Staff" />;
  if (slug === "government-compliance") return <DocumentsPage title={title} links={complianceLinks} />;
  if (slug === "rules") return <DocumentsPage title={title} heading="Rules & Guidelines" />;
  return <DocumentsPage title={title} />;
}
