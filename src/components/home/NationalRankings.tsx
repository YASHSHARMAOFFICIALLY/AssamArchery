"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { RankingTable } from "@/components/shared/RankingTable";
import { Reveal } from "@/components/shared/Reveal";
import { Container } from "@/components/ui/Container";
import { Select } from "@/components/ui/Select";
import { divisions, genders, seasons } from "@/data/filters";
import { useContent } from "@/lib/site-content";

export function NationalRankings({ fallback = null }: { fallback?: ReactNode }) {
  const { rankings } = useContent();
  const [season, setSeason] = useState(seasons[0]);
  const [division, setDivision] = useState(divisions[0]);
  const [gender, setGender] = useState(genders[0]);

  if (rankings.length === 0) return fallback;
  const visible = rankings.filter((entry) => {
    return entry.season === season && entry.division === division && entry.gender === gender;
  });

  return (
    <section className="overflow-hidden py-(--section-y)">
      <Container>
        <Reveal>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <h2 className="relative border-b-2 border-primary pb-1 font-display text-2xl/[36px] font-bold text-primary uppercase">
              <span
                aria-hidden
                className="absolute top-1/2 -left-3 -z-10 -translate-y-1/2 text-[70px] leading-none text-card-gray md:-left-12 md:text-[90px]"
              >
                Rankers
              </span>
              Assam Rankings
            </h2>
            <div className="flex flex-wrap gap-2.5">
              <Select tone="gray" label="Category" value={season} options={seasons} onChange={setSeason} />
              <Select tone="gray" label="Division" value={division} options={divisions} onChange={setDivision} />
              <Select tone="gray" label="Gender" value={gender} options={genders} onChange={setGender} />
            </div>
          </div>
          {visible.length > 0 ? (
            // The key closes any open row when the filters change.
            <RankingTable key={`${season}-${division}-${gender}`} entries={visible} />
          ) : (
            <p className="rounded-card bg-card-gray px-4 py-14 text-center text-sm text-body">
              No {season.toLowerCase()} rankings published yet for {division} {gender}.
            </p>
          )}
        </Reveal>
      </Container>
    </section>
  );
}
