"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { accountData } from "@/components/account/queries";

/** Shares loaded data between the screens of the account. Public pages do not need it. */
export function AccountData({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={accountData}>{children}</QueryClientProvider>;
}
