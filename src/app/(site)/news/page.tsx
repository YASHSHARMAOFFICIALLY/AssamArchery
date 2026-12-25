import type { Metadata } from "next";
import { LatestNews } from "@/components/home/LatestNews";
import { PageBanner } from "@/components/layout/PageBanner";
import { EmptyMessage } from "@/components/shared/EmptyMessage";

export const metadata: Metadata = {
  title: "News",
  description: "News from the association.",
};

export default function Page() {
  return (
    <>
      <PageBanner title="News" />
      <LatestNews showMore={false} fallback={<EmptyMessage>No news published yet.</EmptyMessage>} />
    </>
  );
}
