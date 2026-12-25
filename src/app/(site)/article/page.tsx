import type { Metadata } from "next";
import { ArticleView } from "@/components/shared/ArticleView";

// One page for all news, events and achievements. The address says which one: /article?id=...
export const metadata: Metadata = {
  title: "Article",
  description: "News, events and achievements of the association.",
};

export default function Page() {
  return <ArticleView />;
}
