"use client";

import { FileText } from "lucide-react";
import Link from "next/link";
import { EmptyMessage } from "@/components/shared/EmptyMessage";
import { useFilters } from "@/components/shared/use-filters";
import type { Filter } from "@/components/shared/use-filters";
import { Container } from "@/components/ui/Container";
import { useContent } from "@/lib/site-content";
import type { EventItem } from "@/lib/types";
import { formatDate } from "@/lib/utils";

const filters: Filter<EventItem>[] = [
  { label: "Year", read: ({ startDate }) => startDate.slice(0, 4), isNewestFirst: true },
  { label: "Level", read: ({ level }) => level },
];

/** All events in order of date. */
export function EventCalendar() {
  const { events } = useContent();
  const { visible, controls } = useFilters(events, filters);
  if (events.length === 0) return <EmptyMessage>No events announced yet.</EmptyMessage>;
  const byDate = [...visible].sort((a, b) => a.startDate.localeCompare(b.startDate));

  return (
    <div className="section-pattern py-12">
      <Container>
        {controls && <div className="mx-auto mb-5 max-w-4xl">{controls}</div>}
        {visible.length === 0 && <p className="py-8 text-center text-sm text-body">No events match.</p>}
        <ul className="mx-auto max-w-4xl space-y-4">
          {byDate.map((event) => (
            <li
              key={event.href + event.title}
              className="flex flex-col gap-2 rounded-card border border-l-4 border-line border-l-primary bg-card px-5 py-4 shadow-soft md:flex-row md:items-center md:gap-6"
            >
              <p className="w-32 shrink-0 font-heading font-semibold text-brand-red">
                <time dateTime={event.startDate}>{formatDate(event.startDate)}</time>
                {event.endDate && <span className="block text-sm text-body">to {formatDate(event.endDate)}</span>}
              </p>
              <div className="flex-1">
                <h2 className="font-heading text-base/[24px] font-semibold text-primary">
                  <Link href={event.href} className="hover:underline">
                    {event.title}
                  </Link>
                </h2>
                <p className="text-sm text-body">{event.location}</p>
                {event.organiser && <p className="text-sm text-body">Organised by {event.organiser}</p>}
                {event.file && (
                  <a
                    href={event.file}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 flex w-fit items-center gap-1.5 py-1 text-sm font-semibold text-brand-red-dark hover:underline"
                  >
                    <FileText aria-hidden className="size-4" />
                    Open the circular
                  </a>
                )}
              </div>
              <span className="w-fit rounded-full bg-card-gray px-3 py-1 font-heading text-xs font-semibold text-ink">
                {event.level}
              </span>
            </li>
          ))}
        </ul>
      </Container>
    </div>
  );
}
