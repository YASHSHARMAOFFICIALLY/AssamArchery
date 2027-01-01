import { TextPage, textHeading } from "@/components/shared/TextPage";
import type { LegalSection } from "@/lib/types";

export function LegalPage({ title, sections }: { title: string; sections: LegalSection[] }) {
  return (
    <TextPage title={title}>
      <div className="space-y-5">
        {sections.map(({ title: heading, points }) => (
          <section key={heading}>
            <h2 className={textHeading}>{heading}</h2>
            <ul className="list-disc space-y-2.5 pl-[22px]">
              {points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </TextPage>
  );
}
