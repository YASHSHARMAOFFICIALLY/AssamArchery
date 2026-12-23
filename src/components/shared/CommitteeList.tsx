"use client";

import Image from "next/image";
import { EXECUTIVE_HEADING } from "@/lib/committee";
import { useContent } from "@/lib/site-content";
import type { CommitteeGroup } from "@/lib/types";
import { Container } from "@/components/ui/Container";

type CommitteeListProps = {
  /** Shown while nothing is published. */
  fallback: CommitteeGroup[];
  isExecutive?: boolean;
};

/** The executive members, or everyone who holds an office. */
export function CommitteeList({ fallback, isExecutive = false }: CommitteeListProps) {
  const { committee } = useContent();
  const published = committee.filter(({ post }) => (post === EXECUTIVE_HEADING) === isExecutive);
  const groups = committee.length > 0 ? published : fallback;
  return (
    <div className="section-pattern py-12">
      <Container className="space-y-10">
        {groups.map((group) => (
          <section key={group.post}>
            <h2 className="mb-4 border-l-4 border-brand-red pl-3 font-heading text-xl/[28px] font-bold text-primary">
              {group.post}
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {group.members.map((member) => (
                <li
                  key={member.name}
                  className="flex items-center gap-4 rounded-card border border-line bg-card px-5 py-4 shadow-soft transition duration-300 hover:-translate-y-[3px]"
                >
                  {member.image && (
                    <Image
                      src={member.image}
                      alt=""
                      width={64}
                      height={64}
                      className="size-16 shrink-0 rounded-full object-cover object-top"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="font-heading text-base/[24px] font-semibold wrap-anywhere text-ink">{member.name}</p>
                    {member.role && <p className="mt-0.5 text-sm text-body">{member.role}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Container>
    </div>
  );
}
