"use client";

import Image from "next/image";
import { Reveal } from "@/components/shared/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { useContent } from "@/lib/site-content";

export function PhotoGallery() {
  const { photos } = useContent();
  if (photos.length === 0) return null;
  return (
    <section className="section-pattern py-(--section-y)">
      <Container>
        <Reveal>
          <SectionHeading eyebrow="Moments" title="Photo gallery" />
          <ul className="mt-10 grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4">
            {photos.slice(0, 8).map((photo) => (
              <li
                key={photo.image}
                className="group relative aspect-4/3 overflow-hidden rounded-2xl shadow-soft transition duration-300 hover:-translate-y-[5px] hover:shadow-box"
              >
                <Image
                  src={photo.image}
                  alt={photo.alt}
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </li>
            ))}
          </ul>
          <div className="mt-10 text-center">
            <ButtonLink href="/gallery" variant="outline">
              VIEW GALLERY &gt;
            </ButtonLink>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
