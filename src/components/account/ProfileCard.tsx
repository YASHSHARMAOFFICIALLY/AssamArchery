"use client";

import { useEffect, useState } from "react";
import { MemberDetails } from "@/components/account/MemberDetails";
import { fileUrl, statusLabels } from "@/components/account/types";
import type { Member, Membership } from "@/components/account/types";
import { getJson } from "@/lib/api";
import { roleLabels } from "@/lib/roles";

const linkStyle = "inline-flex min-h-10 items-center text-sm font-semibold text-primary underline";

/** One role of the signed-in person: photo, member number, ID card, and everything they sent. */
export function ProfileCard({ membership }: { membership: Membership }) {
  const { id, role, status, district, memberId, rejectReason } = membership;
  const [member, setMember] = useState<Member | null>(null);

  useEffect(() => {
    getJson<Member>(`/api/member?id=${id}`).then(({ data }) => setMember(data ?? null));
  }, [id]);

  return (
    <article className="rounded-[10px] border border-line bg-card p-[15px] shadow-form">
      <div className="flex flex-wrap items-center gap-[15px]">
        {member?.files.includes("photo") && (
          // eslint-disable-next-line @next/next/no-img-element -- a private file, not a site image
          <img
            src={fileUrl(id, "photo")}
            alt=""
            className="size-[120px] rounded-[10px] border border-line object-cover p-[5px]"
          />
        )}
        <div className="text-sm/[22px] text-body">
          <h3 className="text-[17px]/[25px] font-medium text-primary">
            {roleLabels[role]}
            {district && ` (${district})`}
          </h3>
          <p>{statusLabels[status]}</p>
          {memberId && <p>Member ID: {memberId}</p>}
          {rejectReason && <p>Reason: {rejectReason}</p>}
          {status === "active" && memberId && (
            <a href={`/account/card?id=${id}`} className={linkStyle}>
              Open ID card
            </a>
          )}
        </div>
      </div>
      {member && (
        <div className="mt-4 border-t border-line pt-4">
          <MemberDetails member={member} />
        </div>
      )}
    </article>
  );
}
