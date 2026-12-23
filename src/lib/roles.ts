/** Every role that can sign in. Keep in step with the check in db/001-login.sql. */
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

/** Roles people can register for themselves. The others are created by the association. */
export const publicRoles = [
  "archer",
  "coach",
  "team_official",
  "technical_official",
  "fan",
  "escort_attendant",
] as const satisfies readonly Role[];

export const MIN_PASSWORD_LENGTH = 10;
