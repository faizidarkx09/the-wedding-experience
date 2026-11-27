"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { gsap, registerGsap, ScrollTrigger } from "@/animations/gsap";
import { storyChapters } from "@/config/wedding";
import StoryChapter, { type StoryChapterVariant } from "./StoryChapter";

/**
 * Layout per chapter — each chapter gets a composition used nowhere else:
 * 01 split, 02 overlap, 03 arch, 04 editorial.
 */
const CHAPTER_VARIANTS: StoryChapterVariant[] = [
  "split",
  "overlap",
  "arch",
  "editorial",
];

/**
 * Interactive love story — four chapters, four different compositions.
 * Owns the section chrome (header, chapter jump-nav, animated SVG spine);
 * each chapter's own reveals, parallax and tilt live in StoryChapter.
 * The nav is a real working interaction: buttons jump to a chapter (smooth
 * scroll, focus moved to the chapter for keyboard users) and track the
 * chapter currently in view via ScrollTrigger.
 */
export default function LoveTimeline() {
  const rootRef = useRef<HTMLElement>(null);
  const spineRef = useRef<SVGPathElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    registerGsap();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    const ctx = gsap.context(() => {
      // Active-chapter tracking for the chapter nav.
      storyChapters.forEach((chapter, index) => {
        ScrollTrigger.create({
          trigger: `#chapter-${chapter.id}`,
          start: "top 55%",
          end: "bottom 45%",
          onToggle: (self) => {
            if (self.isActive) setActiveIndex(index);
          },
        });
      });
      // The spine draws itself as the section scrolls past.
      if (spineRef.current) {
        const len = spineRef.current.getTotalLength();
        gsap.fromTo(
          spineRef.current,
          { strokeDasharray: len, strokeDashoffset: len },
          {
            strokeDashoffset: 0,
            ease: "none",
            scrollTrigger: {
              trigger: rootRef.current,
              start: "top 70%",
              end: "bottom 60%",
              scrub: 0.6,
            },
          },
        );
      }
    }, rootRef);
    return () => ctx.revert();
  }, []);

  const jumpToChapter = useCallback((chapterId: string) => {
    const el = document.getElementById(`chapter-${chapterId}`);
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    el.focus({ preventScroll: true });
  }, []);

  return (
    <section
      id="story"
      ref={rootRef}
      aria-label="Our love story"
      className="relative overflow-hidden bg-ivory py-24 sm:py-32"
    >
      {/* Animated SVG spine — desktop only, decorative. */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute left-4 top-0 hidden h-full w-6 text-gold/50 lg:block"
        viewBox="0 0 24 1200"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          ref={spineRef}
          d="M12 0 V 1200"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <header className="mb-14 text-center sm:mb-20">
          <p className="eyebrow">Chapter by chapter</p>
          <h2 className="mt-4 font-display text-4xl font-medium text-ink sm:text-6xl">
            Our Love Story
          </h2>
          <div className="rule-ornament mt-6">
            <span aria-hidden="true">◆</span>
          </div>

          {/* Chapter jump nav — keyboard accessible, tracks the chapter in view. */}
          <nav
            aria-label="Story chapters"
            className="mt-10 flex flex-wrap items-center justify-center gap-2 sm:gap-3"
          >
            {storyChapters.map((chapter, index) => {
              const active = index === activeIndex;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => jumpToChapter(chapter.id)}
                  aria-current={active ? "true" : undefined}
                  className={`rounded-full border px-3.5 py-2 font-mono text-[0.68rem] uppercase tracking-[0.18em] transition-colors duration-300 sm:px-4 ${
                    active
                      ? "border-gold bg-gold text-ink"
                      : "border-ink/20 bg-paper/60 text-stone hover:border-gold hover:text-ink"
                  }`}
                >
                  <span aria-hidden="true">{chapter.number} · </span>
                  {chapter.title}
                </button>
              );
            })}
          </nav>
        </header>

        {storyChapters.map((chapter, index) => (
          <StoryChapter
            key={chapter.id}
            chapter={chapter}
            variant={CHAPTER_VARIANTS[index] ?? "split"}
          />
        ))}
      </div>
    </section>
  );
}
