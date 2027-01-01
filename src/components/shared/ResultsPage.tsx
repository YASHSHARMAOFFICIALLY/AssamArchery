"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { DocumentRow } from "@/components/home/DocumentsPanel";
import { PageBanner } from "@/components/layout/PageBanner";
import { BarContent, barPadding } from "@/components/shared/BarRow";
import { EmptyPage } from "@/components/shared/EmptyPage";
import { NoData } from "@/components/shared/NoData";
import { useFilters } from "@/components/shared/use-filters";
import type { Filter } from "@/components/shared/use-filters";
import { Container } from "@/components/ui/Container";
import { PillTabs } from "@/components/ui/PillTabs";
import { usePages } from "@/components/ui/use-pages";
import { getJson } from "@/lib/api";
import { showSamples } from "@/lib/constants";
import { documentLevels } from "@/lib/document-categories";
import { groupByEvent } from "@/lib/results";
import type { PublicResult, TournamentResults } from "@/lib/results";
import { useContent } from "@/lib/site-content";
import type { DocumentItem } from "@/lib/types";
import { cn, formatDays } from "@/lib/utils";

const PAGE_SIZE = 9;
const ALL = "All";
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
        <span className="block font-medium wrap-anywhere text-ink">{fullName ?? "Name not shown"}</span>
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

type TournamentRowProps = { tournament: TournamentResults; isOpen: boolean };

function TournamentRow({ tournament, isOpen }: TournamentRowProps) {
  const { name, level, venue, startDate, endDate, results } = tournament;
  const days = formatDays(startDate, endDate);
  return (
    <li>
      <details open={isOpen} className="bar-row group">
        <summary className={cn("list-none [&::-webkit-details-marker]:hidden", barPadding)}>
          <BarContent icon="target" title={`${name}, ${venue}, ${days}`} tag={level}>
            <ChevronDown
              aria-hidden
              className="size-5 shrink-0 text-ink transition-transform group-open:rotate-180"
            />
          </BarContent>
        </summary>
        <div className="px-[15px] pb-5 md:pl-[52px]">
          {groupByEvent(results).map(([title, items]) => (
            <ResultTable key={title} title={title} results={items} />
          ))}
        </div>
      </details>
    </li>
  );
}

type Result = {
  id: string;
  date?: string;
  level?: string;
  tournament?: TournamentResults;
  document?: DocumentItem;
};

const filters: Filter<Result>[] = [
  { label: "Year", read: ({ date }) => date?.slice(0, 4), isNewestFirst: true },
  { label: "Age group", read: ({ document }) => document?.ageGroup },
  { label: "Division", read: ({ document }) => document?.division },
];

/** Tournaments and uploaded results can use levels of their own, such as "Selection trial". */
function listLevels(results: Result[]) {
  const used = results.flatMap(({ level }) => level ?? []);
  return [ALL, ...new Set([...documentLevels, ...used])];
}

/** Results entered for tournaments, then result documents that were uploaded. */
export function ResultsPage({ title }: { title: string }) {
  const [allTournaments, setTournaments] = useState<TournamentResults[]>([]);
  const [hasFailed, setHasFailed] = useState(false);
  const [level, setLevel] = useState(ALL);
  const allDocuments = useContent().documents.filter(({ category }) => category === title);
  const results: Result[] = [
    ...allTournaments.map((tournament) => {
      return { id: tournament.id, date: tournament.startDate, level: tournament.level, tournament };
    }),
    ...allDocuments.map((document) => {
      return { id: document.file, date: document.date, level: document.level, document };
    }),
  ];
  const { visible, controls } = useFilters(results, filters);
  const ofLevel = visible.filter((result) => level === ALL || result.level === level);
  const { shown, pager } = usePages(ofLevel, PAGE_SIZE);

  useEffect(() => {
    if (showSamples) return;
    getJson<{ tournaments?: TournamentResults[] }>("/api/results").then(({ data, error }) => {
      setTournaments(data?.tournaments ?? []);
      setHasFailed(Boolean(error));
    });
  }, []);

  if (hasFailed && results.length === 0) return <EmptyPage title={title} hasListFailed />;
  return (
    <>
      <PageBanner title={title} />
      <Container className="py-[30px]">
        {controls && <div className="mb-4">{controls}</div>}
        <PillTabs
          names={listLevels(results)}
          chosen={level}
          onChoose={setLevel}
          className="mb-2.5 rounded-t-[10px] border border-line shadow-article"
        />
        {ofLevel.length === 0 && <NoData />}
        <ul className="space-y-3 pt-2.5">
          {shown.map(({ id, tournament, document }) => {
            if (tournament) {
              const isNewest = tournament.id === allTournaments[0]?.id;
              return <TournamentRow key={id} tournament={tournament} isOpen={isNewest} />;
            }
            return document && <DocumentRow key={id} document={document} icon="target" tag={document.level} />;
          })}
        </ul>
        {pager}
      </Container>
    </>
  );
}
