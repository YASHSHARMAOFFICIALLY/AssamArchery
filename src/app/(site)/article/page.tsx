import type { Metadata } from "next";
import { ArticleView } from "@/components/shared/ArticleView";
import { site } from "@/data/site";

// One page for all news, events and achievements. The address says which one: /article?id=...
export const metadata: Metadata = {
  title: "Article",
  description: "News, events and achievements of the association.",
  // No address of its own: "/article" without the id would make all articles look like the same page.
  alternates: { canonical: null },
  openGraph: { type: "article", siteName: site.name, images: ["/images/logo/preview.png"] },
};

export default function Page() {
  return <ArticleView />;
}
