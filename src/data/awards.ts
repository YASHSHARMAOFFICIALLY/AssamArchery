import type { Award } from "@/lib/types";
import { showSamples } from "@/lib/constants";

const sampleAwards: Award[] = [
  {
    name: "Arjuna Award",
    description: "National award for outstanding performance in sports. Assam recipients will be listed here.",
    image: "/images/awards/award-1.jpg",
    href: "/achievements",
  },
  {
    name: "Dronacharya Award",
    description: "National award for outstanding sports coaches. Assam recipients will be listed here.",
    image: "/images/awards/award-2.jpg",
    href: "/achievements",
  },
  {
    name: "Dhyan Chand Award",
    description: "National award for lifetime contribution to sports. Assam recipients will be listed here.",
    image: "/images/awards/award-3.jpg",
    href: "/achievements",
  },
  {
    name: "State Sports Award",
    description: "State honours for sportspersons. Recipients and details will be listed here.",
    image: "/images/awards/award-4.jpg",
    href: "/achievements",
  },
];

// CLIENT CONTENT: add awards here once the recipients are confirmed.
const realAwards: Award[] = [];

export const awards = showSamples ? sampleAwards : realAwards;
