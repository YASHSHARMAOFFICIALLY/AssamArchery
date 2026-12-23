import type { ReactNode } from "react";
import { Announcement } from "@/components/layout/Announcement";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { NewsTicker } from "@/components/layout/NewsTicker";
import { TopBar } from "@/components/layout/TopBar";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <a
        href="#main"
        className="sr-only z-60 bg-card px-4 py-2 text-primary focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      {/* The space left by the hidden ticker must not block clicks on the page. */}
      <header className="pointer-events-none sticky top-0 z-50">
        <TopBar />
        <Navbar />
        <NewsTicker />
      </header>
      <main id="main">{children}</main>
      <Footer />
      <Announcement />
    </>
  );
}
