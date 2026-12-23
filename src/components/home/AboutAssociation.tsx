"use client";

import { Reveal } from "@/components/shared/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { site } from "@/data/site";
import { useContent } from "@/lib/site-content";
import type { CommitteeGroup } from "@/lib/types";

const leadingPosts = ["President", "General Secretary", "Treasurer"];

/** "fallback" is the committee shown while nothing is published. */
export function AboutAssociation({ fallback }: { fallback: CommitteeGroup[] }) {
  const { committee } = useContent();
  const groups = committee.length > 0 ? committee : fallback;
  const leaders = groups.filter(({ post }) => leadingPosts.includes(post));
  return (
    <section className="section-pattern py-(--section-y)">
      <Container>
        <Reveal>
          <SectionHeading eyebrow="About us" title={site.name} />
          <p className="mx-auto mt-4 max-w-3xl text-center text-base/[28px] text-body">{site.about}</p>
          <ul className="mx-auto mt-10 grid max-w-5xl gap-5 md:grid-cols-3">
            {leaders.map((group) => (
              <li
                key={group.post}
                className="rounded-card border border-t-4 border-line border-t-brand-red bg-card px-5 py-6 text-center shadow-soft"
              >
                <h3 className="font-heading text-lg/[26px] font-semibold text-primary">
                  {group.members[0].name}
                </h3>
                <p className="mt-1 text-sm text-body">{group.post}</p>
              </li>
            ))}
          </ul>
          <div className="mt-10 text-center">
            <ButtonLink href="/office-bearers">VIEW ALL OFFICE BEARERS</ButtonLink>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
