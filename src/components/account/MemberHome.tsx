"use client";

import { useEffect, useState } from "react";
import { ChangePassword } from "@/components/account/ChangePassword";
import { MemberBanner } from "@/components/account/MemberBanner";
import { MemberOverview } from "@/components/account/MemberOverview";
import { MyDetails } from "@/components/account/MyDetails";
import { MyEntries } from "@/components/account/MyEntries";
import { MyRoles } from "@/components/account/MyRoles";
import { TabBar } from "@/components/account/TabBar";
import type { Tab } from "@/components/account/TabBar";
import type { Me, Member } from "@/components/account/types";
import { getJson } from "@/lib/api";
import { entryRoles } from "@/lib/tournaments";

const TOURNAMENTS = "Tournaments";
const enteredRoles: string[] = [...entryRoles];

/** What a member sees after login. Officers and admins have their own tabs in AccountView. */
export function MemberHome({ me }: { me: Me }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [hasFailed, setHasFailed] = useState(false);
  const [tabName, setTabName] = useState("Overview");

  useEffect(() => {
    const requests = me.memberships.map(({ id }) => getJson<Member>(`/api/member?id=${id}`));
    Promise.all(requests).then((results) => {
      setMembers(results.flatMap(({ data }) => data ?? []));
      setHasFailed(results.some(({ error }) => error));
    });
  }, [me]);

  const canBeEntered = me.entries.length > 0 || me.roles.some((role) => enteredRoles.includes(role));
  const tabs: Tab[] = [
    { name: "Overview", content: <MemberOverview me={me} onOpenTournaments={() => setTabName(TOURNAMENTS)} /> },
    ...(canBeEntered ? [{ name: TOURNAMENTS, content: <MyEntries entries={me.entries} /> }] : []),
    { name: "Details", content: <MyDetails members={members} hasFailed={hasFailed} /> },
    {
      name: "Settings",
      content: (
        <div className="grid gap-6">
          <MyRoles me={me} />
          <ChangePassword />
        </div>
      ),
    },
  ];

  return (
    <>
      <MemberBanner me={me} members={members} />
      <TabBar label="Account" tabs={tabs} currentName={tabName} onChoose={setTabName} />
      {tabs.find(({ name }) => name === tabName)?.content}
    </>
  );
}
