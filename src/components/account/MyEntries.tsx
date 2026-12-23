import type { OwnEntry } from "@/components/account/types";
import { Panel } from "@/components/account/ui";
import { describeResult } from "@/lib/results";
import { roleLabels } from "@/lib/roles";
import { formatDate } from "@/lib/utils";

export function EntryItem({ entry }: { entry: OwnEntry }) {
  const { name, level, venue, startDate, endDate, role, category, notes, isOver, place, score } = entry;
  const days = startDate === endDate ? formatDate(startDate) : `${formatDate(startDate)} to ${formatDate(endDate)}`;
  const result = describeResult({ place, score });
  return (
    <div className="text-sm/[22px] text-body">
      <p className="font-heading text-base/[24px] font-semibold text-primary">{name}</p>
      <p>
        {days}, {venue}
      </p>
      <p>
        {level} level. Entered as {roleLabels[role]}
        {category && ` (${category})`}.
      </p>
      {!isOver && notes && <p className="mt-2 wrap-anywhere whitespace-pre-line text-ink">{notes}</p>}
      {result && <p className="mt-1 font-semibold text-ink">{result}</p>}
      {isOver && !result && <p className="mt-1">No result published.</p>}
    </div>
  );
}

type EntryListProps = { title: string; entries: OwnEntry[]; emptyText: string };

function EntryList({ title, entries, emptyText }: EntryListProps) {
  return (
    <Panel title={title}>
      {entries.length === 0 && <p className="text-sm/[22px] text-body">{emptyText}</p>}
      <ul className="divide-y divide-line">
        {entries.map((entry) => (
          <li key={entry.id} className="py-4 first:pt-0 last:pb-0">
            <EntryItem entry={entry} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** Tournaments the signed-in person is entered in: the next one first, then the latest past one. */
export function MyEntries({ entries }: { entries: OwnEntry[] }) {
  const ahead = entries.filter(({ isOver }) => !isOver).toReversed();
  const past = entries.filter(({ isOver }) => isOver);
  return (
    <div className="grid gap-6">
      <EntryList
        title="Coming up"
        entries={ahead}
        emptyText="You are not entered in a coming tournament. Your district association enters its members."
      />
      <EntryList title="Past tournaments" entries={past} emptyText="Your results appear here after a tournament." />
    </div>
  );
}
