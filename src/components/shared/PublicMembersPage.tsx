"use client";

import { useEffect, useState } from "react";
import { PageBanner } from "@/components/layout/PageBanner";
import { ComingSoon } from "@/components/shared/ComingSoon";
import { useFilters } from "@/components/shared/use-filters";
import type { Filter } from "@/components/shared/use-filters";
import { Container } from "@/components/ui/Container";
import { getJson } from "@/lib/api";
import { showSamples } from "@/lib/constants";
import type { PublicMember, PublicMembers } from "@/lib/content";

const PAGE_SIZE = 25;

const filters: Filter<PublicMember>[] = [
  { label: "District", read: ({ district }) => district },
  { label: "Category", read: ({ category }) => category },
  { label: "Gender", read: ({ gender }) => gender },
];

const pageButton =
  "min-h-11 rounded-button border border-primary px-5 font-heading text-sm font-semibold text-primary disabled:opacity-60";

function MemberTable({ title, members, hasCategory }: { title: string; members: PublicMember[]; hasCategory: boolean }) {
  const columns = ["Member ID", "Name", "District", ...(hasCategory ? ["Category"] : [])];
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={title}>
      <table className="w-full min-w-[560px] text-left text-sm/[20px] text-body">
        <thead className="bg-card-gray text-primary">
          <tr>
            {columns.map((name) => (
              <th key={name} scope="col" className="p-3 font-semibold">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {members.map((member) => (
            <tr key={member.memberId} className="border-b border-line">
              <td className="p-3 tabular-nums">{member.memberId}</td>
              <td className="p-3 font-medium text-ink">{member.fullName}</td>
              <td className="p-3">{member.district}</td>
              {hasCategory && <td className="p-3">{member.category}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MemberCards({ title, members }: { title: string; members: PublicMember[] }) {
  return (
    <ul aria-label={title} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {members.map((member) => (
        <li key={member.memberId} className="rounded-card border border-line bg-card p-5 text-sm/[20px] shadow-soft">
          <p className="text-body">{[member.category, member.gender].filter(Boolean).join(", ")}</p>
          <p className="mt-1 font-heading text-base/[24px] font-semibold wrap-anywhere text-primary">
            {member.fullName}
          </p>
          <p className="mt-3 text-ink tabular-nums">{member.memberId}</p>
          <p className="text-body">{member.district}</p>
        </li>
      ))}
    </ul>
  );
}

const views = ["Cards", "Table"] as const;
type View = (typeof views)[number];

function ViewSwitch({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  return (
    <div role="group" aria-label="Show as" className="flex rounded-lg border border-primary p-0.5">
      {views.map((name) => (
        <button
          key={name}
          type="button"
          aria-pressed={view === name}
          onClick={() => onChange(name)}
          className="min-h-10 rounded-md px-4 text-sm font-semibold text-primary aria-pressed:bg-primary aria-pressed:text-white"
        >
          {name}
        </button>
      ))}
    </div>
  );
}

type PublicMembersPageProps = { title: string; role: keyof PublicMembers };

/** A searchable public list of approved members of one role. */
export function PublicMembersPage({ title, role }: PublicMembersPageProps) {
  const [members, setMembers] = useState<PublicMember[]>([]);
  const [hasFailed, setHasFailed] = useState(false);
  const [search, setSearch] = useState("");
  const [chosenPage, setPage] = useState(1);
  const [view, setView] = useState<View>("Cards");
  const { visible, controls } = useFilters(members, filters);

  useEffect(() => {
    if (showSamples) return;
    getJson<PublicMembers>("/api/public-members").then(({ data, error }) => {
      setMembers(data?.[role] ?? []);
      setHasFailed(Boolean(error));
    });
  }, [role]);

  if (members.length === 0) return <ComingSoon title={title} hasListFailed={hasFailed} />;
  const query = search.trim().toLowerCase();
  const found = visible.filter(({ memberId, fullName, district, category }) => {
    return [memberId, fullName, district, category].some((value) => value?.toLowerCase().includes(query));
  });
  const pageCount = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  // A narrower search can leave fewer pages than the one that was open.
  const page = Math.min(chosenPage, pageCount);
  const shown = found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <>
      <PageBanner title={title} />
      <Container className="py-12">
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="search"
            aria-label={`Search ${title.toLowerCase()}`}
            placeholder="Name, member ID or district"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="h-11 w-full max-w-md rounded-lg border border-line bg-card px-3 text-base text-ink md:text-sm"
          />
          {controls}
        </div>
        <div className="my-4 flex items-center justify-between gap-4">
          <p role="status" className="text-sm text-body">
            {found.length} found
          </p>
          <ViewSwitch view={view} onChange={setView} />
        </div>
        {view === "Cards" && shown.length > 0 && <MemberCards title={title} members={shown} />}
        {view === "Table" && <MemberTable title={title} members={shown} hasCategory={role !== "coach"} />}
        {pageCount > 1 && (
          <nav aria-label="Pages" className="mt-6 flex items-center justify-center gap-4 text-sm text-body">
            <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className={pageButton}>
              Previous
            </button>
            Page {page} of {pageCount}
            <button type="button" disabled={page === pageCount} onClick={() => setPage(page + 1)} className={pageButton}>
              Next
            </button>
          </nav>
        )}
      </Container>
    </>
  );
}
