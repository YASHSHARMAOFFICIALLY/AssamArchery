"use client";

import Link from "next/link";
import type { FocusEvent, KeyboardEvent } from "react";
import { statusLabels } from "@/components/account/types";
import type { Me } from "@/components/account/types";
import { Caret } from "@/components/ui/Caret";
import { publicRoles, roleLabels, roleSlug } from "@/lib/roles";
import { cn } from "@/lib/utils";

const boxStyle =
  "relative flex h-[38px] w-full items-center rounded border border-field-line bg-card pr-8 pl-3 text-[15px] text-ink";

function closeWhenLeft(event: FocusEvent<HTMLDetailsElement>) {
  if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
}

function closeOnEscape(event: KeyboardEvent<HTMLDetailsElement>) {
  if (event.key !== "Escape") return;
  event.currentTarget.open = false;
  event.currentTarget.querySelector("summary")?.focus();
}

/** Links and not a select box, because choosing one opens another page. */
function NewRoleMenu({ me }: { me: Me }) {
  const ownRoles = me.memberships.map(({ role }) => role);
  const newRoles = publicRoles.filter((role) => !ownRoles.includes(role));
  if (newRoles.length === 0) return null;
  return (
    <details className="relative md:w-[210px]" onBlur={closeWhenLeft} onKeyDown={closeOnEscape}>
      <summary className={cn(boxStyle, "list-none [&::-webkit-details-marker]:hidden")}>
        <span className="truncate">Select New Role</span>
        <Caret className="absolute right-1.5 size-6" />
      </summary>
      <ul className="absolute z-10 mt-1 w-full min-w-[200px] rounded border border-line bg-card py-1 shadow-menu">
        {newRoles.map((role) => (
          <li key={role}>
            <Link
              href={`/register/${roleSlug(role)}?add-role`}
              prefetch={false}
              target="_top"
              className="flex min-h-11 items-center px-3 text-[15px] text-ink hover:bg-card-gray"
            >
              {roleLabels[role]}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

type MemberHeaderProps = {
  me: Me;
  /** The membership whose page is open. */
  currentId: string;
  onChoose: (id: string) => void;
};

/** Greets the member, and lets them add a role or switch between their own. */
export function MemberHeader({ me, currentId, onChoose }: MemberHeaderProps) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-4 print:hidden">
      <div className="min-w-0">
        <p className="text-[17px]/[25px] text-primary">Welcome</p>
        <h2 className="text-xl/[28px] font-semibold wrap-anywhere text-brand-red">{me.fullName}</h2>
      </div>
      <div className="grid w-full grid-cols-2 gap-[15px] md:flex md:w-auto">
        <NewRoleMenu me={me} />
        <div className="relative md:w-[210px]">
          <select
            aria-label="Your role"
            value={currentId}
            onChange={(event) => onChoose(event.target.value)}
            className={cn(boxStyle, "appearance-none truncate")}
          >
            {me.memberships.map(({ id, role, status }) => (
              <option key={id} value={id}>
                {roleLabels[role]}
                {status !== "active" && ` (${statusLabels[status]})`}
              </option>
            ))}
          </select>
          <Caret className="pointer-events-none absolute top-[7px] right-1.5 size-6" />
        </div>
      </div>
    </header>
  );
}
