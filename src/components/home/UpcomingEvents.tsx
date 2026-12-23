import { EventCard } from "@/components/shared/EventCard";
import { Reveal } from "@/components/shared/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { events } from "@/data/events";

export function UpcomingEvents({ showMore = true }: { showMore?: boolean }) {
  return (
    <section className="section-pattern py-(--section-y)">
      <Container>
        <Reveal>
          <SectionHeading eyebrow="Events" title="Gear up for upcoming events" />
          <ul className="mt-10 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {events.map((event) => (
              <li key={event.title}>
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
