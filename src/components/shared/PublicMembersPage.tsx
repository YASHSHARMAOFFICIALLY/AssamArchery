"use client";

import { Funnel, LayoutGrid, List } from "lucide-react";
import { useEffect, useState } from "react";
import { PageBanner } from "@/components/layout/PageBanner";
import { EmptyPage } from "@/components/shared/EmptyPage";
import { ListHeading } from "@/components/shared/ListHeading";
import { NoData } from "@/components/shared/NoData";
import { PersonCard, PersonFact } from "@/components/shared/PersonCard";
import { useFilters } from "@/components/shared/use-filters";
import type { Filter } from "@/components/shared/use-filters";
import { Container } from "@/components/ui/Container";
import { SearchBox } from "@/components/ui/SearchBox";
import { usePages } from "@/components/ui/use-pages";
import { getJson } from "@/lib/api";
import { showSamples } from "@/lib/constants";
import type { PublicMember, PublicMembers } from "@/lib/content";

const CARDS_PER_PAGE = 12;
const OFFICIALS_PER_PAGE = 10;
const ALL_TYPES = "All Types";

const filters: Filter<PublicMember>[] = [
  { label: "Gender", read: ({ gender }) => gender },
  { label: "District", read: ({ district }) => district },
  { label: "Category", read: ({ category }) => category },
];

function searchMembers(members: PublicMember[], search: string) {
  const query = search.trim().toLowerCase();
  return members.filter(({ memberId, fullName, district, category }) => {
    return [memberId, fullName, district, category].some((value) => value?.toLowerCase().includes(query));
  });
}

const cell = "border border-line px-4 py-2.5";

function MemberTable({ title, members, hasCategory }: { title: string; members: PublicMember[]; hasCategory: boolean }) {
  const columns = ["Member ID", "Name", "District", ...(hasCategory ? ["Category"] : [])];
  return (
    <div className="overflow-x-auto rounded-lg" tabIndex={0} role="region" aria-label={title}>
      <table className="w-full min-w-[560px] text-left text-sm/[20px] text-body">
        <thead className="bg-card-gray text-ink">
          <tr>
            {columns.map((name) => (
              <th key={name} scope="col" className={`${cell} font-semibold`}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {members.map((member) => (
            <tr key={member.memberId}>
              <td className={`${cell} tabular-nums`}>{member.memberId}</td>
              <td className={`${cell} font-medium text-ink`}>{member.fullName}</td>
              <td className={cell}>{member.district}</td>
              {hasCategory && <td className={cell}>{member.category}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MemberCard({ member }: { member: PublicMember }) {
  const { memberId, fullName, district, category, gender } = member;
  return (
    <li className="rounded-[10px] border border-line bg-card p-[15px] text-sm/[17px] text-body shadow-member">
      <div className="mb-2.5 flex min-h-[26px] items-center justify-between gap-3">
        <p>{category}</p>
        {gender && (
          <p className="rounded-[5px] bg-lavender p-[5px] text-xs/[16px] font-medium text-primary">{gender}</p>
        )}
      </div>
      <p className="mb-[5px] text-[17px]/[23px] font-medium wrap-anywhere text-primary">{fullName}</p>
      <p>Member ID : {memberId}</p>
      <div className="mt-[15px] rounded-[10px] bg-lavender p-2.5 text-center">
        <p className="mb-[7px] font-semibold text-primary">District Association</p>
        <p className="min-h-[17px]">{district}</p>
      </div>
    </li>
  );
}

const views = [
  { name: "Cards", Icon: LayoutGrid },
  { name: "Table", Icon: List },
] as const;
type View = (typeof views)[number]["name"];

function ViewSwitch({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  return (
    <div role="group" aria-label="Show as" className="flex gap-2 self-end">
      {views.map(({ name, Icon }) => (
        <button
          key={name}
          type="button"
          aria-label={name}
          aria-pressed={view === name}
          onClick={() => onChange(name)}
          className="grid h-[39px] w-[45px] place-items-center rounded-md border border-line text-ink aria-pressed:bg-brand-red aria-pressed:text-white"
        >
          <Icon aria-hidden className="size-5" />
        </button>
      ))}
    </div>
  );
}

type MemberListProps = { title: string; members: PublicMember[] };

function MemberList({ title, members, hasCategory }: MemberListProps & { hasCategory: boolean }) {
  const [search, setSearch] = useState("");
  const [view, setView] = useState<View>("Cards");
  const { visible, controls } = useFilters(members, filters);
  const found = searchMembers(visible, search);
  const { shown, pager } = usePages(found, CARDS_PER_PAGE);

  return (
    <Container className="py-[30px]">
      <div className="mb-5 flex flex-col justify-end gap-3 lg:flex-row">
        <SearchBox
          label={`Search ${title.toLowerCase()}`}
          placeholder="Search"
          value={search}
          onChange={setSearch}
        />
        {controls}
        <ViewSwitch view={view} onChange={setView} />
      </div>
      <p role="status" className="sr-only">
        {found.length} found
      </p>
      {found.length === 0 && view === "Cards" && <NoData />}
      {view === "Cards" && shown.length > 0 && (
        <ul aria-label={title} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((member) => (
            <MemberCard key={member.memberId} member={member} />
          ))}
        </ul>
      )}
      {view === "Table" && <MemberTable title={title} members={shown} hasCategory={hasCategory} />}
      {pager}
    </Container>
  );
}

type TypeFilterProps = { types: string[]; chosen: string; onChoose: (type: string) => void };

function TypeFilter({ types, chosen, onChoose }: TypeFilterProps) {
  return (
    <fieldset className="filter-archer rounded-xl border border-line p-[15px] pb-[180px] font-heading text-sm text-body lg:pb-[365px]">
      <legend className="sr-only">Official Type</legend>
      <p className="mb-8 flex items-center gap-2 text-xl font-bold text-ink">
        <Funnel aria-hidden className="size-5" />
        Filters
      </p>
      <p aria-hidden className="mb-2 font-medium text-ink">
        Official Type
      </p>
      {[ALL_TYPES, ...types].map((type) => (
        <label key={type} className="flex min-h-8 items-center gap-2">
          <input
            type="radio"
            name="official-type"
            checked={type === chosen}
            onChange={() => onChoose(type)}
            className="size-4 accent-primary"
          />
          {type}
        </label>
      ))}
    </fieldset>
  );
}

/** Blue for national officials, yellow for all other levels. */
function LevelBadge({ level }: { level: string }) {
  const color = level.startsWith("National") ? "bg-upload text-white" : "bg-badge-yellow text-ink";
  return <p className={`w-fit rounded-full px-3 py-1.5 text-xs/[15px] font-medium ${color}`}>{level}</p>;
}

/** Technical officials have a level, such as National Judge, which fills the side panel. */
function OfficialList({ title, members }: MemberListProps) {
  const [search, setSearch] = useState("");
  const [type, setType] = useState(ALL_TYPES);
  const types = [...new Set(members.flatMap(({ category }) => category ?? []))].sort();
  const ofType = members.filter(({ category }) => type === ALL_TYPES || category === type);
  const found = searchMembers(ofType, search);
  const { shown, pager } = usePages(found, OFFICIALS_PER_PAGE);

  return (
    <Container className="grid items-start gap-[30px] py-[30px] lg:grid-cols-[280px_1fr]">
      <TypeFilter types={types} chosen={type} onChoose={setType} />
      <div>
        <ListHeading title={title} count={found.length}>
          <SearchBox label={`Search ${title.toLowerCase()}`} value={search} onChange={setSearch} />
        </ListHeading>
        {found.length === 0 && <NoData />}
        <ul aria-label={title} className="grid gap-2.5 xl:grid-cols-2">
          {shown.map(({ memberId, fullName, district, category }) => (
            <PersonCard key={memberId} name={fullName}>
              {category && <LevelBadge level={category} />}
              <PersonFact label="Member ID">{memberId}</PersonFact>
              {district && <PersonFact label="District">{district}</PersonFact>}
            </PersonCard>
          ))}
        </ul>
        {pager}
      </div>
    </Container>
  );
}

type PublicMembersPageProps = { title: string; role: keyof PublicMembers };

/** A searchable public list of approved members of one role. */
export function PublicMembersPage({ title, role }: PublicMembersPageProps) {
  const [members, setMembers] = useState<PublicMember[]>([]);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    if (showSamples) return;
    getJson<PublicMembers>("/api/public-members").then(({ data, error }) => {
      setMembers(data?.[role] ?? []);
      setHasFailed(Boolean(error));
    });
  }, [role]);

  if (members.length === 0) return <EmptyPage title={title} hasListFailed={hasFailed} />;
  return (
    <>
      <PageBanner title={title} />
      {role === "technical_official" ? (
        <OfficialList title={title} members={members} />
      ) : (
        <MemberList title={title} members={members} hasCategory={role !== "coach"} />
      )}
    </>
  );
}
