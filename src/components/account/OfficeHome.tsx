import dynamic from "next/dynamic";
import { useState } from "react";
import { ActivityPanel } from "@/components/account/ActivityPanel";
import { AdminsPanel } from "@/components/account/AdminsPanel";
import { ChangePassword } from "@/components/account/ChangePassword";
import { ContentPanel } from "@/components/account/ContentPanel";
import { DistrictsPanel } from "@/components/account/DistrictsPanel";
import { listRegistered, MemberHome } from "@/components/account/MemberHome";
import { MembersPanel } from "@/components/account/MembersPanel";
import { MyRoles } from "@/components/account/MyRoles";
import { OfficeOverview } from "@/components/account/OfficeOverview";
import { TabBar } from "@/components/account/TabBar";
import type { Tab } from "@/components/account/TabBar";
import { TournamentsPanel } from "@/components/account/TournamentsPanel";
import type { Me } from "@/components/account/types";
import type { PublicRole } from "@/lib/registration";

// Opened rarely, so it is not part of the first download.
const HealthPanel = dynamic(() => import("@/components/account/HealthPanel").then((file) => file.HealthPanel), {
  // Without it, the whole page would disappear while this part loads.
  loading: () => <p className="text-sm text-body">Loading...</p>,
});

const HOME = "Home";
const MEMBERS = "Members";
const HEALTH = "Health";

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
      content: (
        <OfficeOverview
          onOpenRole={openRole}
          onOpenTournaments={() => openTab("Tournaments")}
          onOpenHealth={isAdmin ? () => openTab(HEALTH) : undefined}
        />
      ),
    },
    {
      name: MEMBERS,
      content: <MembersPanel key={role} isAdmin={isAdmin} hasFee={me.hasFee} firstRole={role} />,
    },
    { name: "Tournaments", content: <TournamentsPanel isAdmin={isAdmin} /> },
  ];
  if (isAdmin) {
    tabs.push({ name: "Website", content: <ContentPanel /> });
    tabs.push({ name: "Districts", content: <DistrictsPanel /> });
    tabs.push({ name: "Admins", content: <AdminsPanel /> });
    tabs.push({ name: "Activity", content: <ActivityPanel /> });
    tabs.push({ name: HEALTH, content: <HealthPanel /> });
  }
  if (listRegistered(me).length > 0) {
    tabs.push({ name: "My membership", content: <MemberHome me={me} /> });
  }
  tabs.push({
    name: "My account",
    content: (
      <div className="grid gap-6">
        <MyRoles me={me} />
        <ChangePassword />
      </div>
    ),
  });
  return tabs;
}

/** What an admin or a district officer sees after login. */
export function OfficeHome({ me }: { me: Me }) {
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
