import { PageBanner } from "@/components/layout/PageBanner";
import { Container } from "@/components/ui/Container";
import type { LegalSection } from "@/lib/types";

export function LegalPage({ title, sections }: { title: string; sections: LegalSection[] }) {
  return (
    <>
      <PageBanner title={title} />
      <Container className="py-12">
        <div className="mx-auto max-w-3xl space-y-8">
          {/* Remove this line once the association has approved the wording. */}
          <p className="rounded-card border border-line bg-card-gray p-4 text-sm/[22px] text-ink">
            Draft. The association has not approved this wording yet.
          </p>
          {sections.map(({ title: heading, points }) => (
            <section key={heading}>
              <h2 className="font-heading text-xl/[30px] font-semibold text-primary">{heading}</h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-base/[26px] text-body marker:text-primary">
                {points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Container>
    </>
  );
}
