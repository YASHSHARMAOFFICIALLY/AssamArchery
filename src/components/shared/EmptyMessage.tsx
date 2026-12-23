"use client";

import { Container } from "@/components/ui/Container";
import { useContent } from "@/lib/site-content";

export function EmptyMessage({ children }: { children: string }) {
  const { isLoaded } = useContent();
  return (
    <div className="section-pattern py-24">
      <Container>
        <p className="mx-auto w-fit rounded-card border border-line bg-card px-8 py-6 text-center text-body shadow-soft">
          {isLoaded ? children : "Loading..."}
        </p>
      </Container>
    </div>
  );
}
