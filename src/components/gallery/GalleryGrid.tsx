"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { gsap, registerGsap } from "@/animations/gsap";
import { images } from "@/config/wedding";
import GalleryLightbox from "./GalleryLightbox";

/**
 * Asymmetric editorial gallery — 12 frames in a CSS-grid masonry with
 * tall / wide / square spans, GSAP clip-path reveals, a subtle scrubbed
 * parallax inside each frame, and a fullscreen lightbox.
 *
 * Motion: GSAP + ScrollTrigger (project convention, see
 * src/animations/gsap.ts). All animation setup lives inside a
 * gsap.context so every ScrollTrigger is killed on unmount.
 * prefers-reduced-motion skips GSAP entirely — tiles render in their
 * natural, fully-visible state.
 *
 * Lightbox: owned by GalleryLightbox (Lane 10). This file only owns the
 * open index + body scroll-lock. Keyboard nav (arrows / Escape) lives
 * ONLY in the lightbox — a window-level handler here used to double-fire
 * with the lightbox's own handler and skip two photos per keypress.
 *
 * Images: URLs come from src/config/wedding.ts (Lane 17). The grid shows
 * a width-optimised variant per span (tall 800 / square 700 / wide
 * 1100, q80); the lightbox still receives the full 1200px originals.
 * Every image is lazy-loaded via next/image.
 */

/** Swap the `w=` param of an Unsplash URL; returns the URL untouched if it has none. */
function sizedSrc(src: string, width: number): string {
  return src.includes("w=")
    ? src.replace(/([?&])w=\d+/, `$1w=${width}`)
    : src;
}

const SPAN_WIDTH: Record<string, number> = {
  tall: 800,
  wide: 1100,
  square: 700,
};

export default function GalleryGrid() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const rootRef = useRef<HTMLElement>(null);

  // GSAP reveals + parallax. No inline hidden state: if GSAP never runs
  // (reduced motion / no JS), every tile is visible by default.
  useEffect(() => {
    registerGsap();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>("[data-gallery-item]").forEach((el, i) => {
        // Tile fades/slides in, staggered across each row of four.
        gsap.fromTo(
          el,
          { opacity: 0, y: 36 },
          {
            opacity: 1,
            y: 0,
            duration: 0.9,
            delay: (i % 4) * 0.08,
            ease: "power3.out",
            scrollTrigger: { trigger: el, start: "top 88%", once: true },
          },
        );
        const media = el.querySelector<HTMLElement>("[data-gallery-media]");
        if (!media) return;
        // Photo wipes in from the bottom (clip-path), then drifts slowly
        // against the scroll — the media layer is taller than its frame
        // (-inset-y) so the ±4% drift never exposes an edge.
        gsap.fromTo(
          media,
          { clipPath: "inset(0 0 100% 0)" },
          {
            clipPath: "inset(0 0 0% 0)",
            duration: 1.1,
            ease: "power4.out",
            scrollTrigger: { trigger: el, start: "top 88%", once: true },
          },
        );
        gsap.fromTo(
          media,
          { yPercent: -4 },
          {
            yPercent: 4,
            ease: "none",
            scrollTrigger: {
              trigger: el,
              start: "top bottom",
              end: "bottom top",
              scrub: true,
            },
          },
        );
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  // Lock body scroll while the lightbox is open.
  useEffect(() => {
    if (openIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [openIndex]);

  return (
    <section
      id="gallery"
      ref={rootRef}
      aria-labelledby="gallery-heading"
      className="overflow-hidden bg-cream py-24 sm:py-32"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <header className="mb-14 text-center sm:mb-20">
          <p className="eyebrow">Moments in frames</p>
          <h2
            id="gallery-heading"
            className="mt-4 font-display text-4xl font-medium text-ink sm:text-6xl"
          >
            The Gallery
          </h2>
          <p className="mx-auto mt-5 max-w-xl leading-relaxed text-stone">
            Twelve frames from our story so far. Tap any photo to view it full
            screen — swipe or use your arrow keys to wander through them.
          </p>
          <div className="rule-ornament mt-6">
            <span aria-hidden="true">◆</span>
          </div>
          <p className="mt-6 font-mono text-[0.65rem] tracking-[0.35em] text-gold">
            12 FRAMES — 01 / 12
          </p>
        </header>

        <div className="grid auto-rows-[170px] grid-cols-2 gap-3 sm:auto-rows-[220px] sm:grid-cols-4 sm:gap-4 lg:auto-rows-[240px] lg:gap-5">
          {images.gallery.map((img, i) => (
            <button
              key={img.src}
              type="button"
              data-gallery-item
              onClick={() => setOpenIndex(i)}
              aria-label={`Open photo ${i + 1} of ${images.gallery.length}: ${img.caption} — ${img.alt}`}
              className={`group relative block overflow-hidden rounded-md bg-[#e7dfd2] text-left transition-transform duration-300 ease-out focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold active:scale-[0.98] ${
                img.span === "tall"
                  ? "gallery-tall"
                  : img.span === "wide"
                    ? "gallery-wide"
                    : ""
              }`}
            >
              {/* Parallax layer: taller than the frame so the scrub drift
                  never reveals a gap. Hover zoom lives on the <img>
                  itself, so the two transforms never fight. */}
              <span
                data-gallery-media
                aria-hidden="true"
                className="absolute inset-x-0 -inset-y-[8%] block will-change-transform"
              >
                <Image
                  src={sizedSrc(img.src, SPAN_WIDTH[img.span] ?? 800)}
                  alt={img.alt}
                  fill
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 280px"
                  loading="lazy"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-105 group-focus-visible:scale-105"
                />
              </span>

              {/* Scrim + caption: always visible on touch/small screens,
                  hover/focus reveal on larger screens. */}
              <span
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent opacity-100 transition-opacity duration-300 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100"
              />
              <span
                aria-hidden="true"
                className="absolute left-3 top-3 rounded-sm bg-ink/45 px-2 py-1 font-mono text-[0.6rem] tracking-[0.3em] text-paper backdrop-blur-[2px]"
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="absolute bottom-3 left-3 right-3 font-mono text-[0.65rem] tracking-[0.25em] text-paper opacity-100 transition-opacity duration-300 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100">
                {img.caption.toUpperCase()}
              </span>
              <span
                aria-hidden="true"
                className="absolute bottom-3 right-3 font-mono text-[0.65rem] tracking-[0.2em] text-paper/90 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
              >
                ↗
              </span>
            </button>
          ))}
        </div>

        <p className="mt-10 text-center font-mono text-[0.65rem] tracking-[0.3em] text-stone">
          TAP A FRAME TO VIEW IT FULL SCREEN
        </p>
      </div>

      {openIndex !== null && (
        <GalleryLightbox
          images={images.gallery}
          index={openIndex}
          onClose={() => setOpenIndex(null)}
          onNavigate={setOpenIndex}
        />
      )}
    </section>
  );
}
