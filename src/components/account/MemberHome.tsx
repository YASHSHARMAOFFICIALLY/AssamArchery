"use client";

import { useState } from "react";
import { ChangePassword } from "@/components/account/ChangePassword";
import { MemberHeader } from "@/components/account/MemberHeader";
import { MemberNotices } from "@/components/account/MemberNotices";
import { MemberOverview } from "@/components/account/MemberOverview";
import { MyEntries } from "@/components/account/MyEntries";
import { PersonalDetails } from "@/components/account/PersonalDetails";
import { useMember, useRefresh } from "@/components/account/queries";
import { RegistrationRecord } from "@/components/account/RegistrationRecord";
import { TabBar } from "@/components/account/TabBar";
import type { Tab } from "@/components/account/TabBar";
import { mustPayFirst } from "@/components/account/types";
import type { Me } from "@/components/account/types";
import { Message } from "@/components/account/ui";
import { publicRoles, roleLabels } from "@/lib/roles";
import { entryRoles } from "@/lib/tournaments";

const TOURNAMENTS = "Tournaments";
const enteredRoles: string[] = [...entryRoles];

/** The roles that have a registration. Admins and district officers have none. */
export function listRegistered({ memberships }: Me) {
  return memberships.filter(({ role }) => publicRoles.some((name) => name === role));
}

/** What a member sees after login. Officers and admins who are also members find it in a tab. */
export function MemberHome({ me }: { me: Me }) {
  const memberships = listRegistered(me);
  // A fee that is due comes first, so whoever just registered sees the button to pay.
  const first = memberships.find((membership) => mustPayFirst(membership, me.hasFee))
    ?? memberships.find(({ status }) => status === "active")
    ?? memberships[0];
  const [currentId, setCurrentId] = useState(first.id);
  const [tabName, setTabName] = useState("Personal Details");
  const { data: member, error } = useMember(currentId);
  const refresh = useRefresh();

  const { role } = memberships.find(({ id }) => id === currentId) ?? first;
  const entries = me.entries.filter((entry) => entry.role === role);
  const canBeEntered = entries.length > 0 || enteredRoles.includes(role);
  const loading = !error && <p className="text-sm text-body">Loading your details...</p>;

  const tabs: Tab[] = [
    {
      name: "Personal Details",
      content: member
        ? <PersonalDetails key={currentId} member={member} onChanged={refresh} />
        : loading,
    },
    {
      name: "Registration Form",
      label: `Registration Form - ${roleLabels[role]}`,
      content: member ? <RegistrationRecord member={member} /> : loading,
    },
    ...(canBeEntered ? [{ name: TOURNAMENTS, content: <MyEntries entries={entries} /> }] : []),
    {
      name: "Overview",
      content: <MemberOverview role={role} entries={entries} onOpenTournaments={() => setTabName(TOURNAMENTS)} />,
    },
    { name: "Settings", content: <ChangePassword /> },
  ];
  // A role without tournaments has no such tab, so switching to it opens the first one.
  const current = tabs.find(({ name }) => name === tabName) ?? tabs[0];

  return (
    <>
      <MemberHeader me={{ ...me, memberships }} currentId={currentId} onChoose={setCurrentId} />
      <MemberNotices memberships={me.memberships} hasFee={me.hasFee} />
      <TabBar label="Membership" tabs={tabs} currentName={current.name} onChoose={setTabName} />
      {error && <Message text="Could not load your details. Please refresh the page." isError />}
      {current.content}
    </>
  );
}
