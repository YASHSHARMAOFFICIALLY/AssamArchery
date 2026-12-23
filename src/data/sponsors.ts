import type { Sponsor } from "@/lib/types";

// CLIENT CONTENT: replace with real sponsor names and logos (public/images/sponsors).
export const sponsors: Sponsor[] = [1, 2, 3, 4, 5, 6].map((number) => ({
  name: `Sponsor ${number}`,
  logo: `/images/sponsors/sponsor-${number}.jpg`,
}));
