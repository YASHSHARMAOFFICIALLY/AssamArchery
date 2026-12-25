import type { Role } from "@/lib/roles";

export type Status = "pending" | "active" | "rejected" | "suspended";

export type Membership = {
  id: string;
  role: Role;
  status: Status;
  memberId: string | null;
  rejectReason: string | null;
  district: string | null;
};

export type OwnEntry = {
  id: string;
  name: string;
  level: string;
  venue: string;
  notes: string;
  startDate: string;
  endDate: string;
  isOver: boolean;
  role: Role;
  category: string | null;
  /** Missing until the results are public. */
  place: number | null;
  score: number | null;
};

export type Me = { fullName: string; roles: Role[]; memberships: Membership[]; entries: OwnEntry[] };

export type MemberRow = Omit<Membership, "rejectReason"> & {
  fullName: string;
  email: string;
  createdAt: string;
  dob: string | null;
  category: string | null;
  hasPhoto: boolean;
  /** Changes with the files, so the browser never shows a photo that was replaced. */
  filesVersion: string;
};

export type Member = Omit<MemberRow, "dob" | "category" | "hasPhoto"> & {
  userId: string;
  details: Record<string, string | string[]>;
  files: string[];
  /** The files that are photos. The others are PDFs. */
  images: string[];
  rejectReason: string | null;
  memberSince: string | null;
  /** For an approved escort: the archer they attend. */
  archerName: string | null;
};

export const statusLabels: Record<Status, string> = {
  pending: "Waiting for approval",
  active: "Approved",
  rejected: "Rejected",
  suspended: "Suspended",
};

export function fileUrl({ id, filesVersion }: Pick<Member, "id" | "filesVersion">, name: string) {
  return `/api/member/file?id=${id}&name=${name}&v=${filesVersion}`;
}

/** Only an approved member with a number has an ID card. */
export const hasCard = ({ status, memberId }: Pick<Member, "status" | "memberId">) => {
  return status === "active" && Boolean(memberId);
};
