"use client";

import { FunnelX } from "lucide-react";
import { useState } from "react";
import { Select } from "@/components/ui/Select";

export type Filter<Item> = {
  label: string;
  read: (item: Item) => string | null | undefined;
  /** For years: the newest choice first. */
  isNewestFirst?: boolean;
};

function listChoices<Item>(items: Item[], { read, isNewestFirst }: Filter<Item>) {
  const values = items.map(read).filter((value): value is string => Boolean(value));
  const choices = [...new Set(values)].sort();
  return isNewestFirst ? choices.reverse() : choices;
}

/** Selects that narrow a list. A filter appears only when there is something to choose. */
export function useFilters<Item>(items: Item[], filters: Filter<Item>[]) {
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const visible = items.filter((item) => {
    return filters.every(({ label, read }) => !chosen[label] || read(item) === chosen[label]);
  });
  const selects = filters
    .map((filter) => ({ label: filter.label, choices: listChoices(items, filter) }))
    .filter(({ choices }) => choices.length > 1);
  const isFiltered = Object.values(chosen).some(Boolean);
  const clear = () => setChosen({});

  const controls = selects.length > 0 && (
    <div className="flex flex-col items-end justify-end gap-3 sm:flex-row sm:flex-wrap sm:items-center">
      {selects.map(({ label, choices }) => {
        const all = `Select ${label}`;
        return (
          <Select
            key={label}
            label={label}
            value={chosen[label] || all}
            options={[all, ...choices]}
            onChange={(value) => setChosen({ ...chosen, [label]: value === all ? "" : value })}
          />
        );
      })}
      {isFiltered && (
        <button
          type="button"
          aria-label="Clear filters"
          onClick={clear}
          className="grid h-[39px] w-[42px] place-items-center rounded-md bg-brand-red text-white hover:bg-brand-red-dark"
        >
          <FunnelX aria-hidden className="size-5" />
        </button>
      )}
    </div>
  );
  return { visible, controls, chosen };
}
