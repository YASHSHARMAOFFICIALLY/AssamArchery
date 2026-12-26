import Link from "next/link";
import { statusLabels } from "@/components/account/types";
import type { Membership } from "@/components/account/types";
import { Panel } from "@/components/account/ui";
import { roleLabels, roleSlug } from "@/lib/roles";

function Notice({ membership }: { membership: Membership }) {
  const { role, status, rejectReason } = membership;
  return (
    <li className="py-3 text-sm/[22px] text-body first:pt-0 last:pb-0">
      <p className="font-semibold text-ink">
        {roleLabels[role]}: {statusLabels[status]}
      </p>
      {status === "pending" && "The association is checking your registration. You do not need to do anything."}
      {status === "suspended" && "Please contact the association office."}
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
export function MemberNotices({ memberships }: { memberships: Membership[] }) {
  const unsettled = memberships.filter(({ status }) => status !== "active");
  if (unsettled.length === 0) return null;
  return (
    <div className="mb-5 print:hidden">
      <Panel title="Your registrations">
        <ul className="divide-y divide-line">
          {unsettled.map((membership) => (
            <Notice key={membership.id} membership={membership} />
          ))}
        </ul>
      </Panel>
    </div>
  );
}
