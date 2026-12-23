"use client";

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { site } from "@/data/site";
import { useContent } from "@/lib/site-content";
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

export function HeroCarousel() {
  const { slides } = useContent();
  const [index, setIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const reduceMotion = useReducedMotion();
  const hasManySlides = slides.length > 1;
  const isPlaying = hasManySlides && !isPaused && !isHovered && !reduceMotion;
  // Published slides can be fewer than the built-in ones they replace.
  const slide = slides[index] ?? slides[0];

  // Restarts on every slide change, so a manual click always gets a full turn.
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setTimeout(() => {
      setIndex((index + 1) % slides.length);
    }, SLIDE_MS);
    return () => clearTimeout(timer);
  }, [index, isPlaying, slides.length]);

  function move(step: number) {
    setIndex((index + step + slides.length) % slides.length);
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
      <AnimatePresence initial={false}>
        <m.div
          key={slide.image ?? slide.headline}
          initial={{ opacity: 0, x: 60 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          className="absolute inset-0"
        >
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
        </m.div>
      </AnimatePresence>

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
                aria-current={itemIndex === index}
                onClick={() => setIndex(itemIndex)}
                className="grid h-8 min-w-6 place-items-center"
              >
                <span
                  className={cn(
                    "block h-2 rounded-full transition-all duration-300",
                    itemIndex === index ? "w-5 bg-title" : "w-2 bg-white/70",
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
