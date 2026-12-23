import type { Metadata } from "next";
import { LatestNews } from "@/components/home/LatestNews";
import { PageBanner } from "@/components/layout/PageBanner";
import { EmptyMessage } from "@/components/shared/EmptyMessage";
import { news } from "@/data/news";

export const metadata: Metadata = { title: "News" };

export default function Page() {
  return (
    <>
      <PageBanner title="News" />
      {news.length > 0 ? (
        <LatestNews showMore={false} />
      ) : (
        <EmptyMessage>No news published yet.</EmptyMessage>
      )}
    </>
  );
}
