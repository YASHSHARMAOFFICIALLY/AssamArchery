import type { Metadata } from "next";
import { AccountBar } from "@/components/auth/AccountBar";

export const metadata: Metadata = { title: "My account" };

// Blank for now. The worker shows this page only to signed-in users.
export default function AccountPage() {
  return (
    <main className="min-h-dvh bg-page p-4">
      <h1 className="sr-only">My account</h1>
      <AccountBar />
    </main>
  );
}
