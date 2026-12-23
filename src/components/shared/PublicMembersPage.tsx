"use client";

import { useEffect, useState } from "react";
import { PageBanner } from "@/components/layout/PageBanner";
import { ComingSoon } from "@/components/shared/ComingSoon";
import { Container } from "@/components/ui/Container";
import { getJson } from "@/lib/api";
import { showSamples } from "@/lib/constants";
import type { PublicMember, PublicMembers } from "@/lib/content";

const MAX_SHOWN = 100;

type PublicMembersPageProps = { title: string; role: keyof PublicMembers };

/** A searchable public list of approved members of one role. */
export function PublicMembersPage({ title, role }: PublicMembersPageProps) {
  const [members, setMembers] = useState<PublicMember[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (showSamples) return;
    getJson<PublicMembers>("/api/public-members").then(({ data }) => setMembers(data?.[role] ?? []));
  }, [role]);

  if (members.length === 0) return <ComingSoon title={title} />;
  const query = search.trim().toLowerCase();
  const found = members.filter((member) => {
    return Object.values(member).some((value) => value?.toLowerCase().includes(query));
  });

  return (
    <>
      <PageBanner title={title} />
      <Container className="py-12">
        <input
          type="search"
          aria-label={`Search ${title.toLowerCase()}`}
          placeholder="Name, member ID or district"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="h-11 w-full max-w-md rounded-lg border border-line bg-card px-3 text-base text-ink md:text-sm"
        />
        <p role="status" className="my-4 text-sm text-body">
          {found.length} found
          {found.length > MAX_SHOWN && `. Showing the first ${MAX_SHOWN}, search to find others.`}
        </p>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={title}>
          <table className="w-full min-w-[560px] text-left text-sm/[20px] text-body">
            <thead className="bg-card-gray text-primary">
              <tr>
                {["Member ID", "Name", "District", role === "coach" ? "" : "Category"].filter(Boolean).map((name) => (
                  <th key={name} scope="col" className="p-3 font-semibold">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {found.slice(0, MAX_SHOWN).map((member) => (
                <tr key={member.memberId} className="border-b border-line">
                  <td className="p-3 tabular-nums">{member.memberId}</td>
                  <td className="p-3 font-medium text-ink">{member.fullName}</td>
                  <td className="p-3">{member.district}</td>
                  {role !== "coach" && <td className="p-3">{member.category}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Container>
    </>
  );
}
