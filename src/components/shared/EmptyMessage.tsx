"use client";

import { Container } from "@/components/ui/Container";
import { useContent } from "@/lib/site-content";

export function EmptyMessage({ children }: { children: string }) {
  const { isLoaded, hasFailed } = useContent();
  const loadedText = hasFailed ? "Could not load this page. Please check your internet and refresh." : children;
  return (
    <div className="section-pattern py-24">
      <Container>
        <p className="mx-auto w-fit rounded-card border border-line bg-card px-8 py-6 text-center text-body shadow-soft">
          {isLoaded ? loadedText : "Loading..."}
        </p>
      </Container>
    </div>
  );
}
