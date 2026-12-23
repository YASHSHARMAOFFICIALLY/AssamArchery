"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { EntryItem } from "@/components/account/MyEntries";
import { statusLabels } from "@/components/account/types";
import type { Me, Membership } from "@/components/account/types";
import { ActionButton, Panel } from "@/components/account/ui";
import { DocumentRow } from "@/components/home/DocumentsPanel";
import { EventCard } from "@/components/shared/EventCard";
import { NewsCard } from "@/components/shared/NewsCard";
import { roleLabels } from "@/lib/roles";
import { useContent } from "@/lib/site-content";

const MAX_CARDS = 3;
const MAX_DOCUMENTS = 4;
const MAX_PHOTOS = 6;

type SectionProps = { title: string; href: string; linkLabel: string; children: ReactNode };

function Section({ title, href, linkLabel, children }: SectionProps) {
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4">
        <h2 className="font-heading text-lg/[26px] font-bold text-ink">{title}</h2>
        <Link
          href={href}
          prefetch={false}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline"
        >
          {linkLabel}
        </Link>
      </div>
      {children}
    </section>
  );
}

function Attention({ membership }: { membership: Membership }) {
  const { role, status, rejectReason } = membership;
  return (
    <li className="py-3 text-sm/[22px] text-body">
      <p className="font-semibold text-ink">
        {roleLabels[role]}: {statusLabels[status]}
      </p>
      {status === "pending" && "The association is checking your registration. You do not need to do anything."}
      {rejectReason && <p>Reason: {rejectReason}</p>}
      {status === "rejected" && (
        <Link
          href="/register?add-role"
          prefetch={false}
          className="inline-flex min-h-11 items-center font-semibold text-brand-red-dark underline"
        >
          Correct and send again
        </Link>
      )}
    </li>
  );
}

type MemberOverviewProps = { me: Me; onOpenTournaments: () => void };

/** What matters today: open questions, the next tournament, and news of the association. */
export function MemberOverview({ me, onOpenTournaments }: MemberOverviewProps) {
  const { events, news, documents, photos, isLoaded, hasFailed } = useContent();
  const unsettled = me.memberships.filter(({ status }) => status !== "active");
  // The list starts with the latest, so the last one still ahead is the next.
  const next = me.entries.findLast(({ isOver }) => !isOver);
  const upcoming = events.filter(({ isOver }) => !isOver).slice(0, MAX_CARDS);
  const isOnlyFan = me.roles.every((role) => role === "fan");
  const showsPhotos = isOnlyFan && photos.length > 0;
  const showsDocuments = !isOnlyFan && documents.length > 0;

  return (
    <div className="grid gap-8">
      {unsettled.length > 0 && (
        <Panel title="Your registrations">
          <ul className="divide-y divide-line">
            {unsettled.map((membership) => (
              <Attention key={membership.id} membership={membership} />
            ))}
          </ul>
        </Panel>
      )}
      {next && (
        <Panel title="Your next tournament">
          <EntryItem entry={next} />
          <ActionButton look="plain" className="mt-4" onClick={onOpenTournaments}>
            See all my tournaments
          </ActionButton>
        </Panel>
      )}
      <Section title="Upcoming events" href="/calendar" linkLabel="Open the calendar">
        {upcoming.length > 0 ? (
          <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {upcoming.map((event) => (
              <li key={event.href + event.title}>
                <EventCard event={event} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-card border border-line bg-card p-5 text-sm/[22px] text-body">
            {!isLoaded && "Loading..."}
            {isLoaded && hasFailed && "Could not load the events. Please refresh the page."}
            {isLoaded && !hasFailed && "No events are announced yet. New ones appear here."}
          </p>
        )}
      </Section>
      {news.length > 0 && (
        <Section title="Latest news" href="/news" linkLabel="Read all news">
          <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {news.slice(0, MAX_CARDS).map((item) => (
              <li key={item.href + item.title}>
                <NewsCard news={item} />
              </li>
            ))}
          </ul>
        </Section>
      )}
      {showsDocuments && (
        <Section title="New documents" href="/documents" linkLabel="Open all documents">
          <ul className="grid gap-3 lg:grid-cols-2">
            {documents.slice(0, MAX_DOCUMENTS).map((document) => (
              <DocumentRow key={document.file + document.title} document={document} />
            ))}
          </ul>
        </Section>
      )}
      {showsPhotos && (
        <Section title="Photos" href="/gallery" linkLabel="Open the gallery">
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {photos.slice(0, MAX_PHOTOS).map(({ image, alt }) => (
              <li key={image} className="relative aspect-4/3 overflow-hidden rounded-card">
                <Image src={image} alt={alt} fill className="object-cover" />
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
