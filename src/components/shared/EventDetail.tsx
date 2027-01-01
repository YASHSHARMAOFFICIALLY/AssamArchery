"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { PageBanner } from "@/components/layout/PageBanner";
import { Container } from "@/components/ui/Container";
import { site } from "@/data/site";
import type { EventItem } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const smallHeading = "font-semibold tracking-wide text-muted uppercase";

/** Counts down to midnight in Assam on the first day. Shows nothing once the event has started. */
function Countdown({ startDate }: { startDate: string }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), SECOND);
    return () => clearInterval(timer);
  }, []);

  const left = Date.parse(`${startDate}T00:00:00+05:30`) - now;
  if (left <= 0) return null;
  const parts = [
    { label: "Days", value: left / DAY },
    { label: "Hrs.", value: (left % DAY) / HOUR },
    { label: "Mins.", value: (left % HOUR) / MINUTE },
    { label: "Secs.", value: (left % MINUTE) / SECOND },
  ];
  return (
    <div>
      <p className={cn(smallHeading, "mb-1.5 text-[11px]/[16px]")}>Time remaining</p>
      <ul className="grid max-w-[240px] grid-cols-4 gap-1.5 md:gap-2.5">
        {parts.map(({ label, value }) => (
          <li key={label} className="rounded-lg border border-line bg-card px-0.5 py-1 text-center">
            <span className="block font-display text-xl/[24px] font-bold text-primary tabular-nums">
              {String(Math.floor(value)).padStart(2, "0")}
            </span>
            <span className="block text-[10px]/[14px] text-muted uppercase">{label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function EventDetail({ event, description }: { event: EventItem; description: string }) {
  const { title, image, level, location, startDate, endDate = startDate, organiser, file, isOver } = event;
  const facts = [
    { label: "Start", value: formatDate(startDate) },
    { label: "End", value: formatDate(endDate) },
    { label: "Place", value: location },
    ...(organiser ? [{ label: "Organised by", value: organiser }] : []),
  ];
  return (
    <>
      <PageBanner title={isOver ? "Past Events" : "Upcoming Events"} />
      <Container className="py-[30px]">
        <article className="grid items-start gap-6 rounded-2xl border border-line bg-partner-strip p-4 shadow-article md:p-6 lg:grid-cols-[57fr_43fr]">
          <div className="relative h-[240px] overflow-hidden rounded-xl border border-line bg-card md:h-[380px]">
            <Image src={image ?? site.logo} alt="" fill className="object-contain" />
          </div>
          <div className="min-w-0 wrap-anywhere">
            <h2 className="mb-4 border-b-2 border-upload pb-2 font-display text-xl/[32px] font-bold text-primary">
              {title}
            </h2>
            <div className="mb-4 flex flex-wrap items-start gap-4">
              <Image
                src={site.logo}
                alt=""
                width={110}
                height={110}
                className="rounded-xl border border-line bg-card p-2"
              />
              <div className="min-w-0 flex-1 space-y-1.5 text-[13px]/[20px] text-body">
                <p className="w-fit rounded border border-upload/30 bg-lavender px-2 text-[11px]/[20px] font-semibold text-primary uppercase">
                  {level}
                </p>
                {facts.map(({ label, value }) => (
                  <p key={label}>
                    <span className="font-semibold text-ink">{label}:</span> {value}
                  </p>
                ))}
                <Countdown startDate={startDate} />
              </div>
            </div>
            <section className="rounded-[10px] border border-line bg-card p-4">
              <h3 className={cn(smallHeading, "mb-1 text-xs/[18px]")}>Event description</h3>
              <p className="text-sm/[22px] whitespace-pre-line text-field-label">{description}</p>
              {file && (
                <a
                  href={file}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block py-1 text-sm font-semibold text-brand-red-dark hover:underline"
                >
                  Open the circular
                </a>
              )}
            </section>
          </div>
        </article>
      </Container>
    </>
  );
}
