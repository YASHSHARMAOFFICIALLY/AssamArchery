import type { Metadata } from "next";
import { AccountData } from "@/components/account/AccountData";
import { AccountView } from "@/components/account/AccountView";

export const metadata: Metadata = { title: "My account" };

// The worker shows this page only to signed-in users.
export default function AccountPage() {
  return (
    <main className="min-h-dvh bg-page">
      <h1 className="sr-only">My account</h1>
      <AccountData>
        <AccountView />
      </AccountData>
    </main>
  );
}
