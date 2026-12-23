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
};

export type Member = MemberRow & {
  userId: string;
  details: Record<string, string | string[]>;
  files: string[];
  /** The files that are photos. The others are PDFs. */
  images: string[];
  rejectReason: string | null;
  memberSince: string | null;
};

export const statusLabels: Record<Status, string> = {
  pending: "Waiting for approval",
  active: "Approved",
  rejected: "Rejected",
  suspended: "Suspended",
};

export const fileUrl = (id: string, name: string) => `/api/member/file?id=${id}&name=${name}`;
