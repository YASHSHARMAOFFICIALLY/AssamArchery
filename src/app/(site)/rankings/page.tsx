import type { Metadata } from "next";
import { NationalRankings } from "@/components/home/NationalRankings";
import { PageBanner } from "@/components/layout/PageBanner";

export const metadata: Metadata = { title: "Rankings" };

export default function Page() {
  return (
    <>
      <PageBanner title="Rankings" />
      <NationalRankings />
    </>
  );
}
