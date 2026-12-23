import Link from "next/link";
import { ProfileCard } from "@/components/account/ProfileCard";
import { Panel } from "@/components/account/ui";
import type { Me } from "@/components/account/types";
import { publicRoles, roleLabels } from "@/lib/roles";

/** The signed-in person's roles, with everything they registered. */
export function MyRoles({ me }: { me: Me }) {
  const isOffice = me.roles.includes("admin") || me.roles.includes("district_association");
  if (isOffice) {
    return (
      <Panel title="My roles">
        <p className="text-sm text-body">{me.roles.map((role) => roleLabels[role]).join(", ")}</p>
      </Panel>
    );
  }

  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[17px]/[25px] font-medium text-primary">
          Welcome <span className="text-xl/[28px] font-semibold text-brand-red">{me.fullName}</span>
        </h2>
        {me.memberships.length < publicRoles.length && (
          <Link
            href="/register?add-role"
            prefetch={false}
            className="inline-flex min-h-10 items-center rounded-lg border border-field-line px-4 text-sm font-medium text-primary transition-colors hover:border-primary"
          >
            Add another role, or correct a rejected one
          </Link>
        )}
      </div>
      {me.memberships.map((membership) => (
        <ProfileCard key={membership.id} membership={membership} />
      ))}
    </section>
  );
}
