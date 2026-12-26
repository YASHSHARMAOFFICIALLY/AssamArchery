"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useMe } from "@/components/account/queries";
import { ActionButton, Message } from "@/components/account/ui";
import { site } from "@/data/site";
import { postJson, reportFromBrowser } from "@/lib/api";
import { roleLabels } from "@/lib/roles";

const loading = () => <p className="text-sm text-body">Loading your account...</p>;
// Each person downloads only their own half of the page.
const OfficeHome = dynamic(() => import("@/components/account/OfficeHome").then((file) => file.OfficeHome), { loading });
const MemberHome = dynamic(() => import("@/components/account/MemberHome").then((file) => file.MemberHome), { loading });

/** Errors of this page only. Browser extensions cause errors too, and nobody here can repair those. */
function useErrorReports() {
  useEffect(() => {
    const isOurs = (text = "") => text.includes(window.location.origin);
    const onError = ({ filename, message, lineno, colno }: ErrorEvent) => {
      if (isOurs(filename)) reportFromBrowser("browser-error", `${message} (${filename}:${lineno}:${colno})`);
    };
    const onRejection = ({ reason }: PromiseRejectionEvent) => {
      if (isOurs(reason?.stack)) reportFromBrowser("browser-error", String(reason.stack));
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
}

export function AccountView() {
  useErrorReports();
  const { data: me, error: loadError } = useMe();
  const [logOutError, setLogOutError] = useState("");
  const error = loadError ? "Could not load your account. Please refresh the page." : logOutError;

  async function logOut() {
    const result = await postJson("/api/logout");
    if (result.data) window.location.replace("/login");
    else setLogOutError("You are still logged in. Please try to log out again.");
  }

  const isOffice = me?.roles.some((role) => role === "admin" || role === "district_association");

  return (
    <>
      <header className="border-b border-line bg-card print:hidden">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 py-3">
          <Link href="/" prefetch={false} className="flex min-w-0 items-center gap-3">
            <Image src={site.logo} alt={`${site.name} home`} width={44} height={44} className="shrink-0" />
            <span className="text-sm/[20px] text-body">
              <span className="block font-semibold text-ink">{site.name}</span>
              {isOffice && `${me?.fullName}, ${me?.roles.map((role) => roleLabels[role]).join(", ")}`}
            </span>
          </Link>
          <ActionButton look="plain" className="shrink-0" onClick={logOut}>
            Log out
          </ActionButton>
        </div>
      </header>
      <div className="mx-auto max-w-[1280px] px-4 py-6">
        {error && <Message text={error} isError />}
        {!me && !error && loading()}
        {me && (isOffice ? <OfficeHome me={me} /> : <MemberHome me={me} />)}
      </div>
    </>
  );
}
