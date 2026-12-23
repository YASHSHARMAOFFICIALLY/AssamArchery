import { NewsCard } from "@/components/shared/NewsCard";
import { Reveal } from "@/components/shared/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { news } from "@/data/news";

export function LatestNews({ showMore = true }: { showMore?: boolean }) {
  return (
    <section className="section-pattern py-(--section-y)">
      <Container>
        <Reveal>
          <SectionHeading eyebrow="Latest updates" title="Latest archery news : Assam & beyond" />
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {news.map((item) => (
              <li key={item.title}>
                <NewsCard news={item} />
              </li>
            ))}
          </ul>
          {showMore && (
            <div className="mt-12 text-center">
              <ButtonLink href="/news">VIEW ALL NEWS</ButtonLink>
            </div>
          )}
        </Reveal>
      </Container>
    </section>
  );
}
