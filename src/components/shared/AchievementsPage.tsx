"use client";

import { Awards } from "@/components/home/Awards";
import { AwardWinners } from "@/components/shared/AwardWinners";
import { EmptyMessage } from "@/components/shared/EmptyMessage";
import { MedalTable } from "@/components/shared/MedalTable";
import { useContent } from "@/lib/site-content";

export function AchievementsPage() {
  const { awards, medals, awardees } = useContent();
  if (awards.length + medals.length + awardees.length === 0) {
    return <EmptyMessage>No achievements published yet.</EmptyMessage>;
  }
  return (
    <div className="pb-12">
      <MedalTable />
      <AwardWinners />
      <Awards showMore={false} />
    </div>
  );
}
