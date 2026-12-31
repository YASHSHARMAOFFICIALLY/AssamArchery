"use client";

import { useId, useState } from "react";
import type { FormEvent } from "react";
import type { Member, Status } from "@/components/account/types";
import { ActionButton } from "@/components/account/ui";
import { mustPayFirst } from "@/lib/fees";

type Decision = {
  status: Status;
  label: string;
  question: string;
  confirmLabel: string;
  isDanger?: boolean;
  needsReason?: boolean;
};

type Office = { isAdmin: boolean; hasFee: boolean };
type Decided = Pick<Member, "status" | "fullName" | "memberId" | "paidUntil">;

function listDecisions(member: Decided, { isAdmin, hasFee }: Office): Decision[] {
  const { status, fullName, memberId } = member;
  const approve: Decision = {
    status: "active",
    label: status === "pending" ? "Approve" : "Activate again",
    question: `Are you sure you want to ${status === "pending" ? "approve" : "activate"} ${fullName}?`,
    confirmLabel: status === "pending" ? "Yes, approve" : "Yes, activate",
  };
  const sendBack: Decision = {
    status: "rejected",
    label: "Send back for correction",
    question: `What should ${fullName} correct? (The person will see it.${hasFee ? " A paid fee stays valid." : ""})`,
    confirmLabel: "Yes, send back",
    isDanger: true,
    needsReason: true,
  };
  const suspend: Decision = {
    status: "suspended",
    label: "Suspend",
    question: `Are you sure you want to suspend ${fullName}?`,
    confirmLabel: "Yes, suspend",
    isDanger: true,
  };
  const reject: Decision = {
    status: "refused",
    label: hasFee ? "Reject and return the fee" : "Reject",
    question: `Why is ${fullName} rejected for good? (The person will see it. This cannot be undone.)`,
    confirmLabel: "Yes, reject for good",
    isDanger: true,
    needsReason: true,
  };
  // Whoever was approved once can only be suspended: the fee was used.
  const canReject = isAdmin && !memberId;
  if (status === "refused") return [];
  if (status === "active") return [sendBack, suspend];
  if (status === "suspended") return [approve, sendBack];
  const rejections = canReject ? [reject] : [];
  if (status === "rejected") return rejections;
  return mustPayFirst(member, hasFee) ? [sendBack, ...rejections] : [approve, sendBack, ...rejections];
}

type MemberDecisionsProps = Office & {
  /** Loaded when the person was opened. The row of the list may be from before they paid. */
  member: Decided;
  isSaving: boolean;
  onDecide: (status: Status, reason: string) => void;
};

/** Approve, send back, reject or suspend. Every decision is asked again, and saying no needs a reason first. */
export function MemberDecisions({ member, isAdmin, hasFee, isSaving, onDecide }: MemberDecisionsProps) {
  const [asked, setAsked] = useState<Decision | null>(null);
  // The button that was pressed gets the focus back after Cancel.
  const [cancelled, setCancelled] = useState<Status | null>(null);
  const reasonId = useId();

  if (!asked) {
    return (
      <>
        {mustPayFirst(member, hasFee) && (
          <p className="w-full text-sm/[22px] text-ink">You can approve this person once the yearly fee is paid.</p>
        )}
        {listDecisions(member, { isAdmin, hasFee }).map((decision) => (
          <ActionButton
            key={decision.status}
            look={decision.isDanger ? "danger" : "main"}
            disabled={isSaving}
            autoFocus={decision.status === cancelled}
            onClick={() => setAsked(decision)}
          >
            {decision.label}
          </ActionButton>
        ))}
      </>
    );
  }

  function cancel(decision: Decision) {
    setCancelled(decision.status);
    setAsked(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "");
    if (asked) onDecide(asked.status, reason);
  }

  return (
    <form method="post" onSubmit={handleSubmit} className="w-full rounded-[10px] border border-line bg-card p-4">
      {asked.needsReason ? (
        <>
          <label htmlFor={reasonId} className="block text-sm font-medium text-ink">
            {asked.question}
          </label>
          <input
            id={reasonId}
            name="reason"
            maxLength={300}
            required
            autoFocus
            className="mt-1.5 h-11 w-full rounded-lg border border-line bg-card px-3 text-base md:text-sm"
          />
        </>
      ) : (
        <p role="alert" className="text-sm/[22px] font-medium text-ink">
          {asked.question}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <ActionButton
          type="submit"
          look={asked.isDanger ? "danger" : "main"}
          disabled={isSaving}
          autoFocus={!asked.needsReason}
        >
          {asked.confirmLabel}
        </ActionButton>
        <ActionButton look="plain" onClick={() => cancel(asked)}>
          Cancel
        </ActionButton>
      </div>
    </form>
  );
}
