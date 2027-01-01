// Kept apart from content.ts, so public pages do not load the admin forms.

/** Documents of these categories are shown in the tabs of the documents panel. */
export const documentTabs = ["Circulars", "Forms", "Elections", "Tenders", "Recruitment", "Others"] as const;

/** Documents of these categories are shown on their own page. */
export const documentPages = [
  "Results", "Records", "Rules", "Government Compliance", "Press Release",
  "Right to Information", "Annual Accounts", "Safeguarding", "Sanction Orders",
] as const;

/** The levels of results and records. They are also the tabs of the Results page. */
export const documentLevels = [
  "International", "National Championship", "National Games", "Ranking tournament", "State", "District",
  "Selection trial",
] as const;
