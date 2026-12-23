import type { Award } from "@/lib/types";

// CLIENT CONTENT: replace the files in public/images/awards and confirm the award list.
export const awards: Award[] = [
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
