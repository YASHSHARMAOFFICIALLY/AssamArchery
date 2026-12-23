"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ActivityPanel } from "@/components/account/ActivityPanel";
import { ChangePassword } from "@/components/account/ChangePassword";
import { ContentPanel } from "@/components/account/ContentPanel";
import { DistrictsPanel } from "@/components/account/DistrictsPanel";
import { MembersPanel } from "@/components/account/MembersPanel";
import { MemberHome } from "@/components/account/MemberHome";
import { MyEntries } from "@/components/account/MyEntries";
import { MyRoles } from "@/components/account/MyRoles";
import { TabBar } from "@/components/account/TabBar";
import type { Tab } from "@/components/account/TabBar";
import type { Me } from "@/components/account/types";
import { TournamentsPanel } from "@/components/account/TournamentsPanel";
import { ActionButton, Message } from "@/components/account/ui";
import { site } from "@/data/site";
import { getJson, postJson } from "@/lib/api";
import { roleLabels } from "@/lib/roles";

/** The tabs of an admin or a district officer. The server checks every action again. */
function listOfficeTabs(me: Me) {
  const isAdmin = me.roles.includes("admin");
  const tabs: Tab[] = [
    { name: "Members", content: <MembersPanel isAdmin={isAdmin} /> },
    { name: "Tournaments", content: <TournamentsPanel isAdmin={isAdmin} /> },
  ];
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

function OfficeHome({ me }: { me: Me }) {
  const [tabName, setTabName] = useState("Members");
  const tabs = listOfficeTabs(me);
  return (
    <>
      <TabBar label="Account" tabs={tabs} currentName={tabName} onChoose={setTabName} />
      {tabs.find(({ name }) => name === tabName)?.content}
    </>
  );
}

export function AccountView() {
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState("");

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

  const isOffice = me?.roles.some((role) => role === "admin" || role === "district_association");

  return (
    <>
      <header className="border-b border-line bg-card print:hidden">
        <div className="mx-auto flex max-w-[1100px] items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="flex min-w-0 items-center gap-3">
            <Image src={site.logo} alt={`${site.name} home`} width={44} height={44} className="shrink-0" />
            <span className="text-sm/[20px] text-body">
              <span className="block font-semibold text-ink">{site.name}</span>
              {isOffice && `${me?.fullName}, ${me?.roles.map((role) => roleLabels[role]).join(", ")}`}
            </span>
          </Link>
          <ActionButton look="plain" className="shrink-0" onClick={logOut}>
            Log out
          </ActionButton>
        </div>
      </header>
      <div className="mx-auto max-w-[1100px] px-4 py-6">
        {error && <Message text={error} isError />}
        {!me && !error && <p className="text-sm text-body">Loading your account...</p>}
        {me && (isOffice ? <OfficeHome me={me} /> : <MemberHome me={me} />)}
      </div>
    </>
  );
}
