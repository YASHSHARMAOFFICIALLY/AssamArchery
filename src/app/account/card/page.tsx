import type { Metadata } from "next";
import { MemberCard } from "@/components/account/MemberCard";

export const metadata: Metadata = { title: "ID card" };

export default function CardPage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-page p-4">
      <h1 className="sr-only">ID card</h1>
      <MemberCard />
    </main>
  );
}
