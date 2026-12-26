"use client";

import { useEffect } from "react";
import { ActionButton } from "@/components/account/ui";
import { reportFromBrowser } from "@/lib/api";

/** Shown instead of an empty page when a part of the account page breaks. The admins get the reason. */
export default function AccountError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    reportFromBrowser("browser-error", error.stack ?? String(error));
  }, [error]);

  return (
    <main className="mx-auto max-w-[640px] px-4 py-16 text-center">
      <h1 className="font-heading text-2xl font-bold text-ink">This page stopped working</h1>
      <p className="my-4 text-base/[26px] text-body">
        Nothing you saved is lost. The association has been told what happened.
      </p>
      <ActionButton onClick={reset}>Try again</ActionButton>
    </main>
  );
}
