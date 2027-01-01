import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { site } from "@/data/site";

type AuthShellProps = {
  title: string;
  description?: string;
  children: ReactNode;
};

/** Photo background with a white card, shared by the login and password pages. */
export function AuthShell({ title, description, children }: AuthShellProps) {
  return (
    <main className="relative flex min-h-dvh items-center justify-center px-4 py-10 lg:justify-start lg:px-(--container-inset)">
      <Image src="/images/hero/login-bg.webp" alt="" fill loading="eager" className="-z-10 object-cover" />
      <div className="w-full max-w-[400px] rounded-[10px] border border-line bg-card p-[15px] shadow-form">
        <Link href="/" aria-label={`${site.name} home`} className="mx-auto block w-fit">
          <Image src={site.logo} alt="" width={100} height={100} />
        </Link>
        <h1 className="mt-[11px] text-center font-heading text-xl/[28px] font-bold text-ink">{title}</h1>
        {description && <p className="mt-1 text-center text-sm text-body">{description}</p>}
        <div className="mt-5">{children}</div>
      </div>
    </main>
  );
}
