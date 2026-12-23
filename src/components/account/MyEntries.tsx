import type { OwnEntry } from "@/components/account/types";
import { Panel } from "@/components/account/ui";
import { describeResult } from "@/lib/results";
import { formatDate } from "@/lib/utils";

/** Tournaments the signed-in person is entered in. */
export function MyEntries({ entries }: { entries: OwnEntry[] }) {
  return (
    <Panel title="My tournaments">
      <ul className="divide-y divide-line">
        {entries.map(({ id, name, venue, startDate, place, score }) => (
          <li key={id} className="py-3 text-sm/[22px] text-body">
            <p className="font-semibold text-ink">{name}</p>
            {formatDate(startDate)}, {venue}
            <p className="font-semibold text-primary">{describeResult({ place, score })}</p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
