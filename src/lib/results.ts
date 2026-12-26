export type SavedResult = {
  entryId: string;
  place: number | null;
  score: number | null;
  /** What was saved when the admin started typing. */
  seenPlace: number | null;
  seenScore: number | null;
};

export type PublicResult = {
  place: number | null;
  score: number | null;
  category: string | null;
  gender: string | null;
  district: string | null;
  /** Missing for people under 18, and for those who are not approved now. */
  fullName: string | null;
};

export type TournamentResults = {
  id: string;
  name: string;
  level: string;
  venue: string;
  startDate: string;
  endDate: string;
  results: PublicResult[];
};

const MAX_PLACE = 999;
const MAX_SCORE = 9999;
const MAX_RESULTS = 2000;

function readNumber(value: unknown, min: number, max: number) {
  if (value === null) return null;
  const isInRange = Number.isInteger(value) && Number(value) >= min && Number(value) <= max;
  return isInRange ? Number(value) : undefined;
}

/** Checks results sent by a browser. Returns null if any of them cannot be used. */
export function readResults(value: unknown): SavedResult[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_RESULTS) return null;
  const results: SavedResult[] = [];
  for (const item of value) {
    const { entryId, ...sent } = Object(item);
    const place = readNumber(sent.place, 1, MAX_PLACE);
    const score = readNumber(sent.score, 0, MAX_SCORE);
    const seenPlace = readNumber(sent.seenPlace, 1, MAX_PLACE);
    const seenScore = readNumber(sent.seenScore, 0, MAX_SCORE);
    if (typeof entryId !== "string" || place === undefined || score === undefined) return null;
    if (seenPlace === undefined || seenScore === undefined) return null;
    results.push({ entryId, place, score, seenPlace, seenScore });
  }
  const ids = new Set(results.map(({ entryId }) => entryId));
  return ids.size === results.length ? results : null;
}

const genderWords: Record<string, string> = { Male: "Men", Female: "Women" };

/** Splits archers into the groups that compete with each other, such as "Recurve Men". */
export function groupByEvent<Item extends { category: string | null; gender: string | null }>(items: Item[]) {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const gender = genderWords[item.gender ?? ""] ?? item.gender;
    const title = [item.category, gender].filter(Boolean).join(" ");
    groups.set(title, [...(groups.get(title) ?? []), item]);
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b));
}

/** For example "Place 1, score 650". Empty when there is no result. */
export function describeResult({ place, score }: { place: number | null; score: number | null }) {
  const parts = [place !== null && `Place ${place}`, score !== null && `Score ${score}`];
  return parts.filter(Boolean).join(", ");
}
