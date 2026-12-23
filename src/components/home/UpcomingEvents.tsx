"use client";

import type { ReactNode } from "react";
import { EventCard } from "@/components/shared/EventCard";
import { Reveal } from "@/components/shared/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { useContent } from "@/lib/site-content";

type UpcomingEventsProps = {
  showMore?: boolean;
  /** Shown while there is nothing to list. */
  fallback?: ReactNode;
};

export function UpcomingEvents({ showMore = true, fallback = null }: UpcomingEventsProps) {
  const { events: allEvents } = useContent();
  const events = showMore ? allEvents.filter((event) => !event.isOver).slice(0, 8) : allEvents;
  if (events.length === 0) return fallback;
  return (
    <section className="section-pattern py-(--section-y)">
      <Container>
        <Reveal>
          <SectionHeading eyebrow="Events" title="Gear up for upcoming events" />
          <ul className="mt-10 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {events.map((event) => (
              <li key={event.href + event.title}>
                <EventCard event={event} />
              </li>
            ))}
          </ul>
          {showMore && (
            <div className="mt-10 text-center">
              <ButtonLink href="/events" variant="outline">
                VIEW ALL EVENTS &gt;
              </ButtonLink>
            </div>
          )}
        </Reveal>
      </Container>
    </section>
  );
}
