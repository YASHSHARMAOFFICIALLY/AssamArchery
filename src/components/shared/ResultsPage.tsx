"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { DocumentRow } from "@/components/home/DocumentsPanel";
import { PageBanner } from "@/components/layout/PageBanner";
import { ComingSoon } from "@/components/shared/ComingSoon";
import { useFilters } from "@/components/shared/use-filters";
import type { Filter } from "@/components/shared/use-filters";
import { Container } from "@/components/ui/Container";
import { getJson } from "@/lib/api";
import { showSamples } from "@/lib/constants";
import { groupByEvent } from "@/lib/results";
import type { PublicResult, TournamentResults } from "@/lib/results";
import { useContent } from "@/lib/site-content";
import type { DocumentItem } from "@/lib/types";
import { formatDate } from "@/lib/utils";

const medals: Record<number, string> = { 1: "Gold", 2: "Silver", 3: "Bronze" };

function ResultRow({ place, score, fullName, district }: PublicResult) {
  const medal = place !== null && medals[place];
  return (
    <tr className="border-b border-line">
      <td className="p-3 font-semibold text-ink tabular-nums">
        {place ?? "-"}
        {medal && <span className="ml-2 font-medium text-primary">{medal}</span>}
      </td>
      <td className="p-3">
        <span className="block font-medium wrap-anywhere text-ink">{fullName ?? "Archer under 18"}</span>
        {district}
      </td>
      <td className="p-3 text-right font-semibold text-ink tabular-nums">{score ?? "-"}</td>
    </tr>
  );
}

function ResultTable({ title, results }: { title: string; results: PublicResult[] }) {
  return (
    <table className="mt-5 w-full table-fixed text-left text-sm/[20px] text-body">
      <caption className="pb-2 text-left font-heading text-base font-semibold text-primary">{title}</caption>
      <thead className="bg-card-gray text-primary">
        <tr>
          <th scope="col" className="w-27 p-3 font-semibold">Place</th>
          <th scope="col" className="p-3 font-semibold">Name and district</th>
          <th scope="col" className="w-20 p-3 text-right font-semibold">Score</th>
        </tr>
      </thead>
      <tbody>
        {results.map((result, index) => (
          <ResultRow key={index} {...result} />
        ))}
      </tbody>
    </table>
  );
}

type TournamentCardProps = { tournament: TournamentResults; isOpen: boolean };

function TournamentCard({ tournament, isOpen }: TournamentCardProps) {
  const { name, level, venue, startDate, endDate, results } = tournament;
  const days = startDate === endDate ? formatDate(startDate) : `${formatDate(startDate)} to ${formatDate(endDate)}`;
  return (
    <li>
      <details open={isOpen} className="group rounded-card border border-line bg-card p-5 shadow-soft">
        <summary className="flex list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0">
            <span className="block font-heading text-lg/[26px] font-semibold wrap-anywhere text-primary">{name}</span>
            <span className="block text-sm/[22px] text-body">{[level, venue, days].join(", ")}</span>
          </span>
          <ChevronDown
            aria-hidden
            className="size-5 shrink-0 text-primary transition-transform group-open:rotate-180"
          />
        </summary>
        {groupByEvent(results).map(([title, items]) => (
          <ResultTable key={title} title={title} results={items} />
        ))}
      </details>
    </li>
  );
}

type Result = {
  date?: string;
  level?: string;
  tournament?: TournamentResults;
  document?: DocumentItem;
};

const filters: Filter<Result>[] = [
  { label: "Year", read: ({ date }) => date?.slice(0, 4), isNewestFirst: true },
  { label: "Level", read: ({ level }) => level },
  { label: "Age group", read: ({ document }) => document?.ageGroup },
  { label: "Division", read: ({ document }) => document?.division },
];

/** Results entered for tournaments, then result documents that were uploaded. */
export function ResultsPage({ title }: { title: string }) {
  const [allTournaments, setTournaments] = useState<TournamentResults[]>([]);
  const [hasFailed, setHasFailed] = useState(false);
  const allDocuments = useContent().documents.filter(({ category }) => category === title);
  const results: Result[] = [
    ...allTournaments.map((tournament) => ({ date: tournament.startDate, level: tournament.level, tournament })),
    ...allDocuments.map((document) => ({ date: document.date, level: document.level, document })),
  ];
  const { visible, controls } = useFilters(results, filters);
  const tournaments = visible.flatMap(({ tournament }) => tournament ?? []);
  const documents = visible.flatMap(({ document }) => document ?? []);

  useEffect(() => {
    if (showSamples) return;
    getJson<{ tournaments?: TournamentResults[] }>("/api/results").then(({ data, error }) => {
      setTournaments(data?.tournaments ?? []);
      setHasFailed(Boolean(error));
    });
  }, []);

  if (results.length === 0) return <ComingSoon title={title} hasListFailed={hasFailed} />;
  return (
    <>
      <PageBanner title={title} />
      <Container className="py-12">
        <div className="mx-auto max-w-4xl space-y-8">
          {controls}
          {visible.length === 0 && <p className="py-8 text-center text-sm text-body">No results match.</p>}
          {tournaments.length > 0 && (
            <ul className="space-y-4">
              {tournaments.map((tournament, index) => (
                <TournamentCard key={tournament.id} tournament={tournament} isOpen={index === 0} />
              ))}
            </ul>
          )}
          {documents.length > 0 && (
            <ul className="space-y-3">
              {documents.map((document) => (
                <DocumentRow key={document.file} document={document} />
              ))}
            </ul>
          )}
        </div>
      </Container>
    </>
  );
}
