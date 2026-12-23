import { MemberDetails } from "@/components/account/MemberDetails";
import { statusLabels } from "@/components/account/types";
import type { Member } from "@/components/account/types";
import { roleLabels } from "@/lib/roles";
import { formatDate } from "@/lib/utils";

/** One role of the signed-in person: its status, number, and everything they sent. */
export function ProfileCard({ member }: { member: Member }) {
  const { fullName, role, status, district, memberId, memberSince, rejectReason } = member;
  return (
    <article className="rounded-card border border-line bg-card p-5 shadow-form md:p-6">
      <h2 className="font-heading text-lg/[26px] font-bold text-primary">
        {roleLabels[role]}
        {district && ` (${district})`}
      </h2>
      <div className="text-sm/[22px] text-body">
        <p>
          {fullName}, {statusLabels[status]}
        </p>
        {memberId && <p>Member ID: {memberId}</p>}
        {memberSince && <p>Member since {formatDate(memberSince)}</p>}
        {rejectReason && <p>Reason: {rejectReason}</p>}
      </div>
      <div className="mt-4 border-t border-line pt-4">
        <MemberDetails member={member} />
      </div>
    </article>
  );
}
