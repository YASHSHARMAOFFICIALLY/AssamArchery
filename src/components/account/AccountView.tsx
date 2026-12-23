"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ActivityPanel } from "@/components/account/ActivityPanel";
import { ChangePassword } from "@/components/account/ChangePassword";
import { ContentPanel } from "@/components/account/ContentPanel";
import { DistrictsPanel } from "@/components/account/DistrictsPanel";
import { MembersPanel } from "@/components/account/MembersPanel";
import { MyEntries } from "@/components/account/MyEntries";
import { MyRoles } from "@/components/account/MyRoles";
import type { Me } from "@/components/account/types";
import { TournamentsPanel } from "@/components/account/TournamentsPanel";
import { ActionButton, Message } from "@/components/account/ui";
import { site } from "@/data/site";
import { getJson, postJson } from "@/lib/api";
import { roleLabels } from "@/lib/roles";
import { cn } from "@/lib/utils";

/** The parts of the account page this person may use. The server checks every action again. */
function listTabs(me: Me) {
  const isAdmin = me.roles.includes("admin");
  const isOfficer = isAdmin || me.roles.includes("district_association");
  const tabs = [];
  if (isOfficer) tabs.push({ name: "Members", content: <MembersPanel isAdmin={isAdmin} /> });
  if (isOfficer) tabs.push({ name: "Tournaments", content: <TournamentsPanel isAdmin={isAdmin} /> });
  if (isAdmin) {
    tabs.push({ name: "Website", content: <ContentPanel /> });
    tabs.push({ name: "Districts", content: <DistrictsPanel /> });
    tabs.push({ name: "Activity", content: <ActivityPanel /> });
  }
  tabs.push({
    name: "My account",
    content: (
      <div className="grid gap-6">
        <MyRoles me={me} />
        {me.entries.length > 0 && <MyEntries entries={me.entries} />}
        <ChangePassword />
      </div>
    ),
  });
  return tabs;
}

export function AccountView() {
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState("");
  const [tabName, setTabName] = useState("");

  useEffect(() => {
    getJson<Me>("/api/me").then((result) => {
      if (result.data) setMe(result.data);
      else setError("Could not load your account. Please refresh the page.");
    });
  }, []);

  async function logOut() {
    const result = await postJson("/api/logout");
    if (result.data) window.location.replace("/login");
    else setError("You are still logged in. Please try to log out again.");
  }

  const tabs = me ? listTabs(me) : [];
  const current = tabs.find((tab) => tab.name === tabName) ?? tabs[0];

  return (
    <>
      <header className="border-b border-line bg-card">
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-3">
            <Image src={site.logo} alt={`${site.name} home`} width={44} height={44} />
            <span className="text-sm/[20px] text-body">
              <span className="block font-semibold text-ink">{me?.fullName}</span>
              {me?.roles.map((role) => roleLabels[role]).join(", ")}
            </span>
          </Link>
          <ActionButton look="plain" onClick={logOut}>
            Log out
          </ActionButton>
        </div>
      </header>
      <div className="mx-auto max-w-[1100px] px-4 py-6">
        <Message text={error} isError />
        {tabs.length > 1 && (
          <nav aria-label="Account" className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
            {tabs.map(({ name }) => (
              <button
                key={name}
                type="button"
                aria-current={name === current.name ? "page" : undefined}
                onClick={() => setTabName(name)}
                className={cn(
                  "min-h-11 shrink-0 border-b-2 px-4 font-heading text-sm font-semibold",
                  name === current.name ? "border-brand-red text-primary" : "border-transparent text-body",
                )}
              >
                {name}
              </button>
            ))}
          </nav>
        )}
        {current?.content}
      </div>
    </>
  );
}
