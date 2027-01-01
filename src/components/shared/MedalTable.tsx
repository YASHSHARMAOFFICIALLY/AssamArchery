"use client";

import { useFilters } from "@/components/shared/use-filters";
import type { Filter } from "@/components/shared/use-filters";
import { Container } from "@/components/ui/Container";
import { useContent } from "@/lib/site-content";
import type { Medals } from "@/lib/types";
import { formatDate } from "@/lib/utils";

const metals = ["gold", "silver", "bronze"] as const;
const numberCell = "border border-line px-1 py-2.5 text-center tabular-nums";
const textCell = "border border-line px-2 py-2.5 md:px-4 text-left";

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
    <tr>
      <th scope="row" className={`${textCell} font-normal`}>
        <span className="block wrap-anywhere text-ink">{event}</span>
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
  const { visible, controls, chosen } = useFilters(useContent().medals, filters);
  if (visible.length === 0) return null;
  const sum = sumMedals(visible);
  return (
    <Container className="pt-[30px]">
      {controls && <div className="mb-5">{controls}</div>}
      <h2 className="mb-5 rounded-lg bg-unit-head px-4 py-3 text-center font-heading text-[15px]/[23px] font-semibold text-white">
        Medals won{chosen.Year && ` (${chosen.Year})`}
      </h2>
      <table className="w-full table-fixed text-sm/[20px] text-body">
        <thead className="bg-card-gray text-ink">
          <tr>
            <th scope="col" className={`${textCell} font-semibold`}>Event Name</th>
            {["Gold", "Silver", "Bronze", "Total"].map((name) => (
              <th key={name} scope="col" className="w-14 border border-line px-1 py-2.5 font-semibold md:w-[130px]">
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
            <th scope="row" className={textCell}>Total</th>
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
