import type { Division, Gender, RankingEntry, Season } from "@/lib/types";

export const seasons: Season[] = ["Outdoor", "Indoor"];
export const divisions: Division[] = ["Recurve", "Compound", "Indian Round"];
export const genders: Gender[] = ["Men", "Women"];

type SampleRow = [movement: number, association: string, points: number];

// Builds clearly fake entries. Delete this helper when real rankings arrive
// and list RankingEntry objects in "rankings" directly.
function sampleList(division: Division, gender: Gender, rows: SampleRow[]): RankingEntry[] {
  return rows.map(([movement, association, points], index) => {
    const rank = index + 1;
    const firstEventPoints = Math.round(points * 0.6);
    return {
      rank,
      movement,
      name: `Sample Archer ${rank}`,
      association,
      points,
      season: "Outdoor",
      division,
      gender,
      results: [
        { event: "Sample State Championship", points: firstEventPoints },
        { event: "Sample Ranking Meet", points: points - firstEventPoints },
      ],
    };
  });
}

// CLIENT CONTENT: sample rankings. Indoor is empty on purpose to show the empty state.
export const rankings: RankingEntry[] = [
  ...sampleList("Recurve", "Men", [
    [0, "Kamrup Metropolitan", 185],
    [2, "Sonitpur", 172],
    [-1, "Kokrajhar", 160],
    [1, "Jorhat", 148],
    [-2, "Dibrugarh", 131],
  ]),
  ...sampleList("Recurve", "Women", [
    [1, "Kokrajhar", 180],
    [-1, "Kamrup Metropolitan", 171],
    [0, "Nagaon", 150],
  ]),
  ...sampleList("Compound", "Men", [
    [0, "Jorhat", 176],
    [0, "Cachar", 158],
    [1, "Sonitpur", 140],
  ]),
  ...sampleList("Compound", "Women", [
    [2, "Dibrugarh", 169],
    [-1, "Jorhat", 155],
    [-1, "Baksa", 139],
  ]),
  ...sampleList("Indian Round", "Men", [
    [0, "Baksa", 190],
    [1, "Udalguri", 174],
    [-1, "Kokrajhar", 166],
  ]),
  ...sampleList("Indian Round", "Women", [
    [0, "Udalguri", 182],
    [0, "Baksa", 165],
    [3, "Tinsukia", 149],
  ]),
];
