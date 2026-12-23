"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { fileUrl } from "@/components/account/types";
import type { Member } from "@/components/account/types";
import { ActionButton, Message } from "@/components/account/ui";
import { site } from "@/data/site";
import { getJson } from "@/lib/api";
import { roleLabels } from "@/lib/roles";
import { formatDate } from "@/lib/utils";

function listLines({ details, district, memberSince }: Member) {
  const lines = [
    ["Date of birth", typeof details.dob === "string" && formatDate(details.dob)],
    ["District", district],
    ["Category", details.playingCategory ?? details.level ?? details.function],
    ["Member since", memberSince && formatDate(memberSince)],
  ];
  return lines.filter(([, value]) => value);
}

/** A printable membership card. */
export function MemberCard() {
  const [member, setMember] = useState<Member | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id") ?? "";
    getJson<Member>(`/api/member?id=${encodeURIComponent(id)}`).then(({ data }) => {
      if (data?.status === "active" && data.memberId) setMember(data);
      else setError("This ID card is not available.");
    });
  }, []);

  return (
    <div className="w-full max-w-[420px]">
      {member && (
        <article className="overflow-hidden rounded-card border border-line bg-card shadow-box print-exact">
          <div className="flex items-center gap-3 bg-navy px-4 py-3 text-white">
            <Image src={site.logo} alt="" width={48} height={48} />
            <p className="font-heading text-base/[22px] font-semibold">{site.name}</p>
          </div>
          <div className="flex gap-4 p-4">
            {member.files.includes("photo") && (
              // eslint-disable-next-line @next/next/no-img-element -- a private file, not a site image
              <img
                src={fileUrl(member.id, "photo")}
                alt={member.fullName}
                className="h-32 w-26 shrink-0 rounded-md border border-line object-cover"
              />
            )}
            <div className="min-w-0 text-sm/[21px] text-body">
              <p className="font-heading text-lg/[24px] font-bold wrap-anywhere text-ink">{member.fullName}</p>
              <p className="font-semibold text-brand-red-dark">{roleLabels[member.role]}</p>
              <p className="font-semibold text-primary">{member.memberId}</p>
              {listLines(member).map(([label, value]) => (
                <p key={String(label)}>
                  {label}: <span className="text-ink">{value}</span>
                </p>
              ))}
            </div>
          </div>
          <p className="border-t border-line px-4 py-2 text-xs/[18px] text-body">{site.address}</p>
        </article>
      )}
      <Message text={error} isError />
      <div className="mt-3 flex items-center gap-4 print:hidden">
        {member && <ActionButton onClick={() => window.print()}>Print or save as PDF</ActionButton>}
        <Link href="/account" prefetch={false} className="font-heading text-sm font-semibold text-primary underline">
          Back to my account
        </Link>
      </div>
    </div>
  );
}
