"use client";

import { ArrowLeft, ArrowRight, CalendarDays, MapPin, Trophy } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { EmptyMessage } from "@/components/shared/EmptyMessage";
import { NoData } from "@/components/shared/NoData";
import { useFilters } from "@/components/shared/use-filters";
import type { Filter } from "@/components/shared/use-filters";
import { Container } from "@/components/ui/Container";
import { SearchBox } from "@/components/ui/SearchBox";
import { usePages } from "@/components/ui/use-pages";
import { site } from "@/data/site";
import { useContent } from "@/lib/site-content";
import type { EventItem, Medals } from "@/lib/types";
import { formatDate, formatDays } from "@/lib/utils";

const PAGE_SIZE = 10;
const RECENT_MEDALS = 5;

const filters: Filter<EventItem>[] = [
  { label: "Year", read: ({ startDate }) => startDate.slice(0, 4), isNewestFirst: true },
  { label: "Level", read: ({ level }) => level },
];

function PlaceAndDays({ event }: { event: EventItem }) {
  return (
    <>
      <p className="flex items-center gap-2">
        <MapPin aria-hidden className="size-4 shrink-0" />
        {event.location}
      </p>
      <p className="flex items-center gap-2">
        <CalendarDays aria-hidden className="size-4 shrink-0" />
        <time dateTime={event.startDate}>{formatDays(event.startDate, event.endDate)}</time>
      </p>
    </>
  );
}

function CalendarCard({ event }: { event: EventItem }) {
  const { title, href, image, organiser, file } = event;
  return (
    <li className="overflow-hidden rounded-xl border border-line/60 bg-card font-heading transition duration-300 hover:-translate-y-[5px] hover:shadow-gallery">
      <div className="flex items-start gap-[15px] p-2.5">
        <div className="relative size-20 shrink-0 overflow-hidden rounded-[10px] bg-card shadow-gallery md:size-[110px]">
          <Image src={image ?? site.logo} alt="" fill className="object-contain p-1.5" />
        </div>
        <div className="min-w-0 flex-1 space-y-2 text-[13px]/[20px] wrap-anywhere text-muted">
          <h3 className="text-[15px]/[20px] font-medium text-calendar-ink">
            <Link href={href} className="hover:underline">
              {title}
            </Link>
          </h3>
          <PlaceAndDays event={event} />
        </div>
        {file && (
          <a
            href={file}
            target="_blank"
            rel="noreferrer"
            className="grid size-[30px] shrink-0 place-items-center rounded-full bg-card-gray"
          >
            <Image src="/images/pages/pdf.webp" alt="" width={20} height={20} />
            <span className="sr-only">Open the circular</span>
          </a>
        )}
      </div>
      {organiser && (
        <p className="bg-strip px-2.5 py-2 text-center text-[13px]/[20px] text-calendar-ink">
          Organised by {organiser}
        </p>
      )}
    </li>
  );
}

const roundButton =
  "grid size-8 place-items-center rounded-full border border-white/40 text-white disabled:opacity-40";

/** One coming event at a time, with arrows to the next. */
function UpcomingBanner({ events }: { events: EventItem[] }) {
  const [index, setIndex] = useState(0);
  const event = events[index];
  const [day, month] = formatDate(event.startDate).split(" ");
  return (
    <section
      aria-label="Upcoming events"
      className="calendar-target on-dark min-h-56 rounded-2xl p-[15px] font-heading text-white"
    >
      <div className="mb-2 flex items-center justify-between">
        <h2 className="rounded-full bg-upcoming px-[15px] py-1.5 text-[13px]/[20px] font-semibold">Upcoming Event</h2>
        <div className="flex gap-2.5">
          <button
            type="button"
            aria-label="Previous event"
            disabled={index === 0}
            onClick={() => setIndex(index - 1)}
            className={roundButton}
          >
            <ArrowLeft aria-hidden className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Next event"
            disabled={index === events.length - 1}
            onClick={() => setIndex(index + 1)}
            className={roundButton}
          >
            <ArrowRight aria-hidden className="size-4" />
          </button>
        </div>
      </div>
      <p className="flex items-baseline gap-2.5 px-2.5 uppercase">
        <span className="text-[40px]/[50px] font-bold text-title">{day}</span>
        <span className="text-[17px] font-semibold">{month}</span>
      </p>
      <div className="max-w-[75%] space-y-1.5 px-2.5 text-xs/[18px] wrap-anywhere">
        <p className="text-sm/[22px] font-semibold">
          <Link href={event.href} className="hover:underline">
            {event.title}
          </Link>
        </p>
        <PlaceAndDays event={event} />
      </div>
    </section>
  );
}

const medalCell = "border border-line/60 px-1.5 py-2.5";

function RecentAchievements({ medals }: { medals: Medals[] }) {
  return (
    <section className="rounded-xl border border-line/60 p-[15px] text-xs/[18px] text-body shadow-gallery">
      <div className="mb-3 flex items-center justify-between font-heading">
        <h2 className="flex items-center gap-2 text-base/[24px] font-semibold text-calendar-ink">
          <Trophy aria-hidden className="size-5" />
          Recent Achievements
        </h2>
        <Link href="/achievements" className="py-1 text-[13px] text-primary hover:underline">
          View All
        </Link>
      </div>
      <table className="w-full text-center">
        <thead className="bg-partner-strip text-calendar-ink">
          <tr>
            <th scope="col" className={`${medalCell} text-left`}>Event Name</th>
            <th scope="col" className={medalCell}>Gold</th>
            <th scope="col" className={medalCell}>Silver</th>
            <th scope="col" className={medalCell}>Bronze</th>
            <th scope="col" className={medalCell}>Total</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {medals.map(({ id, event, gold, silver, bronze }) => (
            <tr key={id}>
              <th scope="row" className={`${medalCell} text-left font-medium wrap-anywhere`}>{event}</th>
              <td className={medalCell}>{gold}</td>
              <td className={medalCell}>{silver}</td>
              <td className={medalCell}>{bronze}</td>
              <td className={medalCell}>{gold + silver + bronze}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** All events in order of date, the next one in a banner, and the newest medals. */
export function EventCalendar() {
  const { events, medals } = useContent();
  const [search, setSearch] = useState("");
  const { visible, controls } = useFilters(events, filters);
  const query = search.trim().toLowerCase();
  const found = visible.filter(({ title, location, organiser }) => {
    return [title, location, organiser].some((value) => value?.toLowerCase().includes(query));
  });
  const byDate = [...found].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const { shown, pager } = usePages(byDate, PAGE_SIZE);
  if (events.length === 0) return <EmptyMessage />;
  const coming = events.filter(({ isOver }) => !isOver);

  return (
    <Container className="grid items-start gap-4 py-[30px] lg:grid-cols-[699fr_495fr]">
      <section className="min-w-0">
        <h2 className="mb-3 font-heading text-lg/[24px] font-medium text-calendar-ink">All Events</h2>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row">
          <SearchBox
            label="Search events"
            placeholder="Search events, location or keywords..."
            value={search}
            onChange={setSearch}
            className="flex-1"
          />
          {controls}
        </div>
        {found.length === 0 && <NoData />}
        <ul className="space-y-[15px]">
          {shown.map((event) => (
            <CalendarCard key={event.href + event.title} event={event} />
          ))}
        </ul>
        {pager}
      </section>
      <div className="min-w-0 space-y-[15px]">
        {coming.length > 0 && <UpcomingBanner events={coming} />}
        {medals.length > 0 && <RecentAchievements medals={medals.slice(0, RECENT_MEDALS)} />}
      </div>
    </Container>
  );
}
