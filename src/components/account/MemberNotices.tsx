import Link from "next/link";
import { statusLabels } from "@/components/account/types";
import type { Membership } from "@/components/account/types";
import { Panel } from "@/components/account/ui";
import { mustPayFirst } from "@/lib/fees";
import { roleLabels, roleSlug } from "@/lib/roles";

function Notice({ membership, hasFee }: { membership: Membership; hasFee: boolean }) {
  const { role, status, rejectReason } = membership;
  const pendingText = mustPayFirst(membership, hasFee)
    ? "Please pay the yearly fee. The association checks your registration after that."
    : "The association is checking your registration. You do not need to do anything.";
  return (
    <li className="py-3 text-sm/[22px] text-body first:pt-0 last:pb-0">
      <p className="font-semibold text-ink">
        {roleLabels[role]}: {statusLabels[status]}
      </p>
      {status === "pending" && pendingText}
      {status === "suspended" && "Please contact the association office."}
      {status === "refused" && "The association did not accept this registration. A fee you paid is returned in full."}
      {rejectReason && <p>Reason: {rejectReason}</p>}
      {status === "rejected" && (
        <Link
          href={`/register/${roleSlug(role)}?add-role`}
          prefetch={false}
          target="_top"
          className="inline-flex min-h-11 items-center font-semibold text-brand-red-dark underline"
        >
          Register again
        </Link>
      )}
    </li>
  );
}

/** Says which of the member's roles are not approved, and what to do about it. */
export function MemberNotices({ memberships, hasFee }: { memberships: Membership[]; hasFee: boolean }) {
  const unsettled = memberships.filter(({ status }) => status !== "active");
  if (unsettled.length === 0) return null;
  return (
    <div className="mb-5 print:hidden">
      <Panel title="Your registrations">
        <ul className="divide-y divide-line">
          {unsettled.map((membership) => (
            <Notice key={membership.id} membership={membership} hasFee={hasFee} />
          ))}
        </ul>
      </Panel>
    </div>
  );
}
