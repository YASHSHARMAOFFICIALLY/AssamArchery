"use client";

import { m } from "framer-motion";
import type { ReactNode } from "react";
import { MotionProvider } from "@/components/shared/MotionProvider";

/** Fades its content up the first time it scrolls into view. Without the provider it would stay invisible. */
export function Reveal({ children }: { children: ReactNode }) {
  return (
    <MotionProvider>
      <m.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: "some" }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        {children}
      </m.div>
    </MotionProvider>
  );
}
