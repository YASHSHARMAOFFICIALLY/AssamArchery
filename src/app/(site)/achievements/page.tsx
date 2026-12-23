import type { Metadata } from "next";
import { PageBanner } from "@/components/layout/PageBanner";
import { AchievementsPage } from "@/components/shared/AchievementsPage";

export const metadata: Metadata = { title: "Achievements" };

export default function Page() {
  return (
    <>
      <PageBanner title="Achievements" />
      <AchievementsPage />
    </>
  );
}
