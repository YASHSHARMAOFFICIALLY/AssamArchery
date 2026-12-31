"use client";

import { User } from "lucide-react";
import { useState } from "react";
import { CardDownloads } from "@/components/account/CardDownloads";
import { ConfirmButton } from "@/components/account/ConfirmButton";
import { FeeBox } from "@/components/account/FeeBox";
import { MemberDecisions } from "@/components/account/MemberDecisions";
import { MemberDetails } from "@/components/account/MemberDetails";
import { MemberEditForm } from "@/components/account/MemberEditForm";
import { useMember } from "@/components/account/queries";
import { fileUrl, statusLabels } from "@/components/account/types";
import type { Member, MemberRow, Status } from "@/components/account/types";
import { ActionButton, Message } from "@/components/account/ui";
import { postJson } from "@/lib/api";
import { mustPayFirst } from "@/lib/fees";
import { roleLabels } from "@/lib/roles";
import { formatDate } from "@/lib/utils";

type MemberItemProps = {
  row: MemberRow;
  isAdmin: boolean;
  hasFee: boolean;
  /** Called after every change, with what happened. */
  onDecided: (text: string) => void;
};

const doneWords: Partial<Record<Status, string>> = {
  active: "approved",
  rejected: "sent back",
  suspended: "suspended",
  refused: "rejected",
};

function RowPhoto({ row }: { row: MemberRow }) {
  const box = "size-14 shrink-0 rounded-[7px] border border-line";
  if (!row.hasPhoto) return <User aria-hidden strokeWidth={1.25} className={`${box} p-2 text-muted`} />;
  // eslint-disable-next-line @next/next/no-img-element -- a private file, not a site image
  return <img src={fileUrl(row, "photo")} alt="" loading="lazy" className={`${box} object-cover`} />;
}

function describeArcher({ archerName, isArcherElsewhere }: Member) {
  if (archerName) return `This member ID belongs to the archer ${archerName}.`;
  if (isArcherElsewhere) return "This member ID belongs to an archer of another district.";
  return "No approved archer has this member ID.";
}

type ApplicationProps = MemberItemProps & { onClose: () => void };

/** The whole registration, and what an officer or admin can do with it. */
function Application({ row, isAdmin, hasFee, onDecided, onClose }: ApplicationProps) {
  const { data: member, error: loadError } = useMember(row.id, { isAlwaysFresh: true });
  const [error, setError] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function send(path: string, body: object, success: string) {
    setIsSaving(true);
    const result = await postJson(path, body);
    setIsSaving(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    onDecided(result.warning ?? success);
    onClose();
  }

  const decide = (decision: Status, reason: string) => {
    const body = { id: row.id, decision, reason, version: member?.version };
    return send("/api/members", body, `${row.fullName} was ${doneWords[decision]}.`);
  };
  const deleteMember = () => {
    return send("/api/member/delete", { id: row.id }, `${row.fullName} was deleted.`);
  };

  function handleSaved(warning?: string) {
    setIsEditing(false);
    onDecided(warning ?? `The details of ${row.fullName} were changed.`);
  }

  async function resetPassword() {
    if (!member) return;
    const result = await postJson<{ password: string }>("/api/member/password", { userId: member.userId });
    setNewPassword(result.data?.password ?? "");
    setError(result.error ?? "");
  }

  return (
    <div className="mt-4 rounded-card bg-card-gray p-4">
      {member && isEditing && (
        <MemberEditForm member={member} onSaved={handleSaved} onCancel={() => setIsEditing(false)} />
      )}
      {member && !isEditing && (
        <>
          <div className="mb-4">
            <CardDownloads member={member} />
          </div>
          <MemberDetails member={member} />
          {member.hasFee && (
            <div className="mt-4 max-w-[460px]">
              <FeeBox member={member} />
            </div>
          )}
          {row.role === "escort_attendant" && (
            <p className="mt-3 text-sm text-ink">{describeArcher(member)}</p>
          )}
          {member.rejectReason && <p className="mt-3 text-sm text-body">Reason given: {member.rejectReason}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <MemberDecisions
              key={member.status}
              member={member}
              isAdmin={isAdmin}
              hasFee={hasFee}
              isSaving={isSaving}
              onDecide={decide}
            />
            {isAdmin && (
              <>
                <ActionButton
                  look="plain"
                  aria-label={`Change details of ${row.fullName}`}
                  onClick={() => setIsEditing(true)}
                >
                  Change details
                </ActionButton>
                <ConfirmButton
                  label="Reset password"
                  confirmLabel="Yes, reset"
                  subject={`of ${row.fullName}`}
                  onConfirm={resetPassword}
                />
                <ConfirmButton
                  label="Delete"
                  confirmLabel="Yes, delete for good"
                  subject={row.fullName}
                  onConfirm={deleteMember}
                />
              </>
            )}
          </div>
          {newPassword && (
            <p className="mt-3 text-sm text-ink">
              New password: <code className="font-semibold select-all">{newPassword}</code>. It is shown only
              once. Give it to {row.fullName} yourself and ask them to change it.
            </p>
          )}
        </>
      )}
      <Message text={error || loadError} isError />
    </div>
  );
}

function describeFirstFee(row: MemberRow) {
  if (row.memberId) return "Approved before";
  return mustPayFirst(row, true) ? "Fee not paid" : "Fee paid";
}

/** One person in the member list. Opens to show the full application and the decisions. */
export function MemberItem({ row, isAdmin, hasFee, onDecided }: MemberItemProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { fullName, email, role, status, memberId, category, district, dob, createdAt } = row;
  const feeText = hasFee && status === "pending" && describeFirstFee(row);
  const facts = [roleLabels[role], category, memberId, district && `${district} district`];
  const dates = [dob && `Born ${formatDate(dob)}`, `Registered ${formatDate(createdAt)}`];

  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <RowPhoto row={row} />
        <div className="min-w-0 flex-1 basis-52 text-sm/[21px] text-body">
          <p className="font-semibold wrap-anywhere text-ink">
            {fullName} <span className="font-normal text-body">({[statusLabels[status], feeText].filter(Boolean).join(", ")})</span>
          </p>
          <p>{facts.filter(Boolean).join(", ")}</p>
          <p>{dates.filter(Boolean).join(", ")}</p>
          <p className="wrap-anywhere">{email}</p>
        </div>
        <ActionButton
          look="plain"
          aria-expanded={isOpen}
          aria-label={`${isOpen ? "Close" : "Open"} ${fullName}`}
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? "Close" : "Open"}
        </ActionButton>
      </div>
      {isOpen && (
        <Application
          row={row}
          isAdmin={isAdmin}
          hasFee={hasFee}
          onDecided={onDecided}
          onClose={() => setIsOpen(false)}
        />
      )}
    </li>
  );
}
