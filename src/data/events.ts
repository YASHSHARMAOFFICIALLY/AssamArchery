import type { EventItem } from "@/lib/types";
import { showSamples } from "@/lib/constants";

const sampleEvents: EventItem[] = [
  {
    title: "Sample: Assam State Archery Championship",
    image: "/images/events/event-1.jpg",
    level: "State",
    location: "Guwahati",
    startDate: "2027-02-14",
    href: "/events",
  },
  {
    title: "Sample: Junior Selection Trial",
    image: "/images/events/event-2.jpg",
    level: "Trial",
    location: "Tezpur",
    startDate: "2027-03-06",
    href: "/events",
  },
  {
    title: "Sample: Inter District Indian Round Meet",
    image: "/images/events/event-3.jpg",
    level: "District",
    location: "Kokrajhar",
    startDate: "2027-04-10",
    href: "/events",
  },
  {
    title: "Sample: Coaches and Technical Officials Seminar",
    image: "/images/events/event-4.jpg",
    level: "Seminar",
    location: "Jorhat",
    startDate: "2027-05-08",
    href: "/events",
  },
];

// CLIENT CONTENT: add real events here. Dates use YYYY-MM-DD.
const realEvents: EventItem[] = [];

export const events = showSamples ? sampleEvents : realEvents;
