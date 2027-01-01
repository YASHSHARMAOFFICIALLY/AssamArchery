import type { Metadata } from "next";
import { PageBanner } from "@/components/layout/PageBanner";
import { AchievementsPage } from "@/components/shared/AchievementsPage";
import { MotionProvider } from "@/components/shared/MotionProvider";

export const metadata: Metadata = {
  title: "Achievements",
  description: "Medals and awards won by archers of Assam.",
};

export default function Page() {
  return (
    <>
      <PageBanner title="Achievements" />
      <MotionProvider>
        <AchievementsPage />
      </MotionProvider>
    </>
  );
}
