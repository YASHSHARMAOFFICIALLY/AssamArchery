import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { site } from "@/data/site";
import { cn } from "@/lib/utils";

type AuthShellProps = {
  title: string;
  description?: string;
  isWide?: boolean;
  children: ReactNode;
};

/** Photo background with a white card, shared by the login and register pages. */
export function AuthShell({ title, description, isWide, children }: AuthShellProps) {
  return (
    <main className="relative flex min-h-dvh items-center justify-center px-4 py-10 lg:justify-start lg:px-(--container-inset)">
      <Image src="/images/hero/login-bg.jpg" alt="" fill loading="eager" className="-z-10 object-cover" />
      <div
        className={cn(
          "w-full rounded-[10px] bg-card p-6 shadow-box md:p-8",
          isWide ? "max-w-[720px]" : "max-w-[400px]",
        )}
      >
        <Link href="/" aria-label={`${site.name} home`} className="mx-auto block w-fit">
          <Image src={site.logo} alt="" width={72} height={72} />
        </Link>
        <h1 className="mt-3 text-center font-heading text-xl/[28px] font-bold text-ink">{title}</h1>
        {description && <p className="mt-1 text-center text-sm text-body">{description}</p>}
        <div className="mt-5">{children}</div>
      </div>
    </main>
  );
}
