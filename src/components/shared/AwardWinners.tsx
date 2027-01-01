"use client";

import { NoData } from "@/components/shared/NoData";
import { useFilters } from "@/components/shared/use-filters";
import type { Filter } from "@/components/shared/use-filters";
import { Container } from "@/components/ui/Container";
import type { ContentItem } from "@/lib/content";
import { useContent } from "@/lib/site-content";

const filters: Filter<ContentItem>[] = [
  { label: "Award", read: ({ award }) => award },
  { label: "Award year", read: ({ year }) => year, isNewestFirst: true },
];

const cell = "border border-line px-2 py-2.5 md:px-4";

/** Everyone who received an award, the latest first. */
export function AwardWinners() {
  const { visible, controls } = useFilters(useContent().awardees, filters);
  if (visible.length === 0 && !controls) return null;
  return (
    <Container className="pt-[30px]">
      {controls && <div className="mb-5">{controls}</div>}
      <h2 className="mb-5 rounded-lg bg-unit-head px-4 py-3 text-center font-heading text-[15px]/[23px] font-semibold text-white">
        Award winners
      </h2>
      <table className="w-full table-fixed text-left text-sm/[20px] text-body">
        <thead className="bg-card-gray text-ink">
          <tr>
            <th scope="col" className={`${cell} w-20 font-semibold`}>Year</th>
            <th scope="col" className={`${cell} font-semibold`}>Name</th>
            <th scope="col" className={`${cell} font-semibold`}>Award</th>
          </tr>
        </thead>
        <tbody>
          {visible.map(({ id, name, award, year }) => (
            <tr key={id}>
              <td className={`${cell} tabular-nums`}>{year}</td>
              <td className={`${cell} font-medium wrap-anywhere text-ink`}>{name}</td>
              <td className={`${cell} wrap-anywhere`}>{award}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {visible.length === 0 && <NoData />}
    </Container>
  );
}
