import { isPaid } from "@/lib/fees";
import type { Role } from "@/lib/roles";

/** "rejected" was sent back for correction. "refused" is final. */
export type Status = "pending" | "active" | "rejected" | "suspended" | "refused";

export type Membership = {
  id: string;
  role: Role;
  status: Status;
  memberId: string | null;
  rejectReason: string | null;
  district: string | null;
  /** The last day that is paid for. */
  paidUntil: string | null;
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

export type Me = {
  fullName: string;
  roles: Role[];
  memberships: Membership[];
  entries: OwnEntry[];
  /** Whether the yearly fee can be paid online. Without it, everything works as if there were no fee. */
  hasFee: boolean;
};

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
  /** The archer is in another district, so this officer does not see the name. */
  isArcherElsewhere: boolean;
  /** Sent with a decision, so nobody decides about something they did not see. */
  version: string;
  hasFee: boolean;
};

export const statusLabels: Record<Status, string> = {
  pending: "Waiting for approval",
  active: "Approved",
  rejected: "Sent back",
  suspended: "Suspended",
  refused: "Rejected",
};

export function fileUrl({ id, filesVersion }: Pick<Member, "id" | "filesVersion">, name: string) {
  return `/api/member/file?id=${id}&name=${name}&v=${filesVersion}`;
}

/** Nobody is approved before the first fee is paid. */
export const mustPayFirst = ({ status, paidUntil }: Pick<Membership, "status" | "paidUntil">, hasFee: boolean) => {
  return hasFee && status === "pending" && !paidUntil;
};

/** Only an approved member with a number has an ID card, and only while the yearly fee is paid. */
export const hasCard = ({ status, memberId, hasFee, paidUntil }: Member) => {
  return status === "active" && Boolean(memberId) && (!hasFee || isPaid(paidUntil));
};
