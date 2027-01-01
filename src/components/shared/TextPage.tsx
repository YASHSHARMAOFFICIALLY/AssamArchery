import type { ReactNode } from "react";
import { PageBanner } from "@/components/layout/PageBanner";
import { Container } from "@/components/ui/Container";

/** A banner with plain text below it, such as the history or the terms. */
export function TextPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <PageBanner title={title} />
      <Container className="py-[30px] text-sm/[25px] wrap-anywhere text-body">{children}</Container>
    </>
  );
}

export const textHeading = "mb-2.5 font-semibold";
