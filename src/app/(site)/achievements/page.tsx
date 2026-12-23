import type { Metadata } from "next";
import { Awards } from "@/components/home/Awards";
import { PageBanner } from "@/components/layout/PageBanner";
import { EmptyMessage } from "@/components/shared/EmptyMessage";
import { awards } from "@/data/awards";

export const metadata: Metadata = { title: "Achievements" };

export default function Page() {
  return (
    <>
      <PageBanner title="Achievements" />
      {awards.length > 0 ? (
        <Awards />
      ) : (
        <EmptyMessage>No achievements published yet.</EmptyMessage>
      )}
    </>
  );
}
