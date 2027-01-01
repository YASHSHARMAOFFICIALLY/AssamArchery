"use client";

import type { ReactNode } from "react";

/** Needs nothing around it. Before, a page without the animation library's provider stayed invisible. */
function revealOnce(element: HTMLDivElement | null) {
  if (!element) return;
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    element.dataset.shown = "";
    observer.disconnect();
  });
  observer.observe(element);
  return () => observer.disconnect();
}

/** Fades its content up the first time it scrolls into view. */
export function Reveal({ children }: { children: ReactNode }) {
  return (
    <div ref={revealOnce} className="reveal">
      {children}
    </div>
  );
}
