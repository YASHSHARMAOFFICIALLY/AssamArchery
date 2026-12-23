"use client";

import { useEffect, useState } from "react";
import { DownloadMembers } from "@/components/account/DownloadMembers";
import { MemberItem } from "@/components/account/MemberItem";
import { statusLabels } from "@/components/account/types";
import type { MemberRow } from "@/components/account/types";
import { ActionButton, Message, Panel } from "@/components/account/ui";
import { getJson } from "@/lib/api";
import { publicRoles, roleLabels } from "@/lib/roles";

type MemberList = { members: MemberRow[]; total: number; pageSize: number };

const controlStyle = "h-11 rounded-lg border border-line bg-card px-3 text-base text-ink md:text-sm";

/** Registrations and members. The server limits district officers to their own district. */
export function MembersPanel({ isAdmin }: { isAdmin: boolean }) {
  const [filter, setFilter] = useState({ status: "pending", role: "", search: "", page: 1 });
  const [list, setList] = useState<MemberList | null>(null);
  const [message, setMessage] = useState({ text: "", isError: false });

  useEffect(() => {
    let isCurrent = true;
    const query = new URLSearchParams({ ...filter, page: String(filter.page) });
    // Waits until typing stops, so each letter does not start a search.
    const timer = setTimeout(async () => {
      const { data, error } = await getJson<MemberList>(`/api/members?${query}`);
      if (!isCurrent) return;
      const isPastLastPage = data?.members.length === 0 && filter.page > 1;
      if (isPastLastPage) setFilter({ ...filter, page: filter.page - 1 });
      else if (data) setList(data);
      else setMessage({ text: error ?? "", isError: true });
    }, 300);
    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [filter]);

  const change = (part: Partial<typeof filter>) => setFilter({ ...filter, page: 1, ...part });
  const pages = list ? Math.max(1, Math.ceil(list.total / list.pageSize)) : 1;

  function handleDecided(text: string) {
    setMessage({ text, isError: false });
    setFilter({ ...filter });
  }

  return (
    <Panel
      title="Registrations and members"
      note="Email addresses are not checked automatically. Contact the person before you approve them."
    >
      <div className="flex flex-wrap gap-3">
        <select
          aria-label="Status"
          value={filter.status}
          onChange={(event) => change({ status: event.target.value })}
          className={controlStyle}
        >
          {Object.entries(statusLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label="Role"
          value={filter.role}
          onChange={(event) => change({ role: event.target.value })}
          className={controlStyle}
        >
          <option value="">All roles</option>
          {publicRoles.map((role) => (
            <option key={role} value={role}>
              {roleLabels[role]}
            </option>
          ))}
        </select>
        <input
          type="search"
          aria-label="Search members"
          placeholder="Name, email or member ID"
          value={filter.search}
          onChange={(event) => change({ search: event.target.value })}
          className={`${controlStyle} min-w-0 flex-1 basis-52`}
        />
      </div>
      <Message {...message} />
      {list && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-body">{list.total === 0 ? "Nobody here." : `${list.total} found`}</p>
            {list.total > 0 && <DownloadMembers filter={filter} onMessage={setMessage} />}
          </div>
          <ul className="divide-y divide-line">
            {list.members.map((row) => (
              <MemberItem key={row.id} row={row} isAdmin={isAdmin} onDecided={handleDecided} />
            ))}
          </ul>
          {pages > 1 && (
            <div className="mt-4 flex items-center gap-3 text-sm text-body">
              <ActionButton look="plain" disabled={filter.page <= 1} onClick={() => change({ page: filter.page - 1 })}>
                Previous
              </ActionButton>
              Page {filter.page} of {pages}
              <ActionButton
                look="plain"
                disabled={filter.page >= pages}
                onClick={() => change({ page: filter.page + 1 })}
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
