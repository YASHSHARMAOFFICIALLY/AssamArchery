import type { Metadata } from "next";
import { PageBanner } from "@/components/layout/PageBanner";
import { EmptyMessage } from "@/components/shared/EmptyMessage";
import { Container } from "@/components/ui/Container";
import { events } from "@/data/events";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Calendar" };

const eventsByDate = [...events].sort((a, b) => a.startDate.localeCompare(b.startDate));

export default function Page() {
  return (
    <>
      <PageBanner title="Calendar" />
      {eventsByDate.length > 0 ? (
        <div className="section-pattern py-12">
          <Container>
            <ul className="mx-auto max-w-4xl space-y-4">
              {eventsByDate.map((event) => (
                <li
                  key={event.title}
                  className="flex flex-col gap-2 rounded-card border border-l-4 border-line border-l-primary bg-card px-5 py-4 shadow-soft md:flex-row md:items-center md:gap-6"
                >
                  <time
                    dateTime={event.startDate}
                    className="w-32 shrink-0 font-heading font-semibold text-brand-red"
                  >
                    {formatDate(event.startDate)}
                  </time>
                  <div className="flex-1">
                    <h2 className="font-heading text-base/[24px] font-semibold text-primary">{event.title}</h2>
                    <p className="text-sm text-body">{event.location}</p>
                  </div>
                  <span className="w-fit rounded-full bg-card-gray px-3 py-1 font-heading text-xs font-semibold text-ink">
                    {event.level}
                  </span>
                </li>
              ))}
            </ul>
          </Container>
        </div>
      ) : (
        <EmptyMessage>No events announced yet.</EmptyMessage>
      )}
    </>
  );
}
