import { documentPages, documentTabs } from "./document-categories.ts";
import type { Field } from "./registration.ts";
import { districts } from "./registration.ts";

/** In the order of the Office Bearers page. The last one has its own page. */
export const committeePosts = [
  "President", "General Secretary", "Treasurer", "Vice-President", "Joint Secretary", "Assistant Secretary",
  "Executive Member",
] as const;

type ContentForm = { label: string; note?: string; fields: Field[] };

const title: Field = { name: "title", label: "Title", kind: "text" };
const date: Field = { name: "date", label: "Date", kind: "anyDate" };

/** Everything an admin can publish. The names are also the "kind" in the database. */
export const contentForms = {
  notice: {
    label: "Notices (yellow bar)",
    fields: [
      { name: "text", label: "Notice", kind: "text" },
      { name: "isNew", label: "Show the red New label?", kind: "select", options: ["Yes", "No"] },
    ],
  },
  slide: {
    label: "Home page slides",
    note: "Wide photos look best, about 1600 by 700.",
    fields: [
      { name: "headline", label: "Headline", kind: "text" },
      { name: "image", label: "Photo", kind: "image" },
      { name: "link", label: "Link", kind: "link", isOptional: true, hint: "For example /events, or an address that starts with https://" },
    ],
  },
  news: {
    label: "News",
    fields: [
      title,
      date,
      { name: "image", label: "Photo", kind: "image" },
      { name: "body", label: "Full text", kind: "textarea", maxLength: 10000 },
    ],
  },
  event: {
    label: "Events and calendar",
    fields: [
      title,
      { name: "level", label: "Level", kind: "select", options: ["District", "State", "National", "International", "Training camp", "Meeting"] },
      { name: "startDate", label: "First day", kind: "anyDate" },
      { name: "endDate", label: "Last day", kind: "anyDate", isOptional: true },
      { name: "location", label: "Place", kind: "text" },
      { name: "image", label: "Photo or poster", kind: "image", isOptional: true },
      { name: "body", label: "Details", kind: "textarea", isOptional: true, maxLength: 10000 },
    ],
  },
  document: {
    label: "Documents, results and rules",
    fields: [
      title,
      {
        name: "category",
        label: "Category",
        kind: "select",
        options: [...documentTabs, ...documentPages],
        hint: "Results, Records, Rules, Government Compliance and Press Release have their own page.",
      },
      date,
      { name: "file", label: "File (PDF or photo)", kind: "document" },
    ],
  },
  photo: {
    label: "Photo gallery",
    fields: [
      { name: "caption", label: "What the photo shows", kind: "text" },
      { name: "image", label: "Photo", kind: "image" },
    ],
  },
  achievement: {
    label: "Achievements and awards",
    fields: [
      title,
      { name: "body", label: "Details", kind: "textarea" },
      { name: "image", label: "Photo", kind: "image" },
    ],
  },
  ranking: {
    label: "Rankings",
    fields: [
      { name: "rank", label: "Rank", kind: "number" },
      { name: "name", label: "Archer's name", kind: "text" },
      { name: "association", label: "District", kind: "select", options: districts },
      { name: "points", label: "Points", kind: "number" },
      { name: "season", label: "Season", kind: "select", options: ["Outdoor", "Indoor"] },
      { name: "division", label: "Division", kind: "select", options: ["Recurve", "Compound", "Indian Round"] },
      { name: "gender", label: "Gender", kind: "select", options: ["Men", "Women"] },
    ],
  },
  sponsor: {
    label: "Sponsors",
    fields: [
      { name: "name", label: "Name", kind: "text" },
      { name: "image", label: "Logo", kind: "image" },
    ],
  },
  district: {
    label: "District association contacts",
    note: "Publish a phone number only if the person agrees.",
    fields: [
      { name: "district", label: "District", kind: "select", options: districts },
      { name: "president", label: "President", kind: "text", isOptional: true },
      { name: "secretary", label: "Secretary", kind: "text", isOptional: true },
      { name: "contact", label: "Office phone or email", kind: "text", isOptional: true },
      { name: "address", label: "Office address", kind: "text", isOptional: true },
    ],
  },
  person: {
    label: "Office bearers and committee",
    note: "Do not add private phone numbers: everyone can read this page.",
    fields: [
      { name: "name", label: "Name", kind: "text" },
      { name: "post", label: "Post", kind: "select", options: committeePosts },
      { name: "position", label: "Place among people with the same post", kind: "number", hint: "1 is shown first." },
      { name: "role", label: "Other position held", kind: "text", isOptional: true, hint: "For example Dean, LNIPE." },
      { name: "image", label: "Photo", kind: "image", isOptional: true },
    ],
  },
  contact: {
    label: "Office address and social links",
    note: "The newest entry is shown at the bottom of every page.",
    fields: [
      { name: "address", label: "Office address", kind: "text" },
      { name: "email", label: "Office email", kind: "email" },
      { name: "phone", label: "Office phone", kind: "phone", isOptional: true },
      { name: "facebook", label: "Facebook page", kind: "link", isOptional: true, hint: "Starts with https://" },
      { name: "instagram", label: "Instagram page", kind: "link", isOptional: true, hint: "Starts with https://" },
      { name: "youtube", label: "YouTube channel", kind: "link", isOptional: true, hint: "Starts with https://" },
    ],
  },
  history: {
    label: "History page",
    note: "The newest text is shown.",
    fields: [{ name: "body", label: "History of the association", kind: "textarea", maxLength: 10000 }],
  },
} satisfies Record<string, ContentForm>;

export type ContentKind = keyof typeof contentForms;
export const contentKinds = Object.keys(contentForms) as ContentKind[];
export const readContentForm = (kind: ContentKind): ContentForm => contentForms[kind];

/** One published item. Files are given as addresses. */
export type ContentItem = { id: string } & Record<string, string>;
export type PublicContent = Partial<Record<ContentKind, ContentItem[]>>;

export type PublicMember = { memberId: string; fullName: string; district: string | null; category: string | null };
export type PublicMembers = Partial<Record<"archer" | "coach" | "technical_official", PublicMember[]>>;
