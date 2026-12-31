"use client";

import { useState } from "react";
import { showAnswer } from "@/components/account/answers";
import { CardDownloads } from "@/components/account/CardDownloads";
import { EditPhotoAndCategory } from "@/components/account/EditPhotoAndCategory";
import { FeeBox } from "@/components/account/FeeBox";
import { InfoBox, InfoRows } from "@/components/account/InfoBox";
import type { Row } from "@/components/account/InfoBox";
import { MemberCard } from "@/components/account/MemberCard";
import { fileUrl, hasCard } from "@/components/account/types";
import type { Member } from "@/components/account/types";
import { ActionButton, Message } from "@/components/account/ui";
import { mustPayFirst } from "@/lib/fees";
import { isFile, listFields } from "@/lib/registration";
import { cn } from "@/lib/utils";
import type { Field, PublicRole } from "@/lib/registration";

/** Answers that have a box of their own. All others are in "Details". */
const ownBoxes: Record<string, string[]> = {
  "Address": [
    "street", "landmark", "city", "homeDistrict", "state", "pin", "isPermanent", "permanentAddress",
  ],
  "Parent or Guardian": ["guardianName", "guardianPhone", "guardianEmail"],
  "Educational Qualification": ["education", "isStudying", "school", "standard"],
  "Professional Qualification": ["profession"],
  "Employment": [
    "employment", "employer", "isEmployed", "organisation", "designation", "postingPlace", "joiningDate",
  ],
  "Training": ["trainingPlace", "coachName", "coachPhone", "coachSince"],
  "Coaching": ["events", "certificateType", "certificateYear", "coachingSince", "archerSince"],
  "Performance": ["playerPerformance", "coachPerformance"],
  "Awards and Recognition": ["awards"],
};
const DOCUMENTS = "Uploaded Documents";
const documentNames = ["identityType", "identityLast4", "ageProofType", "residenceProofType", "hasPassport"];

function findBox(field: Field) {
  if (isFile(field) || documentNames.includes(field.name)) return DOCUMENTS;
  const titles = Object.keys(ownBoxes);
  return titles.find((title) => ownBoxes[title].includes(field.name)) ?? "Details";
}

function toRow(member: Member, field: Field): Row {
  if (!isFile(field)) return { label: field.label, value: showAnswer(member, field) };
  const link = member.files.includes(field.name) && (
    <a
      href={fileUrl(member, field.name)}
      target="_blank"
      rel="noreferrer"
      className="-my-1 inline-block py-1 font-medium text-primary underline"
    >
      View<span className="sr-only"> {field.label}</span>
    </a>
  );
  return { label: field.label, value: link };
}

function listBoxes(member: Member) {
  const fields = listFields(member.role as PublicRole);
  const titles = ["Details", ...Object.keys(ownBoxes), DOCUMENTS];
  const boxes = titles.map((title) => {
    const answers = fields.filter((field) => findBox(field) === title).map((field) => toRow(member, field));
    const isFirst = title === "Details";
    const account = [{ label: "Name", value: member.fullName }, { label: "Email", value: member.email }];
    return { title, rows: isFirst ? [...account, ...answers] : answers };
  });
  return boxes.filter(({ rows }) => rows.some(({ value }) => value));
}

type PersonalDetailsProps = { member: Member; onChanged: () => void };

/** What the member told the association, beside their ID card. */
export function PersonalDetails({ member, onChanged }: PersonalDetailsProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [message, setMessage] = useState("");
  const canEdit = member.role === "archer" && member.status === "active";

  function handleSaved(warning?: string) {
    setMessage(warning ?? "Your changes are saved.");
    onChanged();
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[2fr_minmax(360px,1fr)]">
      <div className="grid min-w-0 gap-5">
        {canEdit && (
          <div className="flex flex-wrap items-center justify-end gap-x-4 print:hidden">
            <Message text={message} />
            <ActionButton look="plain" onClick={() => setIsEditing(true)}>
              Edit Photo &amp; Category
            </ActionButton>
          </div>
        )}
        {listBoxes(member).map(({ title, rows }) => (
          <InfoBox key={title} title={title}>
            <InfoRows rows={rows} />
          </InfoBox>
        ))}
        <p className="text-sm/[22px] text-body print:hidden">
          Something wrong or out of date? Ask the association office to correct it.
        </p>
      </div>
      {/* On a phone, the button to pay must not be below all the details. */}
      <div className={cn("grid min-w-0 gap-4", mustPayFirst(member, member.hasFee) && "max-lg:order-first")}>
        {member.hasFee && ["active", "pending"].includes(member.status) && (
          <FeeBox member={member} onPaid={onChanged} />
        )}
        <div>
          <p className="mb-3 text-sm/[20px] font-medium text-brand-red print:hidden">
            Carry your latest ID card, printed in colour, at every archery event.
          </p>
          <CardDownloads member={member} />
        </div>
        {hasCard(member) ? (
          <MemberCard member={member} />
        ) : (
          <p className="rounded-card border border-line p-5 text-sm/[22px] text-body">
            {member.status === "active"
              ? "Your ID card appears here once the yearly fee is paid."
              : "Your ID card appears here once this role is approved."}
          </p>
        )}
      </div>
      {isEditing && (
        <EditPhotoAndCategory member={member} onSaved={handleSaved} onClose={() => setIsEditing(false)} />
      )}
    </div>
  );
}
