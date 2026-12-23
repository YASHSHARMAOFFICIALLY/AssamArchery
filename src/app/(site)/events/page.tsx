import type { Metadata } from "next";
import { UpcomingEvents } from "@/components/home/UpcomingEvents";
import { PageBanner } from "@/components/layout/PageBanner";

export const metadata: Metadata = { title: "Events" };

export default function Page() {
  return (
    <>
      <PageBanner title="Events" />
      <UpcomingEvents showMore={false} />
    </>
  );
}
