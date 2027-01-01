"use client";

import { NoData } from "@/components/shared/NoData";
import { Container } from "@/components/ui/Container";
import { useContent } from "@/lib/site-content";
import { cn } from "@/lib/utils";

type EmptyMessageProps = {
  children?: string;
  /** The page's own list could not be loaded. */
  hasListFailed?: boolean;
};

export function EmptyMessage({ children, hasListFailed }: EmptyMessageProps) {
  const { isLoaded, hasFailed } = useContent();
  const hasProblem = hasFailed || hasListFailed;
  const loadedText = hasProblem ? "Could not load this page. Please check your internet and refresh." : children;
  return (
    // Tall while loading, so the footer does not jump when the content arrives.
    <Container className={cn("py-[30px]", !isLoaded && "min-h-svh")}>
      <NoData>{isLoaded ? loadedText : "Loading..."}</NoData>
    </Container>
  );
}
