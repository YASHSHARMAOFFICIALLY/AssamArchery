"use client";

import Image from "next/image";
import { showAnswer } from "@/components/account/answers";
import { fileUrl } from "@/components/account/types";
import type { Member } from "@/components/account/types";
import { cardTerms } from "@/data/card-terms";
import { site } from "@/data/site";
import { listFields } from "@/lib/registration";
import type { PublicRole } from "@/lib/registration";
import { roleLabels } from "@/lib/roles";
import { useContent } from "@/lib/site-content";
import { formatDate } from "@/lib/utils";

/** The answer that says what someone does in this role, and its name on the card. */
const roleDetails: Partial<Record<string, { name: string; label: string }>> = {
  archer: { name: "playingCategory", label: "Category" },
  coach: { name: "certificateType", label: "Certificate" },
  team_official: { name: "function", label: "Function" },
  technical_official: { name: "level", label: "Level" },
  executive_member: { name: "post", label: "Post" },
  escort_attendant: { name: "archerMemberId", label: "Archer's member ID" },
};

function listRows(member: Member) {
  const fields = listFields(member.role as PublicRole);
  const read = (name: string) => {
    const field = fields.find((candidate) => candidate.name === name);
    return field && showAnswer(member, field);
  };
  const detail = roleDetails[member.role];
  const validUntil = member.hasFee && member.paidUntil ? formatDate(member.paidUntil) : null;
  const rows = [
    ["Member ID", member.memberId],
    ["Name", member.fullName],
    ["Date of birth", read("dob")],
    [detail?.label, detail && read(detail.name)],
    ["Archer's name", member.archerName],
    ["District association", member.district],
    ["Valid up to", validUntil],
  ];
  return rows.filter(([, value]) => value);
}

const sideStyle =
  "id-card print-exact overflow-hidden rounded-card border-2 border-(--card-edge) bg-card text-ink print:break-inside-avoid";
const stripStyle = "bg-(--card-strip) px-3 py-1.5 text-center text-[15px]/[20px] font-semibold text-(--card-strip-text)";

function CardFront({ member }: { member: Member }) {
  const { address, email } = useContent().contact;
  const { role, files, fullName } = member;
  return (
    <article aria-label="ID card" data-role={role} className={sideStyle}>
      <div className="flex items-center gap-3 border-b border-line p-3">
        <Image src={site.logo} alt="" width={56} height={56} loading="eager" className="shrink-0" />
        <div className="min-w-0 text-xs/[16px] text-body">
          <p className="font-heading text-[15px]/[20px] font-semibold text-primary">{site.name}</p>
          <p>{address}</p>
          <p className="wrap-anywhere">{email}</p>
        </div>
      </div>
      <p className={stripStyle}>ID Card - {roleLabels[role]}</p>
      <div className="flex gap-3 p-3">
        <dl className="grid min-w-0 flex-1 content-start gap-2 text-[13px]/[17px]">
          {listRows(member).map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs/[15px] text-body">{label}</dt>
              <dd className="font-semibold wrap-anywhere">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="w-24 shrink-0">
          {files.includes("photo") && (
            // eslint-disable-next-line @next/next/no-img-element -- a private file, not a site image
            <img
              src={fileUrl(member, "photo")}
              alt={fullName}
              className="h-30 w-24 rounded-md border border-line object-cover"
            />
          )}
          {files.includes("signature") && (
            // eslint-disable-next-line @next/next/no-img-element -- a private file, not a site image
            <img
              src={fileUrl(member, "signature")}
              alt="Signature"
              className="mt-2 h-10 w-24 border-b border-line object-contain"
            />
          )}
        </div>
      </div>
    </article>
  );
}

function CardBack({ member }: { member: Member }) {
  return (
    <article aria-label="Disclaimers" data-role={member.role} className={sideStyle}>
      <p className={stripStyle}>Disclaimers</p>
      <ol className="list-decimal space-y-1.5 p-3 pl-8 text-xs/[17px] text-body">
        {cardTerms.map((term) => (
          <li key={term}>{term}</li>
        ))}
      </ol>
    </article>
  );
}

/** Both sides of the ID card. Each side is printed on a page of its own. */
export function MemberCard({ member }: { member: Member }) {
  return (
    <div className="grid gap-4 print:block print:w-[460px]">
      <CardFront member={member} />
      <div aria-hidden className="hidden break-after-page print:block" />
      <CardBack member={member} />
    </div>
  );
}
