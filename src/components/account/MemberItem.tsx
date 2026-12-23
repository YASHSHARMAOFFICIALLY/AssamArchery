"use client";

import { useState } from "react";
import { ConfirmButton } from "@/components/account/ConfirmButton";
import { MemberDetails } from "@/components/account/MemberDetails";
import type { Member, MemberRow, Status } from "@/components/account/types";
import { ActionButton, Message } from "@/components/account/ui";
import { getJson, postJson } from "@/lib/api";
import { roleLabels } from "@/lib/roles";
import { formatDate } from "@/lib/utils";

type MemberItemProps = {
  row: MemberRow;
  canResetPassword: boolean;
  onDecided: (text: string) => void;
};

const doneWords: Partial<Record<Status, string>> = {
  active: "approved",
  rejected: "sent back",
  suspended: "suspended",
};

/** One person in the member list. Opens to show the full application and the decisions. */
export function MemberItem({ row, canResetPassword, onDecided }: MemberItemProps) {
  const [member, setMember] = useState<Member | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function toggle() {
    setIsOpen(!isOpen);
    if (member) return;
    const { data, error: loadError } = await getJson<Member>(`/api/member?id=${row.id}`);
    if (data) setMember(data);
    else setError(loadError ?? "");
  }

  async function decide(decision: Status) {
    setIsSaving(true);
    const result = await postJson("/api/members", { id: row.id, decision, reason });
    setIsSaving(false);
    if (result.error) setError(result.error);
    else onDecided(`${row.fullName} was ${doneWords[decision]}.`);
  }

  async function resetPassword() {
    if (!member) return;
    const { data, error: resetError } = await postJson<{ password: string }>("/api/member/password", {
      userId: member.userId,
    });
    setNewPassword(data?.password ?? "");
    setError(resetError ?? "");
  }

  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 text-sm/[22px] text-body">
          <p className="font-semibold wrap-anywhere text-ink">{row.fullName}</p>
          <p className="wrap-anywhere">{row.email}</p>
          <p>
            {[roleLabels[row.role], row.district, row.memberId, formatDate(row.createdAt)].filter(Boolean).join(", ")}
          </p>
        </div>
        <ActionButton
          look="plain"
          aria-expanded={isOpen}
          aria-label={`${isOpen ? "Close" : "Open"} ${row.fullName}`}
          onClick={toggle}
        >
          {isOpen ? "Close" : "Open"}
        </ActionButton>
      </div>
      {isOpen && (
        <div className="mt-4 rounded-card bg-card-gray p-4">
          {member && (
            <>
              <MemberDetails member={member} />
              {member.rejectReason && <p className="mt-3 text-sm text-body">Reason given: {member.rejectReason}</p>}
              {row.status !== "rejected" && (
                <label className="mt-4 block text-sm font-medium text-ink">
                  Reason (needed to send back; the person will see it)
                  <input
                    value={reason}
                    maxLength={300}
                    onChange={(event) => setReason(event.target.value)}
                    className="mt-1.5 block h-11 w-full rounded-lg border border-line bg-card px-3 text-base md:text-sm"
                  />
                </label>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {(row.status === "pending" || row.status === "suspended") && (
                  <ActionButton disabled={isSaving} onClick={() => decide("active")}>
                    {row.status === "pending" ? "Approve" : "Activate again"}
                  </ActionButton>
                )}
                {row.status !== "rejected" && (
                  <ActionButton look="danger" disabled={isSaving} onClick={() => decide("rejected")}>
                    {row.status === "pending" ? "Reject" : "Send back for correction"}
                  </ActionButton>
                )}
                {row.status === "active" && (
                  <ActionButton look="danger" disabled={isSaving} onClick={() => decide("suspended")}>
                    Suspend
                  </ActionButton>
                )}
                {canResetPassword && (
                  <ConfirmButton
                    label="Reset password"
                    confirmLabel="Yes, reset"
                    subject={`of ${row.fullName}`}
                    onConfirm={resetPassword}
                  />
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
          <Message text={error} isError />
        </div>
      )}
    </li>
  );
}
