"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ActivityPanel } from "@/components/account/ActivityPanel";
import { ChangePassword } from "@/components/account/ChangePassword";
import { ContentPanel } from "@/components/account/ContentPanel";
import { DistrictsPanel } from "@/components/account/DistrictsPanel";
import { MembersPanel } from "@/components/account/MembersPanel";
import { MemberHome } from "@/components/account/MemberHome";
import { MyEntries } from "@/components/account/MyEntries";
import { MyRoles } from "@/components/account/MyRoles";
import { OfficeOverview } from "@/components/account/OfficeOverview";
import { useMe } from "@/components/account/queries";
import { TabBar } from "@/components/account/TabBar";
import type { Tab } from "@/components/account/TabBar";
import type { Me } from "@/components/account/types";
import { TournamentsPanel } from "@/components/account/TournamentsPanel";
import { ActionButton, Message } from "@/components/account/ui";
import { site } from "@/data/site";
import { postJson } from "@/lib/api";
import type { PublicRole } from "@/lib/registration";
import { roleLabels } from "@/lib/roles";

const HOME = "Home";
const MEMBERS = "Members";

type OfficeActions = {
  /** The role whose list is open, or empty for all. */
  role: PublicRole | "";
  openRole: (role: PublicRole) => void;
  openTab: (name: string) => void;
};

/** The tabs of an admin or a district officer. The server checks every action again. */
function listOfficeTabs(me: Me, { role, openRole, openTab }: OfficeActions) {
  const isAdmin = me.roles.includes("admin");
  const tabs: Tab[] = [
    {
      name: HOME,
      content: <OfficeOverview onOpenRole={openRole} onOpenTournaments={() => openTab("Tournaments")} />,
    },
    { name: MEMBERS, content: <MembersPanel key={role} isAdmin={isAdmin} firstRole={role} /> },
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
  const [tabName, setTabName] = useState(HOME);
  const [role, setRole] = useState<PublicRole | "">("");

  function openTab(name: string) {
    setTabName(name);
    // The tab itself shows everyone. Only a tile chooses a role.
    setRole("");
  }
  function openRole(chosen: PublicRole) {
    setTabName(MEMBERS);
    setRole(chosen);
  }

  const tabs = listOfficeTabs(me, { role, openRole, openTab });
  return (
    <>
      <TabBar label="Account" tabs={tabs} currentName={tabName} onChoose={openTab} />
      {tabs.find(({ name }) => name === tabName)?.content}
    </>
  );
}

export function AccountView() {
  const { data: me, error: loadError } = useMe();
  const [logOutError, setLogOutError] = useState("");
  const error = loadError ? "Could not load your account. Please refresh the page." : logOutError;

  async function logOut() {
    const result = await postJson("/api/logout");
    if (result.data) window.location.replace("/login");
    else setLogOutError("You are still logged in. Please try to log out again.");
  }

  const isOffice = me?.roles.some((role) => role === "admin" || role === "district_association");

  return (
    <>
      <header className="border-b border-line bg-card print:hidden">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 py-3">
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
      <div className="mx-auto max-w-[1280px] px-4 py-6">
        {error && <Message text={error} isError />}
        {!me && !error && <p className="text-sm text-body">Loading your account...</p>}
        {me && (isOffice ? <OfficeHome me={me} /> : <MemberHome me={me} />)}
      </div>
    </>
  );
}
