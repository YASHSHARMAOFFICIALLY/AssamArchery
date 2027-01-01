"use client";

import { UserRound } from "lucide-react";
import Image from "next/image";
import { PageBanner } from "@/components/layout/PageBanner";
import { EmptyPage } from "@/components/shared/EmptyPage";
import { Container } from "@/components/ui/Container";
import type { ContentItem } from "@/lib/content";
import { useContent } from "@/lib/site-content";

const cell = "border border-ink/25 px-2 py-2.5";

function groupByCommittee(people: ContentItem[]) {
  const committees = new Map<string, ContentItem[]>();
  for (const person of people) {
    const name = person.committee ?? "";
    committees.set(name, [...(committees.get(name) ?? []), person]);
  }
  return [...committees];
}

function CommitteeTable({ name, members }: { name: string; members: ContentItem[] }) {
  return (
    <section>
      {name && <h2 className="mb-2.5 text-sm/[25px] font-semibold wrap-anywhere text-body">{name}</h2>}
      <table className="w-full table-fixed text-left text-sm/[18px] text-body">
        <thead className="bg-line text-primary">
          <tr>
            <th scope="col" className={`${cell} w-14 text-center font-semibold md:w-[121px]`}>S. No.</th>
            <th scope="col" className={`${cell} font-semibold`}>Name</th>
            <th scope="col" className={`${cell} w-28 font-semibold md:w-[181px]`}>Designations</th>
          </tr>
        </thead>
        <tbody>
          {members.map((person, index) => (
            <tr key={person.id}>
              <td className={`${cell} text-center font-semibold`}>{index + 1}</td>
              <td className={`${cell} wrap-anywhere`}>
                {person.name}
                {person.about && <span className="mt-1 block whitespace-pre-line">{person.about}</span>}
              </td>
              <td className={`${cell} wrap-anywhere`}>{person.post}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function StaffCard({ person }: { person: ContentItem }) {
  const { name, post, about, image } = person;
  return (
    <li className="corner-lines p-5 pb-6">
      <div className="flex items-center gap-3.5">
        <div className="grid size-[90px] shrink-0 place-items-center overflow-hidden rounded-full border-2 border-line bg-card-gray text-muted">
          {image ? (
            <Image src={image} alt="" width={90} height={90} className="size-full object-cover object-top" />
          ) : (
            <UserRound aria-hidden className="size-10" />
          )}
        </div>
        <div className="min-w-0 wrap-anywhere">
          <h3 className="mb-1 font-heading text-[15px]/[21px] font-bold text-primary">{name}</h3>
          <p className="text-[13px]/[18px] text-body">{post}</p>
        </div>
      </div>
      {about && <p className="mt-3.5 text-[15px]/[26px] wrap-anywhere whitespace-pre-line text-body">{about}</p>}
    </li>
  );
}

/** The office staff, or the members of each committee. The title is also the "group" of a person. */
export function TeamPage({ title }: { title: "Office Staff" | "Committees" }) {
  const people = useContent().team.filter(({ group }) => group === title);
  if (people.length === 0) return <EmptyPage title={title} />;
  return (
    <>
      <PageBanner title={title} />
      <Container className="space-y-9 py-[30px]">
        {title === "Committees" &&
          groupByCommittee(people).map(([name, members]) => (
            <CommitteeTable key={name} name={name} members={members} />
          ))}
        {title === "Office Staff" && (
          <section>
            <h2 className="mb-6 font-heading text-[26px]/[34px] font-bold text-primary">Secretariat</h2>
            <ul className="grid gap-6 lg:grid-cols-2">
              {people.map((person) => (
                <StaffCard key={person.id} person={person} />
              ))}
            </ul>
          </section>
        )}
      </Container>
    </>
  );
}
