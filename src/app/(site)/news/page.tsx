import type { Metadata } from "next";
import { NewsPage } from "@/components/shared/NewsPage";

export const metadata: Metadata = {
  title: "News",
  description: "News from the association.",
};

export default function Page() {
  return <NewsPage />;
}
