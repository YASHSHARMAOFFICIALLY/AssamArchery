"use client";

import Image from "next/image";
import { PageBanner } from "@/components/layout/PageBanner";
import { ComingSoon } from "@/components/shared/ComingSoon";
import { Container } from "@/components/ui/Container";
import type { ContentItem } from "@/lib/content";
import { useContent } from "@/lib/site-content";

function groupByCommittee(people: ContentItem[]) {
  const committees = new Map<string, ContentItem[]>();
  for (const person of people) {
    const name = person.committee ?? "";
    committees.set(name, [...(committees.get(name) ?? []), person]);
  }
  return [...committees];
}

function PersonCard({ person }: { person: ContentItem }) {
  const { name, post, about, image } = person;
  return (
    <li className="flex items-start gap-4 rounded-card border border-line bg-card px-5 py-4 shadow-soft">
      {image && (
        <Image
          src={image}
          alt=""
          width={64}
          height={64}
          className="size-16 shrink-0 rounded-full object-cover object-top"
        />
      )}
      <div className="min-w-0 text-sm/[22px] wrap-anywhere text-body">
        <p className="font-heading text-base/[24px] font-semibold text-ink">{name}</p>
        <p>{post}</p>
        {about && <p className="mt-2 whitespace-pre-line">{about}</p>}
      </div>
    </li>
  );
}

/** The office staff, or the members of each committee. The title is also the "group" of a person. */
export function TeamPage({ title }: { title: string }) {
  const people = useContent().team.filter(({ group }) => group === title);
  if (people.length === 0) return <ComingSoon title={title} />;
  return (
    <>
      <PageBanner title={title} />
      <div className="section-pattern py-12">
        <Container className="space-y-10">
          {groupByCommittee(people).map(([committee, members]) => (
            <section key={committee}>
              {committee && (
                <h2 className="mb-4 border-l-4 border-brand-red pl-3 font-heading text-xl/[28px] font-bold wrap-anywhere text-primary">
                  {committee}
                </h2>
              )}
              <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {members.map((person) => (
                  <PersonCard key={person.id} person={person} />
                ))}
              </ul>
            </section>
          ))}
        </Container>
      </div>
    </>
  );
}
