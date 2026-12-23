import type { Metadata } from "next";
import { ComingSoon } from "@/components/shared/ComingSoon";
import { comingSoonPages } from "@/data/navigation";

type PageProps = {
  params: Promise<{ slug: string }>;
};

// Any address not listed in comingSoonPages is a normal 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(comingSoonPages).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  return { title: comingSoonPages[slug] };
}

export default async function Page({ params }: PageProps) {
  const { slug } = await params;
  return <ComingSoon title={comingSoonPages[slug]} />;
}
