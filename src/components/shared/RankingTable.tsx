"use client";

import { Minus, Plus, Triangle } from "lucide-react";
import { Fragment, useState } from "react";
import type { RankingEntry } from "@/lib/types";

const columns = ["Ranking", "Name", "Category", "District / Association", "Points"];

function Movement({ places }: { places: number }) {
  if (places === 0) {
    return (
      <span className="text-muted">
        <Minus aria-label="No change" className="size-4" />
      </span>
    );
  }
  const isUp = places > 0;
  return (
    <span className={isUp ? "flex items-center text-success" : "flex items-center text-brand-red"}>
      <Triangle
        aria-label={isUp ? "Up" : "Down"}
        className={isUp ? "mr-1 size-2.5 fill-current" : "mr-1 size-2.5 rotate-180 fill-current"}
      />
      {Math.abs(places)}
    </span>
  );
}

export function RankingTable({ entries }: { entries: RankingEntry[] }) {
  const [openRank, setOpenRank] = useState<number | null>(null);

  return (
    <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Rankings table">
      <table className="w-full min-w-[760px] text-left text-sm/[18px] text-body">
        <thead className="bg-card-gray text-primary uppercase">
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className="p-2.5 font-medium">
                {column}
              </th>
            ))}
            <th scope="col" className="w-14 p-2.5">
              <span className="sr-only">Details</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const isOpen = openRank === entry.rank;
            const DetailIcon = isOpen ? Minus : Plus;
            return (
              <Fragment key={`${entry.rank} ${entry.name}`}>
                <tr className="border-b border-line transition-colors hover:bg-card-gray/60">
                  <td className="p-2.5">
                    <div className="flex items-center gap-3">
                      <span className="grid size-8 place-items-center rounded bg-line font-medium text-ink">
                        {entry.rank}
                      </span>
                      {entry.movement !== undefined && <Movement places={entry.movement} />}
                    </div>
                  </td>
                  <td className="p-2.5 font-medium text-ink">{entry.name}</td>
                  <td className="p-2.5">
                    {entry.division} {entry.gender}
                  </td>
                  <td className="p-2.5">{entry.association}</td>
                  <td className="p-2.5 font-semibold text-ink tabular-nums">{entry.points}</td>
                  <td className="p-2.5">
                    {entry.results.length > 0 && <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-label={`Points details for ${entry.name}`}
                      onClick={() => setOpenRank(isOpen ? null : entry.rank)}
                      className="grid size-10 place-items-center rounded-full text-primary transition-colors hover:bg-brand-red hover:text-white"
                    >
                      <DetailIcon aria-hidden className="size-4" />
                    </button>}
                  </td>
                </tr>
                {isOpen && (
                  <tr className="border-b border-line bg-card-gray/60">
                    <td colSpan={6} className="px-4 py-3">
                      <ul className="space-y-1.5">
                        {entry.results.map((result) => (
                          <li key={result.event} className="flex max-w-md justify-between gap-6">
                            <span>{result.event}</span>
                            <span className="tabular-nums">{result.points} points</span>
                          </li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
