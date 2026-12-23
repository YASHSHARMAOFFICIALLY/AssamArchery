import type { Metadata } from "next";
import { PageBanner } from "@/components/layout/PageBanner";
import { EventCalendar } from "@/components/shared/EventCalendar";

export const metadata: Metadata = { title: "Calendar" };

export default function Page() {
  return (
    <>
      <PageBanner title="Calendar" />
      <EventCalendar />
    </>
  );
}
