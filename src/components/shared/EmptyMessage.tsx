"use client";

import { Container } from "@/components/ui/Container";
import { useContent } from "@/lib/site-content";
import { cn } from "@/lib/utils";

export function EmptyMessage({ children }: { children: string }) {
  const { isLoaded, hasFailed } = useContent();
  const loadedText = hasFailed ? "Could not load this page. Please check your internet and refresh." : children;
  return (
    // Tall while loading, so the footer does not jump when the content arrives.
    <div className={cn("section-pattern py-24", !isLoaded && "min-h-svh")}>
      <Container>
        <p className="mx-auto w-fit rounded-card border border-line bg-card px-8 py-6 text-center text-body shadow-soft">
          {isLoaded ? loadedText : "Loading..."}
        </p>
      </Container>
    </div>
  );
}
