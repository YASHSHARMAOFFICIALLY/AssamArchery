"use client";

import { useServerData } from "@/components/account/queries";
import { Message, Panel } from "@/components/account/ui";

type Activity = { id: string; action: string; subject: string; by: string; createdAt: string };

const timeFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

/** What admins, district officers and members did, the newest first. */
export function ActivityPanel() {
  const { data, error } = useServerData<{ activity: Activity[] }>("/api/activity");
  const activity = data?.activity;

  return (
    <Panel title="Activity" note="The last 100 changes made by admins, district officers and members.">
      <Message text={error} isError />
      {activity?.length === 0 && <p className="text-sm text-body">Nothing has been changed yet.</p>}
      <ul className="divide-y divide-line">
        {activity?.map(({ id, action, subject, by, createdAt }) => (
          <li key={id} className="py-3 text-sm/[22px]">
            <p className="wrap-anywhere text-ink">
              <span className="font-semibold">{action}</span>: {subject}
            </p>
            <p className="text-body">
              {by}, {timeFormat.format(new Date(createdAt))}
            </p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
