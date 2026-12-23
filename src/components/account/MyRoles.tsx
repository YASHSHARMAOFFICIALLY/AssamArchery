import Link from "next/link";
import { Panel } from "@/components/account/ui";
import { statusLabels } from "@/components/account/types";
import type { Me } from "@/components/account/types";
import { publicRoles, roleLabels } from "@/lib/roles";

const linkStyle = "inline-flex min-h-10 items-center font-semibold text-primary underline";

/** The signed-in person's roles, with their member number and ID card. */
export function MyRoles({ me }: { me: Me }) {
  const isOffice = me.roles.includes("admin") || me.roles.includes("district_association");
  const canAddRole = me.memberships.length < publicRoles.length && !isOffice;

  return (
    <Panel title="My roles">
      <ul className="divide-y divide-line">
        {me.memberships.map((membership) => (
          <li key={membership.id} className="py-3 text-sm/[22px] text-body">
            <p className="font-heading text-base font-semibold text-ink">
              {roleLabels[membership.role]}
              {membership.district && ` (${membership.district})`}
            </p>
            <p>{statusLabels[membership.status]}</p>
            {membership.memberId && <p>Member ID: {membership.memberId}</p>}
            {membership.rejectReason && <p>Reason: {membership.rejectReason}</p>}
            {membership.status === "active" && membership.memberId && (
              <a href={`/account/card?id=${membership.id}`} className={linkStyle}>
                Open ID card
              </a>
            )}
          </li>
        ))}
      </ul>
      {canAddRole && (
        <Link href="/register?add-role" prefetch={false} className={linkStyle}>
          Add another role, or correct a rejected one
        </Link>
      )}
    </Panel>
  );
}
