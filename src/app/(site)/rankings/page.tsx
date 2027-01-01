import type { Metadata } from "next";
import { NationalRankings } from "@/components/home/NationalRankings";
import { PageBanner } from "@/components/layout/PageBanner";
import { EmptyMessage } from "@/components/shared/EmptyMessage";
import { MotionProvider } from "@/components/shared/MotionProvider";

export const metadata: Metadata = {
  title: "Rankings",
  description: "Rankings of archers in Assam by category.",
};

export default function Page() {
  return (
    <>
      <PageBanner title="Rankings" />
      <MotionProvider>
        <NationalRankings fallback={<EmptyMessage />} />
      </MotionProvider>
    </>
  );
}
