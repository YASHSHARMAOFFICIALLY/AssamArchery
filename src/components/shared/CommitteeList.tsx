"use client";

import { useState } from "react";
import { ListHeading } from "@/components/shared/ListHeading";
import { NoData } from "@/components/shared/NoData";
import { PersonCard, PersonFact } from "@/components/shared/PersonCard";
import { Container } from "@/components/ui/Container";
import { SearchBox } from "@/components/ui/SearchBox";
import { usePages } from "@/components/ui/use-pages";
import { EXECUTIVE_HEADING, readPost } from "@/lib/committee";
import { useContent } from "@/lib/site-content";
import type { CommitteeGroup } from "@/lib/types";

const PAGE_SIZE = 15;

type CommitteeListProps = {
  title: string;
  /** Shown while nothing is published. */
  fallback: CommitteeGroup[];
  isExecutive?: boolean;
};

/** The executive members, or everyone who holds an office. */
export function CommitteeList({ title, fallback, isExecutive = false }: CommitteeListProps) {
  const { committee } = useContent();
  const [search, setSearch] = useState("");
  const published = committee.filter(({ post }) => (post === EXECUTIVE_HEADING) === isExecutive);
  const groups = committee.length > 0 ? published : fallback;
  const people = groups.flatMap((group) => {
    return group.members.map((member) => ({ ...member, post: readPost(group.post) }));
  });

  const query = search.trim().toLowerCase();
  const found = people.filter(({ name, role, post }) => {
    return [name, role, post].some((value) => value?.toLowerCase().includes(query));
  });
  const { shown, pager } = usePages(found, PAGE_SIZE);

  return (
    <Container className="py-[30px]">
      <ListHeading title={title} count={found.length}>
        <SearchBox label={`Search ${title.toLowerCase()}`} value={search} onChange={setSearch} />
      </ListHeading>
      {found.length === 0 && <NoData />}
      <ul className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
        {shown.map(({ name, role, post, image }) => (
          <PersonCard key={post + name} name={name} image={image}>
            <PersonFact label="Designation">{post}</PersonFact>
            {role && <PersonFact label="Other position">{role}</PersonFact>}
          </PersonCard>
        ))}
      </ul>
      {pager}
    </Container>
  );
}
