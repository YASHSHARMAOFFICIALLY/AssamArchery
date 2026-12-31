"use client";

import { useState } from "react";
import { DownloadMembers } from "@/components/account/DownloadMembers";
import { MemberItem } from "@/components/account/MemberItem";
import { useDebounced, useRefresh, useServerData } from "@/components/account/queries";
import { TabBar } from "@/components/account/TabBar";
import type { MemberRow } from "@/components/account/types";
import { ActionButton, Message, Panel } from "@/components/account/ui";
import { listCategories } from "@/lib/registration";
import type { PublicRole } from "@/lib/registration";
import { publicRoles, roleLabels } from "@/lib/roles";

type MemberList = {
  members: MemberRow[];
  total: number;
  /** The page that was sent. It is an earlier one when the list has become shorter. */
  page: number;
  pageSize: number;
};

const lists = [
  { name: "latest", label: "Latest" },
  { name: "active", label: "Affiliated" },
  { name: "rejected", label: "Sent back" },
  { name: "pending", label: "Pending" },
  { name: "suspended", label: "Suspended" },
  { name: "refused", label: "Rejected" },
];
/** With a yearly fee, new people who have not paid are apart: the office cannot decide about them yet. */
const feeLists = [
  ...lists.flatMap((list) => (list.name === "pending" ? [
    { name: "ready", label: "Ready to check" },
    { name: "first-fee", label: "New, fee not paid" },
  ] : [list])),
  { name: "unpaid", label: "Fee due" },
];

const genders = ["Male", "Female", "Other"];
const noFilter = { gender: "", category: "", search: "" };
const controlStyle = "h-11 rounded-lg border border-line bg-card px-3 text-base text-ink md:text-sm";

type ChoiceProps = {
  label: string;
  /** Stands for "no filter". */
  allLabel: string;
  value: string;
  options: readonly string[];
  labels?: Record<string, string>;
  onChange: (value: string) => void;
};

function Choice({ label, allLabel, value, options, labels, onChange }: ChoiceProps) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={controlStyle}
    >
      <option value="">{allLabel}</option>
      {options.map((option) => (
        <option key={option} value={option}>
          {labels?.[option] ?? option}
        </option>
      ))}
    </select>
  );
}

type MembersPanelProps = {
  isAdmin: boolean;
  hasFee: boolean;
  /** Empty for all roles. */
  firstRole: PublicRole | "";
};

/** Registrations and members. The server limits district officers to their own district. */
export function MembersPanel({ isAdmin, hasFee, firstRole }: MembersPanelProps) {
  const [filter, setFilter] = useState({ ...noFilter, status: "latest", role: firstRole, page: 1 });
  const [message, setMessage] = useState({ text: "", isError: false });
  const refresh = useRefresh();

  // Waits until typing stops, so each letter does not start a search.
  const search = useDebounced(filter.search);
  const query = new URLSearchParams({ ...filter, search, page: String(filter.page) });
  const { data: list, error } = useServerData<MemberList>(`/api/members?${query}`, { keepsPrevious: true });

  const change = (part: Partial<typeof filter>) => setFilter({ ...filter, page: 1, ...part });
  const categories = filter.role ? listCategories(filter.role) : [];
  const isFiltered = Boolean(filter.gender || filter.category || filter.search);
  const pages = list ? Math.max(1, Math.ceil(list.total / list.pageSize)) : 1;

  function handleDecided(text: string) {
    setMessage({ text, isError: false });
    refresh();
  }

  return (
    <Panel
      title={filter.role ? `${roleLabels[filter.role]} registrations` : "Registrations and members"}
      note="Email addresses are not checked automatically. Contact the person before you approve them."
    >
      <TabBar
        label="Lists"
        tabs={hasFee ? feeLists : lists}
        currentName={filter.status}
        onChoose={(status) => change({ status })}
      />
      <div className="flex flex-wrap gap-3">
        <Choice
          label="Role"
          allLabel="All roles"
          value={filter.role}
          options={publicRoles}
          labels={roleLabels}
          onChange={(role) => change({ role: role as PublicRole | "", category: "" })}
        />
        <Choice
          label="Gender"
          allLabel="All genders"
          value={filter.gender}
          options={genders}
          onChange={(gender) => change({ gender })}
        />
        {categories.length > 0 && (
          <Choice
            label="Category"
            allLabel="All categories"
            value={filter.category}
            options={categories}
            onChange={(category) => change({ category })}
          />
        )}
        <input
          type="search"
          aria-label="Search members"
          placeholder="Name, email or member ID"
          value={filter.search}
          onChange={(event) => change({ search: event.target.value })}
          className={`${controlStyle} min-w-0 flex-1 basis-52`}
        />
        <ActionButton look="plain" disabled={!isFiltered} onClick={() => change(noFilter)}>
          Clear
        </ActionButton>
      </div>
      <Message text={error || message.text} isError={Boolean(error) || message.isError} />
      {list && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-body">{list.total === 0 ? "Nobody here." : `${list.total} found`}</p>
            {list.total > 0 && <DownloadMembers filter={filter} onMessage={setMessage} />}
          </div>
          <ul className="divide-y divide-line">
            {list.members.map((row) => (
              <MemberItem
                key={row.id}
                row={row}
                isAdmin={isAdmin}
                hasFee={hasFee}
                onDecided={handleDecided}
              />
            ))}
          </ul>
          {pages > 1 && (
            <div className="mt-4 flex items-center gap-3 text-sm text-body">
              <ActionButton look="plain" disabled={list.page <= 1} onClick={() => change({ page: list.page - 1 })}>
                Previous
              </ActionButton>
              Page {list.page} of {pages}
              <ActionButton
                look="plain"
                disabled={list.page >= pages}
                onClick={() => change({ page: list.page + 1 })}
              >
                Next
              </ActionButton>
            </div>
          )}
        </>
      )}
    </Panel>
  );
}
