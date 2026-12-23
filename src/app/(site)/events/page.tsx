import type { Metadata } from "next";
import { UpcomingEvents } from "@/components/home/UpcomingEvents";
import { PageBanner } from "@/components/layout/PageBanner";
import { EmptyMessage } from "@/components/shared/EmptyMessage";
import { events } from "@/data/events";

export const metadata: Metadata = { title: "Events" };

export default function Page() {
  return (
    <>
      <PageBanner title="Events" />
      {events.length > 0 ? (
        <UpcomingEvents showMore={false} />
      ) : (
        <EmptyMessage>No events announced yet.</EmptyMessage>
      )}
    </>
  );
}
