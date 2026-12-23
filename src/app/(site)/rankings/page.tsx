import type { Metadata } from "next";
import { NationalRankings } from "@/components/home/NationalRankings";
import { PageBanner } from "@/components/layout/PageBanner";
import { EmptyMessage } from "@/components/shared/EmptyMessage";

export const metadata: Metadata = { title: "Rankings" };

export default function Page() {
  return (
    <>
      <PageBanner title="Rankings" />
      <NationalRankings fallback={<EmptyMessage>No rankings published yet.</EmptyMessage>} />
    </>
  );
}
