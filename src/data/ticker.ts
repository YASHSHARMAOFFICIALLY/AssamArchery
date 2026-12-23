import { site } from "@/data/site";
import { showSamples } from "@/lib/constants";
import type { TickerItem } from "@/lib/types";

const sampleTickerItems: TickerItem[] = [
  { text: "Sample notice: State Archery Championship entries will open soon", isNew: true },
  { text: "Sample notice: district associations can submit their athlete lists", isNew: true },
  { text: "Sample notice: coaching camp schedule will be published here", isNew: true },
];

// CLIENT CONTENT: lines that scroll in the yellow bar. "isNew: true" adds the red label.
const realTickerItems: TickerItem[] = [
  { text: `Welcome to the website of ${site.name}` },
  { text: `Affiliated to the ${site.affiliations.join(" and the ")}` },
  { text: `Office: ${site.address}` },
];

export const tickerItems = showSamples ? sampleTickerItems : realTickerItems;
