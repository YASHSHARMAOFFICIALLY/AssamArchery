"use client";

import { useState } from "react";
import { statusLabels } from "@/components/account/types";
import type { MemberRow } from "@/components/account/types";
import { ActionButton } from "@/components/account/ui";
import { postJson } from "@/lib/api";
import { downloadCsv } from "@/lib/csv";
import { readDay } from "@/lib/fees";
import type { PublicRole } from "@/lib/registration";
import { roleLabels } from "@/lib/roles";

type MemberDetail = Pick<MemberRow, "fullName" | "role" | "status"> & Record<string, string | null>;

const columns = {
  memberId: "Member ID",
  fullName: "Name",
  role: "Role",
  status: "Status",
  district: "District",
  email: "Email",
  phone: "Phone",
  dob: "Date of birth",
  gender: "Gender",
  playingCategory: "Playing category",
  nsrsId: "NSRS ID",
  aaiId: "AAI ID",
  fatherName: "Father's name",
  guardianName: "Guardian",
  guardianPhone: "Guardian's phone",
  registeredOn: "Registered on",
  memberSince: "Member since",
  paidUntil: "Fee paid up to",
};

function toRow(member: MemberDetail) {
  const shown: Record<string, string | null> = {
    ...member,
    role: roleLabels[member.role],
    status: statusLabels[member.status],
  };
  return Object.keys(columns).map((name) => shown[name] ?? "");
}

/** For example "Archer list 2026-12-27", so files of different roles and days are easy to tell apart. */
function nameFile(role: PublicRole | "") {
  const people = role ? roleLabels[role] : "Member";
  return `${people} list ${readDay()}`;
}

type DownloadMembersProps = {
  filter: { status: string; role: PublicRole | ""; search: string; gender: string; category: string };
  onMessage: (message: { text: string; isError: boolean }) => void;
};

/** Saves everyone who fits the filter, on all pages, as a file for Excel. */
export function DownloadMembers({ filter, onMessage }: DownloadMembersProps) {
  const [isBusy, setIsBusy] = useState(false);

  async function handleDownload() {
    setIsBusy(true);
    const { data, error } = await postJson<{ members: MemberDetail[] }>("/api/members/download", filter);
    setIsBusy(false);
    if (error !== undefined) {
      onMessage({ text: error, isError: true });
      return;
    }
    const rows = data.members.map(toRow);
    downloadCsv(nameFile(filter.role), [Object.values(columns), ...rows]);
    onMessage({ text: "Saved. The file has private details, so keep it safe.", isError: false });
  }

  return (
    <ActionButton look="plain" disabled={isBusy} onClick={handleDownload}>
      Download list for Excel
    </ActionButton>
  );
}
