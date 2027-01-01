import type { ContentItem } from "@/lib/content";
import type { CommitteeGroup } from "@/lib/types";

/** The heading of each post, in the order of the page. */
const headings: Record<string, string> = {
  President: "President",
  "General Secretary": "General Secretary",
  Treasurer: "Treasurer",
  "Vice-President": "Vice-Presidents",
  "Joint Secretary": "Joint Secretaries",
  "Assistant Secretary": "Assistant Secretaries",
  "Executive Member": "Executive Members",
};
export const EXECUTIVE_HEADING = headings["Executive Member"];

/** "Vice-Presidents" becomes "Vice-President", for the card of one person. */
export function readPost(heading: string) {
  const match = Object.entries(headings).find(([, text]) => text === heading);
  return match ? match[0] : heading;
}

/** Puts published people under the heading of their post. Posts nobody holds are left out. */
export function groupPeople(people: ContentItem[]): CommitteeGroup[] {
  const sorted = [...people].sort((a, b) => Number(a.position) - Number(b.position));
  const groups = Object.entries(headings).map(([post, heading]) => {
    const holders = sorted.filter((person) => person.post === post);
    return { post: heading, members: holders.map(({ name, role, image }) => ({ name, role, image })) };
  });
  return groups.filter(({ members }) => members.length > 0);
}
