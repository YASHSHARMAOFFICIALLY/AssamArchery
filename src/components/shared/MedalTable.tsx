"use client";

import { useFilters } from "@/components/shared/use-filters";
import type { Filter } from "@/components/shared/use-filters";
import { Container } from "@/components/ui/Container";
import { useContent } from "@/lib/site-content";
import type { Medals } from "@/lib/types";
import { formatDate } from "@/lib/utils";

const metals = ["gold", "silver", "bronze"] as const;
const numberCell = "px-1 py-3 text-center tabular-nums";

const filters: Filter<Medals>[] = [
  { label: "Year", read: ({ date }) => date.slice(0, 4), isNewestFirst: true },
];

const addUp = ({ gold, silver, bronze }: Omit<Medals, "id" | "event" | "date">) => gold + silver + bronze;

function sumMedals(medals: Medals[]) {
  const sum = { gold: 0, silver: 0, bronze: 0 };
  for (const item of medals) {
    for (const metal of metals) sum[metal] += item[metal];
  }
  return sum;
}

function MedalRow({ medals }: { medals: Medals }) {
  const { event, date, location, winners } = medals;
  return (
    <tr className="border-b border-line">
      <th scope="row" className="p-3 text-left font-normal">
        <span className="block font-medium wrap-anywhere text-ink">{event}</span>
        {[location, formatDate(date)].filter(Boolean).join(", ")}
        {winners && (
          <details className="mt-1">
            <summary className="w-fit py-1 font-semibold text-primary">Medal winners</summary>
            <p className="wrap-anywhere whitespace-pre-line">{winners}</p>
          </details>
        )}
      </th>
      {metals.map((metal) => (
        <td key={metal} className={numberCell}>
          {medals[metal]}
        </td>
      ))}
      <td className={`${numberCell} font-semibold text-ink`}>{addUp(medals)}</td>
    </tr>
  );
}

/** Medals won at each competition, with a total. */
export function MedalTable() {
  const { visible, controls } = useFilters(useContent().medals, filters);
  if (visible.length === 0) return null;
  const sum = sumMedals(visible);
  return (
    <Container className="pt-12">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-heading text-xl/[28px] font-bold text-primary">Medals won</h2>
        {controls}
      </div>
      <table className="w-full table-fixed text-sm/[20px] text-body">
        <thead className="bg-card-gray text-primary">
          <tr>
            <th scope="col" className="p-3 text-left font-semibold">Competition</th>
            {["Gold", "Silver", "Bronze", "Total"].map((name) => (
              <th key={name} scope="col" className="w-14 px-1 py-3 font-semibold md:w-22">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visible.map((medals) => (
            <MedalRow key={medals.id} medals={medals} />
          ))}
        </tbody>
        <tfoot className="border-t-2 border-line font-semibold text-ink">
          <tr>
            <th scope="row" className="p-3 text-left">Total</th>
            {metals.map((metal) => (
              <td key={metal} className={numberCell}>
                {sum[metal]}
              </td>
            ))}
            <td className={numberCell}>{addUp(sum)}</td>
          </tr>
        </tfoot>
      </table>
    </Container>
  );
}
