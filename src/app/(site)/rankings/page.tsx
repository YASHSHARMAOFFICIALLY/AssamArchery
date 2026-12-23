import type { Metadata } from "next";
import { NationalRankings } from "@/components/home/NationalRankings";
import { PageBanner } from "@/components/layout/PageBanner";
import { EmptyMessage } from "@/components/shared/EmptyMessage";
import { rankings } from "@/data/rankings";

export const metadata: Metadata = { title: "Rankings" };

export default function Page() {
  return (
    <>
      <PageBanner title="Rankings" />
      {rankings.length > 0 ? (
        <NationalRankings rankings={rankings} />
      ) : (
        <EmptyMessage>No rankings published yet.</EmptyMessage>
      )}
    </>
  );
}
