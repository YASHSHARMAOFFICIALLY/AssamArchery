import { documentPages, documentTabs } from "./document-categories.ts";
import type { Field } from "./registration.ts";
import { districts } from "./registration.ts";

/** In the order of the Office Bearers page. The last one has its own page. */
export const committeePosts = [
  "President", "General Secretary", "Treasurer", "Vice-President", "Joint Secretary", "Assistant Secretary",
  "Executive Member",
] as const;

type ContentForm = { label: string; note?: string; fields: Field[] };

const NO_MINORS = "Do not name anyone under 18: everyone can read this.";

const title: Field = { name: "title", label: "Title", kind: "text" };
const date: Field = { name: "date", label: "Date", kind: "anyDate" };

const documentLevels = [
  "International", "National Championship", "National Games", "Ranking tournament", "State", "District",
  "Selection trial",
] as const;
const ageGroups = ["Senior", "Junior", "Sub-Junior", "Mini", "Kids", "Masters"] as const;
const rankingDivisions = [
  "Recurve", "Compound", "Indian Round", "Para Recurve", "Para Compound", "Para Indian Round",
] as const;

/** Everything an admin can publish. The names are also the "kind" in the database. */
export const contentForms = {
  notice: {
    label: "Notices (yellow bar)",
    fields: [
      { name: "text", label: "Notice", kind: "text" },
      { name: "isNew", label: "Show the red New label?", kind: "select", options: ["Yes", "No"] },
    ],
  },
  announcement: {
    label: "Announcement (pop-up)",
    note: "Opens once per visit, on top of the page. Only the newest one is shown.",
    fields: [
      title,
      { name: "body", label: "Text", kind: "textarea" },
      { name: "lastDay", label: "Last day to show it", kind: "anyDate" },
      { name: "image", label: "Photo or poster", kind: "image", isOptional: true },
      { name: "link", label: "Link", kind: "link", isOptional: true, hint: "Adds a Read more button." },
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
    note: NO_MINORS,
    fields: [
      title,
      date,
      { name: "image", label: "Photo", kind: "image" },
      { name: "body", label: "Full text", kind: "textarea", maxLength: 10000 },
    ],
  },
  event: {
    label: "Events and calendar",
    note: NO_MINORS,
    fields: [
      title,
      { name: "level", label: "Level", kind: "select", options: ["District", "State", "National", "International", "Training camp", "Meeting"] },
      { name: "startDate", label: "First day", kind: "anyDate" },
      { name: "endDate", label: "Last day", kind: "anyDate", isOptional: true },
      { name: "location", label: "Place", kind: "text" },
      { name: "organiser", label: "Organised by", kind: "text", isOptional: true },
      { name: "image", label: "Photo or poster", kind: "image", isOptional: true },
      { name: "file", label: "Circular (PDF or photo)", kind: "document", isOptional: true },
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
        hint: "The first six are tabs on the home page. The others have their own page.",
      },
      date,
      { name: "level", label: "Level", kind: "select", options: documentLevels, isOptional: true, hint: "For results and records." },
      { name: "ageGroup", label: "Age group", kind: "select", options: ageGroups, isOptional: true, hint: "For results and records." },
      { name: "division", label: "Division", kind: "select", options: rankingDivisions, isOptional: true, hint: "For results and records." },
      { name: "file", label: "File (PDF or photo)", kind: "document" },
    ],
  },
  photo: {
    label: "Photo gallery",
    note: NO_MINORS,
    fields: [
      { name: "caption", label: "What the photo shows", kind: "text" },
      { name: "image", label: "Photo", kind: "image" },
      { name: "album", label: "Album", kind: "text", isOptional: true, hint: "Photos with the same album name are shown together." },
    ],
  },
  video: {
    label: "Video gallery",
    fields: [
      title,
      { name: "link", label: "Video link", kind: "link", hint: "For example a YouTube address that starts with https://" },
      { name: "image", label: "Cover photo", kind: "image", isOptional: true },
    ],
  },
  medal: {
    label: "Medals won",
    note: "One entry for each competition. The Achievements page adds them up for each year.",
    fields: [
      { name: "event", label: "Competition", kind: "text" },
      date,
      { name: "location", label: "Place", kind: "text", isOptional: true },
      { name: "gold", label: "Gold medals", kind: "number" },
      { name: "silver", label: "Silver medals", kind: "number" },
      { name: "bronze", label: "Bronze medals", kind: "number" },
      {
        name: "winners",
        label: "Medal winners",
        kind: "textarea",
        isOptional: true,
        hint: `One on each line. ${NO_MINORS}`,
      },
    ],
  },
  awardee: {
    label: "Award winners",
    note: NO_MINORS,
    fields: [
      { name: "name", label: "Name", kind: "text" },
      { name: "award", label: "Award", kind: "text", hint: "For example Arjuna Award." },
      { name: "year", label: "Year", kind: "year" },
    ],
  },
  achievement: {
    label: "Achievements and awards",
    note: NO_MINORS,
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
      { name: "previousRank", label: "Rank in the last list", kind: "number", isOptional: true, hint: "Shows an arrow up or down." },
      { name: "name", label: "Archer's name", kind: "text", hint: NO_MINORS },
      { name: "association", label: "District", kind: "select", options: districts },
      { name: "points", label: "Points", kind: "number" },
      { name: "season", label: "Season", kind: "select", options: ["Outdoor", "Indoor"] },
      { name: "division", label: "Division", kind: "select", options: rankingDivisions },
      { name: "gender", label: "Gender", kind: "select", options: ["Men", "Women"] },
    ],
  },
  sponsor: {
    label: "Sponsors",
    fields: [
      { name: "name", label: "Name", kind: "text" },
      { name: "image", label: "Logo", kind: "image" },
      { name: "link", label: "Website", kind: "link", isOptional: true, hint: "Starts with https://" },
    ],
  },
  quicklink: {
    label: "Quick links",
    note: "Shown above the links that are always there.",
    fields: [
      title,
      { name: "link", label: "Link", kind: "link", hint: "For example /events, or an address that starts with https://" },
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
  team: {
    label: "Office staff and committees",
    note: "Do not add private phone numbers: everyone can read this page.",
    fields: [
      { name: "name", label: "Name", kind: "text" },
      { name: "group", label: "Show on the page", kind: "select", options: ["Office Staff", "Committees"] },
      { name: "committee", label: "Name of the committee", kind: "text", isOptional: true, hint: "For example Selection Committee. Leave empty for office staff." },
      { name: "post", label: "Post", kind: "text" },
      { name: "position", label: "Place in the list", kind: "number", hint: "1 is shown first." },
      { name: "about", label: "About this person", kind: "textarea", isOptional: true },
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
      { name: "x", label: "X (Twitter) page", kind: "link", isOptional: true, hint: "Starts with https://" },
      { name: "youtube", label: "YouTube channel", kind: "link", isOptional: true, hint: "Starts with https://" },
    ],
  },
  history: {
    label: "History page",
    note: "The newest text is shown.",
    fields: [{ name: "body", label: "History of the association", kind: "textarea", maxLength: 10000 }],
  },
  page: {
    label: "Text above a document page",
    note: "For example how to ask for information, or who to contact about a complaint. The newest text is shown.",
    fields: [
      { name: "page", label: "Page", kind: "select", options: documentPages },
      { name: "body", label: "Text", kind: "textarea", maxLength: 10000 },
    ],
  },
} satisfies Record<string, ContentForm>;

export type ContentKind = keyof typeof contentForms;
export const contentKinds = Object.keys(contentForms) as ContentKind[];
export const readContentForm = (kind: ContentKind): ContentForm => contentForms[kind];

/** One published item. Files are given as addresses. */
export type ContentItem = { id: string } & Record<string, string>;
export type PublicContent = Partial<Record<ContentKind, ContentItem[]>>;

export type PublicMember = {
  memberId: string;
  fullName: string;
  district: string | null;
  category: string | null;
  /** Missing in a list that was published before this was added. */
  gender?: string | null;
};
export type PublicMembers = Partial<Record<"archer" | "coach" | "technical_official", PublicMember[]>>;
