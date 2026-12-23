import { Container } from "@/components/ui/Container";
import type { CommitteeGroup } from "@/lib/types";

export function CommitteeList({ groups }: { groups: CommitteeGroup[] }) {
  return (
    <div className="section-pattern py-12">
      <Container className="space-y-10">
        {groups.map((group) => (
          <section key={group.post}>
            <h2 className="mb-4 border-l-4 border-brand-red pl-3 font-heading text-xl/[28px] font-bold text-primary">
              {group.post}
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {group.members.map((member) => (
                <li
                  key={member.name}
                  className="rounded-card border border-line bg-card px-5 py-4 shadow-soft"
                >
                  <p className="font-heading text-base/[24px] font-semibold text-ink">{member.name}</p>
                  {member.role && <p className="mt-0.5 text-sm text-body">{member.role}</p>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Container>
    </div>
  );
}
