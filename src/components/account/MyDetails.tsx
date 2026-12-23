import { ProfileCard } from "@/components/account/ProfileCard";
import type { Member } from "@/components/account/types";
import { ActionButton, Message } from "@/components/account/ui";

/** Everything the signed-in person sent, one card for each role. */
export function MyDetails({ members, hasFailed }: { members: Member[]; hasFailed: boolean }) {
  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="max-w-xl text-sm/[22px] text-body">
          Something wrong or out of date? Ask the association office to correct it.
        </p>
        {members.length > 0 && (
          <ActionButton look="plain" onClick={() => window.print()}>
            Print or save as PDF
          </ActionButton>
        )}
      </div>
      {hasFailed && <Message text="Could not load all your details. Please refresh the page." isError />}
      {members.map((member) => (
        <ProfileCard key={member.id} member={member} />
      ))}
    </section>
  );
}
