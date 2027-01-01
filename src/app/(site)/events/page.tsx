import type { Metadata } from "next";
import { UpcomingEvents } from "@/components/home/UpcomingEvents";
import { PageBanner } from "@/components/layout/PageBanner";
import { EmptyMessage } from "@/components/shared/EmptyMessage";
import { MotionProvider } from "@/components/shared/MotionProvider";

export const metadata: Metadata = {
  title: "Events",
  description: "Coming and past archery events in Assam.",
};

export default function Page() {
  return (
    <>
      <PageBanner title="Events" />
      <MotionProvider>
        <UpcomingEvents showMore={false} fallback={<EmptyMessage />} />
      </MotionProvider>
    </>
  );
}
