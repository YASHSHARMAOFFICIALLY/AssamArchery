/** Every role that can sign in. Keep in step with the check in db/schema.sql. */
export const roleLabels = {
  admin: "Admin",
  district_association: "District Association",
  archer: "Archer",
  coach: "Coach",
  team_official: "Team Official",
  technical_official: "Technical Official",
  escort_attendant: "Escort / Attendant",
  fan: "Archery Fan",
} as const;

export type Role = keyof typeof roleLabels;
