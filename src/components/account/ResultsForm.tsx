"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { ActionButton, Panel } from "@/components/account/ui";
import { groupByEvent } from "@/lib/results";
import type { SavedResult } from "@/lib/results";
import type { Entry } from "@/lib/tournaments";

type Draft = { place: string; score: string };

const toText = (value: number | null) => (value === null ? "" : String(value));
const toNumber = (text: string) => (text === "" ? null : Number(text));
const readSaved = ({ place, score }: Entry): Draft => ({ place: toText(place), score: toText(score) });

type NumberBoxProps = { label: string; min: number; max: number; value: string; onChange: (value: string) => void };

function NumberBox({ label, min, max, value, onChange }: NumberBoxProps) {
  return (
    <input
      type="number"
      inputMode="numeric"
      aria-label={label}
      placeholder={label.split(" ")[0]}
      min={min}
      max={max}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="h-11 w-24 rounded-lg border border-line bg-card px-3 text-base text-ink tabular-nums md:text-sm"
    />
  );
}

type ResultsFormProps = {
  archers: Entry[];
  isPublic: boolean;
  isBusy: boolean;
  onSave: (results: SavedResult[]) => void;
  onPublish: (isPublic: boolean) => void;
};

/** Places and scores of the archers. Only the ones that were changed are sent. */
export function ResultsForm({ archers, isPublic, isBusy, onSave, onPublish }: ResultsFormProps) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});

  const readShown = (entry: Entry) => drafts[entry.entryId] ?? readSaved(entry);
  const changed = archers.filter((entry) => {
    const { place, score } = readShown(entry);
    // Compared as numbers, so "01" is the same as 1.
    return toNumber(place) !== entry.place || toNumber(score) !== entry.score;
  });
  const hasResults = archers.some(({ place, score }) => place !== null || score !== null);

  function change(entry: Entry, part: Partial<Draft>) {
    setDrafts({ ...drafts, [entry.entryId]: { ...readShown(entry), ...part } });
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const results = changed.map((entry) => {
      const { place, score } = readShown(entry);
      return { entryId: entry.entryId, place: toNumber(place), score: toNumber(score) };
    });
    onSave(results);
  }

  const note = isPublic
    ? "These results are on the website. Changes appear there within a minute."
    : "Only admins see these results until you show them on the website.";
  return (
    <Panel title="Results" note={`${note} Names of people under 18 are never shown there.`}>
      <form method="post" aria-label="Results" onSubmit={handleSubmit}>
        {groupByEvent(archers).map(([title, entries]) => (
          <section key={title} className="mb-5">
            <h3 className="font-heading text-base font-semibold text-primary">{title}</h3>
            <ul className="divide-y divide-line">
              {entries.map((entry) => {
                const { place, score } = readShown(entry);
                return (
                  <li key={entry.entryId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0 text-sm/[22px]">
                      <p className="font-semibold wrap-anywhere text-ink">{entry.fullName}</p>
                      <p className="text-body">{[entry.memberId, entry.district].filter(Boolean).join(", ")}</p>
                    </div>
                    <div className="flex gap-2">
                      <NumberBox
                        label={`Place of ${entry.fullName}`}
                        min={1}
                        max={999}
                        value={place}
                        onChange={(value) => change(entry, { place: value })}
                      />
                      <NumberBox
                        label={`Score of ${entry.fullName}`}
                        min={0}
                        max={9999}
                        value={score}
                        onChange={(value) => change(entry, { score: value })}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <div className="flex flex-wrap gap-2">
          <ActionButton type="submit" disabled={isBusy || changed.length === 0}>
            Save results
          </ActionButton>
          {(hasResults || isPublic) && (
            <ActionButton
              look="plain"
              disabled={isBusy || changed.length > 0}
              onClick={() => onPublish(!isPublic)}
            >
              {isPublic ? "Hide from website" : "Show on website"}
            </ActionButton>
          )}
        </div>
      </form>
    </Panel>
  );
}
