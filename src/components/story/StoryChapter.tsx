"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import Image from "next/image";
import { gsap, registerGsap } from "@/animations/gsap";
import type { StoryChapter as StoryChapterData } from "@/config/wedding";

/** One of four compositions — each chapter uses a layout used nowhere else. */
export type StoryChapterVariant = "split" | "overlap" | "arch" | "editorial";

export type StoryChapterProps = {
  chapter: StoryChapterData;
  variant: StoryChapterVariant;
};

const MAX_TILT_DEG = 7;

/** Split a heading into words for the staggered line-mask reveal. */
function splitWords(text: string): string[] {
  return text.split(" ").filter(Boolean);
}

/**
 * One chapter of the love story.
 *
 * Owns its own GSAP animations inside a scoped `gsap.context` (reverted on
 * unmount), so LoveTimeline stays a thin orchestrator: word-mask heading
 * reveal, staggered fade for the supporting copy, a clip-path image wipe
 * and a scrubbed parallax on the inner image. The image also gets a subtle
 * CSS 3D tilt on fine-pointer desktops — pointer-only enhancement, never
 * required to read the chapter. All motion is skipped entirely when the
 * user prefers reduced motion; content is visible by default because every
 * animation is a `fromTo` (nothing is hidden in CSS).
 */
export default function StoryChapter({ chapter, variant }: StoryChapterProps) {
  const rootRef = useRef<HTMLElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);
  const [tiltEnabled, setTiltEnabled] = useState(false);

  const headingId = `story-${chapter.id}-title`;
  const words = splitWords(chapter.title);
  // Editorial pull-quote: the chapter's own first sentence, from wedding.ts.
  const firstSentence = `${chapter.text.split(". ")[0]}.`;

  useEffect(() => {
    const finePointer = window.matchMedia(
      "(hover: hover) and (pointer: fine)",
    ).matches;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    setTiltEnabled(finePointer && !reduced);
  }, []);

  useEffect(() => {
    registerGsap();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = rootRef.current;
    if (!root) return;
    const ctx = gsap.context(() => {
      // Staggered word-mask reveal on the heading.
      const wordEls = root.querySelectorAll<HTMLElement>("[data-word]");
      if (wordEls.length > 0) {
        gsap.fromTo(
          wordEls,
          { yPercent: 115 },
          {
            yPercent: 0,
            duration: 0.9,
            ease: "power4.out",
            stagger: 0.09,
            scrollTrigger: { trigger: root, start: "top 85%", once: true },
          },
        );
      }
      // Staggered fade for the supporting copy (number, date, text).
      const items = root.querySelectorAll<HTMLElement>("[data-fade-item]");
      if (items.length > 0) {
        gsap.fromTo(
          items,
          { opacity: 0, y: 24 },
          {
            opacity: 1,
            y: 0,
            duration: 0.8,
            ease: "power3.out",
            stagger: 0.1,
            delay: 0.15,
            scrollTrigger: { trigger: root, start: "top 85%", once: true },
          },
        );
      }
      // Image clip-path wipe.
      const clip = root.querySelector<HTMLElement>("[data-img-clip]");
      if (clip) {
        gsap.fromTo(
          clip,
          { clipPath: "inset(0 0 100% 0)" },
          {
            clipPath: "inset(0 0 0% 0)",
            duration: 1.2,
            ease: "power4.out",
            scrollTrigger: { trigger: clip, start: "top 88%", once: true },
          },
        );
      }
      // Gentle parallax on the inner image (scrubbed, never `once`).
      const parallax = root.querySelector<HTMLElement>("[data-parallax]");
      if (parallax) {
        gsap.fromTo(
          parallax,
          { yPercent: -5 },
          {
            yPercent: 5,
            ease: "none",
            scrollTrigger: {
              trigger: clip ?? root,
              start: "top bottom",
              end: "bottom top",
              scrub: true,
            },
          },
        );
      }
    }, root);
    return () => ctx.revert();
  }, []);

  // Cancel any pending tilt frame on unmount.
  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!tiltEnabled) return;
    const el = tiltRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      el.style.transform = `rotateY(${(px * MAX_TILT_DEG).toFixed(2)}deg) rotateX(${(-py * MAX_TILT_DEG).toFixed(2)}deg)`;
    });
  };

  const handlePointerLeave = () => {
    cancelAnimationFrame(rafRef.current);
    if (tiltRef.current) tiltRef.current.style.transform = "";
  };

  /** Shared image block: tilt wrapper > clip-path figure > parallax image. */
  const renderImage = (aspectClass: string, sizes: string, arch = false) => (
    <div style={tiltEnabled ? { perspective: "1100px" } : undefined}>
      <div
        ref={tiltRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={
          tiltEnabled
            ? {
                transition: "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)",
                willChange: "transform",
              }
            : undefined
        }
        className="rounded-sm"
      >
        <figure
          data-img-clip
          className={`relative overflow-hidden ${aspectClass} ${
            arch ? "" : "rounded-sm"
          } shadow-[0_18px_45px_rgba(36,34,31,0.10)]`}
          style={arch ? { borderRadius: "999px 999px 6px 6px" } : undefined}
        >
          <div data-parallax className="absolute inset-0">
            <Image
              src={chapter.image}
              alt={chapter.imageAlt}
              fill
              sizes={sizes}
              loading="lazy"
              className="scale-[1.12] object-cover"
            />
          </div>
        </figure>
      </div>
    </div>
  );

  const renderHeading = (headingClass: string) => (
    <h3 id={headingId} className={`font-display font-semibold text-ink ${headingClass}`}>
      {words.map((word, i) => (
        <span key={`${word}-${i}`}>
          <span className="inline-block overflow-hidden pb-[0.08em] align-bottom">
            <span data-word className="inline-block will-change-transform">
              {word}
            </span>
          </span>
          {i < words.length - 1 ? "\u00A0" : ""}
        </span>
      ))}
    </h3>
  );

  const renderNumber = (sizeClass: string) => (
    <p
      data-fade-item
      aria-hidden="true"
      className={`font-display font-light leading-none text-gold/40 ${sizeClass}`}
    >
      {chapter.number}
    </p>
  );

  const articleProps = {
    ref: rootRef,
    id: `chapter-${chapter.id}`,
    "aria-labelledby": headingId,
    tabIndex: -1,
  } as const;

  switch (variant) {
    /* 01 — Split: portrait left, text right, oversized ghost number. */
    case "split":
      return (
        <article
          {...articleProps}
          className="mb-20 grid scroll-mt-28 items-center gap-8 sm:mb-28 md:grid-cols-2 md:gap-14"
        >
          {renderImage("aspect-[4/5]", "(max-width: 768px) 100vw, 50vw")}
          <div>
            {renderNumber("text-7xl")}
            <p data-fade-item className="eyebrow mt-4">
              {chapter.date}
            </p>
            {renderHeading("mt-3 text-3xl sm:text-4xl")}
            <p
              data-fade-item
              className="mt-5 max-w-md text-base leading-relaxed text-stone"
            >
              {chapter.text}
            </p>
          </div>
        </article>
      );

    /* 02 — Overlap: full-bleed cinematic image, paper card pulled over it. */
    case "overlap":
      return (
        <article {...articleProps} className="relative mb-20 scroll-mt-28 sm:mb-28">
          {renderImage("aspect-[16/10] sm:aspect-[21/9]", "100vw")}
          <div
            data-fade-item
            className="relative z-10 mx-4 -mt-14 bg-paper p-6 shadow-[0_20px_50px_rgba(36,34,31,0.14)] sm:mx-auto sm:-mt-20 sm:max-w-xl sm:p-10"
          >
            <div className="flex items-baseline gap-4">
              <span
                aria-hidden="true"
                className="font-display text-5xl font-light leading-none text-gold/50"
              >
                {chapter.number}
              </span>
              <div>
                <p className="eyebrow">{chapter.date}</p>
                {renderHeading("mt-1 text-2xl sm:text-3xl")}
              </div>
            </div>
            <p data-fade-item className="mt-4 leading-relaxed text-stone">
              {chapter.text}
            </p>
          </div>
        </article>
      );

    /* 03 — Arch: centred arched portrait, centred text, quiet symmetry. */
    case "arch":
      return (
        <article
          {...articleProps}
          className="mb-20 scroll-mt-28 text-center sm:mb-28"
        >
          <div className="mx-auto w-[min(420px,88vw)]">
            {renderImage("aspect-[3/4]", "(max-width: 768px) 88vw, 420px", true)}
          </div>
          <div className="mt-10">{renderNumber("text-6xl")}</div>
          <p data-fade-item className="eyebrow mt-3">
            {chapter.date}
          </p>
          {renderHeading("mt-3 text-3xl sm:text-4xl")}
          <p
            data-fade-item
            className="mx-auto mt-5 max-w-xl leading-relaxed text-stone"
          >
            {chapter.text}
          </p>
        </article>
      );

    /* 04 — Editorial: text-led, pull-quote from the chapter's own first
       sentence, portrait on the right, chapter index footer. */
    case "editorial":
      return (
        <article
          {...articleProps}
          className="grid scroll-mt-28 items-center gap-8 md:grid-cols-5 md:gap-14"
        >
          <div className="md:col-span-3">
            {renderNumber("text-7xl")}
            <p data-fade-item className="eyebrow mt-4">
              {chapter.date}
            </p>
            {renderHeading("mt-3 text-3xl sm:text-4xl")}
            <blockquote
              data-fade-item
              className="mt-6 border-l-2 border-gold pl-6 font-display text-2xl italic leading-snug text-ink sm:text-[1.7rem]"
            >
              &ldquo;{firstSentence}&rdquo;
            </blockquote>
            <p
              data-fade-item
              className="mt-6 max-w-lg leading-relaxed text-stone"
            >
              {chapter.text}
            </p>
            <p
              data-fade-item
              className="mt-8 font-mono text-[0.7rem] uppercase tracking-[0.35em] text-sage"
            >
              Chapter {chapter.number} of 04 &mdash; the story continues
            </p>
          </div>
          <div className="md:col-span-2">
            {renderImage("aspect-[4/5]", "(max-width: 768px) 100vw, 40vw")}
          </div>
        </article>
      );
  }
}
