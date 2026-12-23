import Image from "next/image";
import { sponsors } from "@/data/sponsors";

function SponsorGroup({ isCopy = false }: { isCopy?: boolean }) {
  return (
    <ul aria-hidden={isCopy} className="flex min-w-[100vw] shrink-0 justify-around gap-[30px] pr-[30px]">
      {sponsors.map((sponsor) => (
        <li
          key={sponsor.name}
          className="shrink-0 rounded-card bg-card px-[30px] py-[15px] shadow-soft transition duration-300 hover:-translate-y-[3px]"
        >
          <Image
            src={sponsor.logo}
            alt={sponsor.name}
            width={120}
            height={90}
            className="h-[90px] w-[120px] object-contain"
          />
        </li>
      ))}
    </ul>
  );
}

export function Sponsors() {
  return (
    <section
      aria-label="Sponsors"
      tabIndex={0}
      className="marquee-window overflow-hidden bg-partner-strip py-[30px]"
    >
      <div className="marquee-track py-5 [--marquee-duration:40s]">
        <SponsorGroup />
        <SponsorGroup isCopy />
      </div>
    </section>
  );
}
