import type { Sponsor } from "@/lib/types";
import { showSamples } from "@/lib/constants";

const sampleSponsors: Sponsor[] = [1, 2, 3, 4, 5, 6].map((number) => ({
  name: `Sponsor ${number}`,
  logo: `/images/sponsors/sponsor-${number}.jpg`,
}));

// CLIENT CONTENT: add real sponsor names and logos here.
const realSponsors: Sponsor[] = [];

export const sponsors = showSamples ? sampleSponsors : realSponsors;
