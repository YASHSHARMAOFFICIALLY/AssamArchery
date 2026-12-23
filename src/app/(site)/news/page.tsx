import type { Metadata } from "next";
import { LatestNews } from "@/components/home/LatestNews";
import { PageBanner } from "@/components/layout/PageBanner";

export const metadata: Metadata = { title: "News" };

export default function Page() {
  return (
    <>
      <PageBanner title="News" />
      <LatestNews showMore={false} />
    </>
  );
}
