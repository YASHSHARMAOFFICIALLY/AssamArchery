"use client";

import { Activity, Trophy } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";
import { useServerData } from "@/components/account/queries";
import { Message } from "@/components/account/ui";
import type { PublicRole } from "@/lib/registration";
import { publicRoles, roleLabels, roleSlug } from "@/lib/roles";

type RoleCount = { role: PublicRole; approved: number; pending: number };
type Summary = { roles: RoleCount[]; tournaments: { total: number; open: number }; problems: number };

type TileProps = {
  title: string;
  icon: ReactNode;
  total: string;
  /** What needs attention, if anything. */
  news: string;
  onOpen: () => void;
};

function Tile({ title, icon, total, news, onOpen }: TileProps) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex h-full w-full items-center gap-4 rounded-card border border-line bg-card p-4 text-left shadow-form transition-colors hover:border-primary"
      >
        <span className="grid size-14 shrink-0 place-items-center">{icon}</span>
        <span className="text-sm/[22px] text-body">
          <span className="block text-base/[24px] font-semibold text-primary">{title}</span>
          <span className="block">{total}</span>
          <span className={news ? "block font-semibold text-brand-red-dark" : "block"}>
            {news || "Nothing new"}
          </span>
        </span>
      </button>
    </li>
  );
}

type OfficeOverviewProps = {
  onOpenRole: (role: PublicRole) => void;
  onOpenTournaments: () => void;
  /** Only for admins. */
  onOpenHealth?: () => void;
};

function describeProblems(count: number) {
  if (count === 0) return "";
  return count === 1 ? "1 problem to look at" : `${count} problems to look at`;
}

/** The first screen of admins and district officers: how many there are, and what waits for them. */
export function OfficeOverview({ onOpenRole, onOpenTournaments, onOpenHealth }: OfficeOverviewProps) {
  const { data, error } = useServerData<Summary>("/api/members/summary");
  if (error) return <Message text={error} isError />;
  if (!data) return <p className="text-sm text-body">Loading...</p>;

  const countOf = (role: PublicRole) => data.roles.find((count) => count.role === role);
  const { total, open } = data.tournaments;
  return (
    <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {publicRoles.map((role) => {
        const { approved = 0, pending = 0 } = countOf(role) ?? {};
        return (
          <Tile
            key={role}
            title={roleLabels[role]}
            icon={<Image src={`/images/roles/${roleSlug(role)}.svg`} alt="" width={52} height={52} />}
            total={`${approved} affiliated`}
            news={pending > 0 ? `${pending} new ${pending === 1 ? "request" : "requests"}` : ""}
            onOpen={() => onOpenRole(role)}
          />
        );
      })}
      <Tile
        title="Tournaments"
        icon={<Trophy aria-hidden strokeWidth={1.25} className="size-12 text-primary" />}
        total={`${total} in total`}
        news={open > 0 ? `${open} open for entries` : ""}
        onOpen={onOpenTournaments}
      />
      {onOpenHealth && (
        <Tile
          title="Website health"
          icon={<Activity aria-hidden strokeWidth={1.25} className="size-12 text-primary" />}
          total="Errors, payments and numbers"
          news={describeProblems(data.problems)}
          onOpen={onOpenHealth}
        />
      )}
    </ul>
  );
}
