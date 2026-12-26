/** Every role that can sign in. Keep in step with the check in db/011-executive-member.sql. */
export const roleLabels = {
  admin: "Admin",
  district_association: "District Association",
  archer: "Archer",
  coach: "Coach",
  team_official: "Team Official",
  technical_official: "Technical Official",
  escort_attendant: "Escort / Attendant",
  fan: "Archery Fan",
  executive_member: "Executive Member",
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
  "executive_member",
] as const satisfies readonly Role[];

/** "team_official" is "team-official" in page addresses. */
export const roleSlug = (role: string) => role.replaceAll("_", "-");

export function readRoleSlug(slug: string) {
  const role = publicRoles.find((name) => roleSlug(name) === slug);
  if (!role) throw new Error(`No such role: ${slug}`);
  return role;
}

export const MIN_PASSWORD_LENGTH = 10;
