"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { site } from "@/data/site";
import { useContent } from "@/lib/site-content";
import type { HeroSlide } from "@/lib/types";
import { cn } from "@/lib/utils";

const SLIDE_MS = 6000;

type ArrowProps = {
  side: "left" | "right";
  onClick: () => void;
};

function Arrow({ side, onClick }: ArrowProps) {
  const isLeft = side === "left";
  const Icon = isLeft ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={isLeft ? "Previous slide" : "Next slide"}
      onClick={onClick}
      className={cn(
        "group absolute top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center",
        isLeft ? "left-3" : "right-3",
      )}
    >
      <span className="grid size-[30px] place-items-center rounded-full bg-white/80 text-ink shadow-soft transition-colors group-hover:bg-white">
        <Icon aria-hidden className="size-4" />
      </span>
    </button>
  );
}

function LogoPanel() {
  return (
    <div className="absolute inset-0 grid place-items-center bg-radial from-primary to-navy pb-[130px]">
      <Image
        src={site.logo}
        alt=""
        width={320}
        height={320}
        loading="eager"
        fetchPriority="high"
        className="size-44 md:size-72"
      />
    </div>
  );
}

function Slide({ slide, className }: { slide: HeroSlide; className?: string }) {
  return (
    <div className={cn("absolute inset-0", className)}>
      {slide.image ? (
        <Image
          src={slide.image}
          alt={slide.alt ?? ""}
          fill
          loading="eager"
          fetchPriority="high"
          className="object-cover"
        />
      ) : (
        <LogoPanel />
      )}
      <div className="absolute inset-x-0 bottom-0 flex h-[150px] items-center justify-center bg-linear-to-t from-black/90 via-black/70 to-transparent px-4 pb-5">
        <p className="max-w-[800px] text-center font-heading text-base/[22px] text-white md:text-[30px]/[40px]">
          {slide.headline}
          {slide.href && (
            <Link
              href={slide.href}
              className="ml-2 font-sans text-[15px]/[20px] text-title underline"
            >
              Read more
            </Link>
          )}
        </p>
      </div>
    </div>
  );
}

const wantsLessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function HeroCarousel() {
  const { slides } = useContent();
  // "previous" stays until the next change, faded out. The first slide has none, so it shows at once.
  const [{ index, previous }, setTurn] = useState<{ index: number; previous?: number }>({ index: 0 });
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const hasManySlides = slides.length > 1;
  const isPlaying = hasManySlides && !isPaused && !isHovered;
  // Published slides can be fewer than the built-in ones they replace.
  const current = index < slides.length ? index : 0;

  function show(next: number) {
    if (next !== current) setTurn({ index: next, previous: current });
  }

  // Restarts on every slide change, so a manual click always gets a full turn.
  useEffect(() => {
    if (!isPlaying || wantsLessMotion()) return;
    const timer = setTimeout(() => {
      setTurn({ index: (current + 1) % slides.length, previous: current });
    }, SLIDE_MS);
    return () => clearTimeout(timer);
  }, [current, isPlaying, slides.length]);

  function move(step: number) {
    show((current + step + slides.length) % slides.length);
  }

  const PlayIcon = isPaused ? Play : Pause;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Highlights"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="on-dark relative h-[400px] overflow-hidden bg-navy md:h-[600px] xl:h-[calc(100svh-152px)] xl:min-h-[560px]"
    >
      {slides.map((slide, itemIndex) => {
        if (itemIndex === current) {
          return <Slide key={itemIndex} slide={slide} className={cn(previous !== undefined && "slide-enter")} />;
        }
        // Other photos are not loaded before their turn.
        return itemIndex === previous && <Slide key={itemIndex} slide={slide} className="slide-leave" />;
      })}

      {hasManySlides && (
        <>
          <Arrow side="left" onClick={() => move(-1)} />
          <Arrow side="right" onClick={() => move(1)} />

          <div className="absolute inset-x-0 bottom-1 z-10 flex items-center justify-center">
            {slides.map((item, itemIndex) => (
              <button
                key={item.image ?? item.headline}
                type="button"
                aria-label={`Show slide ${itemIndex + 1}`}
                aria-current={itemIndex === current}
                onClick={() => show(itemIndex)}
                className="grid h-8 min-w-6 place-items-center"
              >
                <span
                  className={cn(
                    "block h-2 rounded-full transition-all duration-300",
                    itemIndex === current ? "w-5 bg-title" : "w-2 bg-white/70",
                  )}
                />
              </button>
            ))}
            <button
              type="button"
              aria-label={isPaused ? "Play slideshow" : "Pause slideshow"}
              onClick={() => setIsPaused(!isPaused)}
              className="ml-1 grid size-8 place-items-center text-white motion-reduce:hidden"
            >
              <PlayIcon aria-hidden className="size-3.5" />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
