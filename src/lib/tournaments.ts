import { playingCategories } from "./registration.ts";
import type { Answers, Field } from "./registration.ts";
import type { Role } from "./roles.ts";

/** Roles that a district can enter in a tournament. */
export const entryRoles = ["archer", "coach", "team_official", "escort_attendant"] as const;

export const tournamentFields: Field[] = [
  { name: "name", label: "Name of the tournament", kind: "text" },
  { name: "level", label: "Level", kind: "select", options: ["District", "State", "National", "International"] },
  { name: "venue", label: "Venue", kind: "text" },
  { name: "startDate", label: "First day", kind: "anyDate" },
  { name: "endDate", label: "Last day", kind: "anyDate" },
  { name: "entryDeadline", label: "Last day for entries", kind: "anyDate" },
  {
    name: "maxArchers",
    label: "Most archers per district",
    kind: "number",
    hint: "Counted separately for each category and gender.",
  },
  { name: "categories", label: "Categories", kind: "checks", options: playingCategories },
  { name: "notes", label: "Details for everyone", kind: "textarea", isOptional: true },
];

export const transportFields: Field[] = [
  { name: "mode", label: "Travelling by", kind: "select", options: ["Road", "Train", "Air"] },
  { name: "vehicle", label: "Vehicle, train or flight number", kind: "text", isOptional: true },
  { name: "persons", label: "Number of persons", kind: "number" },
  { name: "arrivalDate", label: "Arrival date", kind: "anyDate" },
  { name: "arrivalPlace", label: "Arrival place and time", kind: "text" },
  { name: "departureDate", label: "Departure date", kind: "anyDate" },
  { name: "departurePlace", label: "Departure place and time", kind: "text" },
  { name: "contactName", label: "Contact person", kind: "text" },
  { name: "contactPhone", label: "Contact person's phone", kind: "phone" },
];

export type Tournament = {
  id: string;
  name: string;
  level: string;
  venue: string;
  startDate: string;
  endDate: string;
  entryDeadline: string;
  maxArchers: number;
  categories: string[];
  notes: string;
  isOpen: boolean;
  hasStarted: boolean;
  areResultsPublic: boolean;
  /** Changes with every save, so an old form cannot overwrite a newer change. */
  version: string;
  /** Entries this person may see: their district's, or all for an admin. */
  entryCount: number;
};

export type Candidate = {
  /** The id of the person's role. */
  id: string;
  fullName: string;
  memberId: string;
  role: Role;
  district: string | null;
  category: string | null;
  gender: string | null;
};

export type Entry = Candidate & {
  entryId: string;
  dob: string | null;
  phone: string | null;
  nsrsId: string | null;
  aaiId: string | null;
  /** "active" unless the membership ended later. */
  status: string;
  /** Officers see results only once they are public. */
  place: number | null;
  score: number | null;
};
export type Transport = { district: string; answers: Answers };
export type TournamentDetail = { tournament: Tournament; entries: Entry[]; transport: Transport[] };
