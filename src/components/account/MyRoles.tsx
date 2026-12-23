import Link from "next/link";
import { statusLabels } from "@/components/account/types";
import type { Me } from "@/components/account/types";
import { Panel } from "@/components/account/ui";
import { publicRoles, roleLabels } from "@/lib/roles";

/** The signed-in person's roles, and the way to ask for another one. */
export function MyRoles({ me }: { me: Me }) {
  const isOffice = me.roles.includes("admin") || me.roles.includes("district_association");
  const canAddRole = !isOffice && me.memberships.length < publicRoles.length;
  return (
    <Panel title="My roles">
      <ul className="divide-y divide-line text-sm/[22px] text-body">
        {me.memberships.map(({ id, role, status }) => (
          <li key={id} className="flex flex-wrap justify-between gap-x-4 py-2">
            <span className="font-semibold text-ink">{roleLabels[role]}</span>
            {statusLabels[status]}
          </li>
        ))}
      </ul>
      {canAddRole && (
        <Link
          href="/register?add-role"
          prefetch={false}
          className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-field-line px-4 text-sm font-medium text-primary transition-colors hover:border-primary"
        >
          Add another role, or correct a rejected one
        </Link>
      )}
    </Panel>
  );
}
