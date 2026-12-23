"use client";

import { useFilters } from "@/components/shared/use-filters";
import type { Filter } from "@/components/shared/use-filters";
import { Container } from "@/components/ui/Container";
import type { ContentItem } from "@/lib/content";
import { useContent } from "@/lib/site-content";

const filters: Filter<ContentItem>[] = [
  { label: "Award", read: ({ award }) => award },
  { label: "Award year", read: ({ year }) => year, isNewestFirst: true },
];

/** Everyone who received an award, the latest first. */
export function AwardWinners() {
  const { visible, controls } = useFilters(useContent().awardees, filters);
  if (visible.length === 0 && !controls) return null;
  return (
    <Container className="pt-12">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-heading text-xl/[28px] font-bold text-primary">Award winners</h2>
        {controls}
      </div>
      <table className="w-full table-fixed text-left text-sm/[20px] text-body">
        <thead className="bg-card-gray text-primary">
          <tr>
            <th scope="col" className="w-20 p-3 font-semibold">Year</th>
            <th scope="col" className="p-3 font-semibold">Name</th>
            <th scope="col" className="p-3 font-semibold">Award</th>
          </tr>
        </thead>
        <tbody>
          {visible.map(({ id, name, award, year }) => (
            <tr key={id} className="border-b border-line">
              <td className="p-3 tabular-nums">{year}</td>
              <td className="p-3 font-medium wrap-anywhere text-ink">{name}</td>
              <td className="p-3 wrap-anywhere">{award}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {visible.length === 0 && <p className="py-8 text-center text-sm text-body">No award winners match.</p>}
    </Container>
  );
}
