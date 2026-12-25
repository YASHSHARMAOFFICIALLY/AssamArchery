import { statusLabels } from "@/components/account/types";
import type { Me } from "@/components/account/types";
import { Panel } from "@/components/account/ui";
import { roleLabels } from "@/lib/roles";

/** The roles of an admin or officer. */
export function MyRoles({ me }: { me: Me }) {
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
    </Panel>
  );
}
