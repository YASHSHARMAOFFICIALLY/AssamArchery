"use client";

import Image from "next/image";
import { useContent } from "@/lib/site-content";
import type { Sponsor } from "@/lib/types";

function SponsorLogo({ sponsor, isCopy }: { sponsor: Sponsor; isCopy: boolean }) {
  const logo = (
    <Image
      src={sponsor.logo}
      alt={sponsor.name}
      width={120}
      height={90}
      className="h-[90px] w-[120px] object-contain"
    />
  );
  if (!sponsor.href) return logo;
  return (
    <a href={sponsor.href} target="_blank" rel="noreferrer" tabIndex={isCopy ? -1 : undefined}>
      {logo}
    </a>
  );
}

type SponsorGroupProps = { sponsors: Sponsor[]; isCopy?: boolean };

function SponsorGroup({ sponsors, isCopy = false }: SponsorGroupProps) {
  return (
    <ul aria-hidden={isCopy} className="flex min-w-[100vw] shrink-0 justify-around gap-[30px] pr-[30px]">
      {sponsors.map((sponsor) => (
        <li
          key={sponsor.name}
          className="shrink-0 rounded-card bg-card px-[30px] py-[15px] shadow-soft transition duration-300 hover:-translate-y-[3px]"
        >
          <SponsorLogo sponsor={sponsor} isCopy={isCopy} />
        </li>
      ))}
    </ul>
  );
}

export function Sponsors() {
  const { sponsors } = useContent();
  if (sponsors.length === 0) return null;
  return (
    <section
      aria-label="Sponsors"
      tabIndex={0}
      className="marquee-window overflow-hidden bg-partner-strip py-[30px]"
    >
      <div className="marquee-track py-5 [--marquee-duration:40s]">
        <SponsorGroup sponsors={sponsors} />
        <SponsorGroup sponsors={sponsors} isCopy />
      </div>
    </section>
  );
}
