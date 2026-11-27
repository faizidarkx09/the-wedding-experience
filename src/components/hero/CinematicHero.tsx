"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { gsap, registerGsap } from "@/animations/gsap";
import { images, wedding } from "@/config/wedding";
import ParticleBackground from "@/components/effects/ParticleBackground";
import Countdown from "./Countdown";
import { scrollToSection } from "@/components/effects/LenisProvider";

/**
 * Cinematic hero: full-screen couple photo, GSAP clip-path reveal,
 * staggered letter animation for the names, a drawn SVG line,
 * date + location fade-up, scroll indicator, desktop mouse parallax.
 *
 * Animation sequence (motion-safe):
 *   0.00s  photo clip-path reveal (bottom → top) + slow settle zoom
 *   0.50s  eyebrow ("THE WEDDING EXPERIENCE · AN ETERNAL MOMENT") fades up
 *   0.70s  "MAHER & ELARA" letters stagger in, one by one
 *   1.30s  decorative gold line draws, diamond pops in
 *   1.50s  tagline → date/time → venue → celebration fade up in turn
 *   1.90s  countdown + scroll indicator fade in
 *   2.00s+ slow Ken Burns drift on the photo (desktop + motion-safe only)
 *   scroll  photo parallaxes down, copy drifts up and fades (scrubbed)
 *
 * Reduced motion: everything is shown in its final state, no tweens run.
 * Mouse parallax: pointer:fine only; the photo moves against the cursor,
 * the copy follows it slightly, the gold line barely moves.
 */
export default function CinematicHero() {
  const rootRef = useRef<HTMLElement>(null);
  const imgWrapRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<SVGPathElement>(null);
  const diamondRef = useRef<SVGPathElement>(null);
  const scrollDotRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    registerGsap();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Reduced motion: reveal every group in its final state, run nothing.
    if (reduced) {
      gsap.set("[data-hero-letter], [data-hero-fade], [data-hero-eyebrow]", {
        opacity: 1,
        y: 0,
        rotateX: 0,
      });
      gsap.set(imgWrapRef.current, { clipPath: "inset(0% 0 0% 0)" });
      gsap.set(imgRef.current, { scale: 1.06 });
      gsap.set(lineRef.current, { strokeDashoffset: 0 });
      gsap.set(diamondRef.current, { opacity: 1, scale: 1 });
      gsap.set(scrollDotRef.current, { opacity: 1 });
      return;
    }

    const ctx = gsap.context(() => {
      // 1. Photo reveals bottom → top; image settles from a slight zoom.
      gsap.fromTo(
        imgWrapRef.current,
        { clipPath: "inset(100% 0 0% 0)" },
        { clipPath: "inset(0% 0 0% 0)", duration: 1.4, ease: "power4.inOut", delay: 0.1 },
      );
      gsap.fromTo(
        imgRef.current,
        { scale: 1.18 },
        { scale: 1.06, duration: 1.8, ease: "power3.out", delay: 0.1 },
      );
      // 2. Eyebrow fades up first, so the names land under a label.
      gsap.fromTo(
        "[data-hero-eyebrow]",
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: 0.8, ease: "power3.out", delay: 0.5 },
      );
      // 3. Names appear with staggered letters.
      gsap.fromTo(
        "[data-hero-letter]",
        { opacity: 0, y: 44, rotateX: -40 },
        {
          opacity: 1,
          y: 0,
          rotateX: 0,
          transformPerspective: 600,
          duration: 0.9,
          stagger: 0.045,
          ease: "power3.out",
          delay: 0.7,
        },
      );
      // 4. Decorative line draws, then the centre diamond pops in.
      if (lineRef.current) {
        const len = lineRef.current.getTotalLength();
        gsap.fromTo(
          lineRef.current,
          { strokeDasharray: len, strokeDashoffset: len },
          { strokeDashoffset: 0, duration: 1.2, ease: "power2.inOut", delay: 1.3 },
        );
      }
      gsap.fromTo(
        diamondRef.current,
        { opacity: 0, scale: 0, transformOrigin: "50% 50%" },
        { opacity: 1, scale: 1, duration: 0.5, ease: "back.out(2.5)", delay: 2.3 },
      );
      // 5. Tagline, date, venue, celebration, countdown, scroll cue — in turn.
      gsap.fromTo(
        "[data-hero-fade]",
        { opacity: 0, y: 22 },
        { opacity: 1, y: 0, duration: 0.9, stagger: 0.15, ease: "power3.out", delay: 1.5 },
      );
      // 6. Slow Ken Burns drift once the reveal has settled.
      gsap.to(imgRef.current, {
        scale: 1.12,
        duration: 26,
        ease: "none",
        yoyo: true,
        repeat: -1,
        delay: 2,
      });
      // 7. Scroll indicator dot travels down its track, forever.
      gsap.fromTo(
        scrollDotRef.current,
        { y: 0, opacity: 1 },
        {
          y: 34,
          opacity: 0,
          duration: 1.6,
          ease: "power2.in",
          repeat: -1,
          repeatDelay: 0.4,
          delay: 2.2,
        },
      );
      // 8. Scroll away: photo parallaxes down, copy drifts up and fades.
      gsap.to(imgRef.current, {
        yPercent: 12,
        ease: "none",
        scrollTrigger: {
          trigger: rootRef.current,
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      });
      gsap.to(copyRef.current, {
        y: -60,
        opacity: 0,
        ease: "none",
        scrollTrigger: {
          trigger: rootRef.current,
          start: "top top",
          end: "72% top",
          scrub: true,
        },
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  // Subtle mouse parallax — desktop (fine pointer) only, never on touch
  // or reduced motion. Photo moves against the cursor, copy follows it
  // slightly, the gold rule barely moves — three depths, one gesture.
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = rootRef.current;
    if (!el) return;
    const onMove = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      gsap.to(imgRef.current, { x: nx * -14, y: ny * -10, duration: 0.9, ease: "power2.out" });
      gsap.to(copyRef.current, { x: nx * 8, y: ny * 6, duration: 1.1, ease: "power2.out" });
      gsap.to(lineRef.current, { x: nx * 5, duration: 1.1, ease: "power2.out" });
    };
    const onLeave = () => {
      gsap.to(imgRef.current, { x: 0, y: 0, duration: 1, ease: "power3.out" });
      gsap.to(copyRef.current, { x: 0, y: 0, duration: 1, ease: "power3.out" });
    };
    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  // Words wrap as units so the names never crop on a 360px screen:
  // "MAHER" on one line, "& ELARA" on the next — never a split word.
  const nameWords = wedding.couple.names.toUpperCase().split(" ");

  return (
    <section
      ref={rootRef}
      id="home"
      aria-label="Maher and Elara — wedding hero"
      className="relative flex min-h-svh flex-col overflow-hidden bg-ink"
    >
      {/* Photo */}
      <div ref={imgWrapRef} className="absolute inset-0" style={{ clipPath: "inset(100% 0 0% 0)" }}>
        <div ref={imgRef} className="absolute -inset-4 scale-[1.06] will-change-transform">
          <Image
            src={images.hero}
            alt={images.heroAlt}
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/15 to-black/65" />
      </div>
      <ParticleBackground />

      {/* Thin editorial frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-3 z-10 border border-paper/20 sm:inset-4"
      />

      {/* Copy */}
      <div
        ref={copyRef}
        className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-5 pb-28 pt-28 text-center text-paper will-change-transform"
      >
        <p
          data-hero-eyebrow
          className="font-mono text-[0.65rem] tracking-[0.3em] text-[#E8CF9E] opacity-0 sm:text-[0.7rem] sm:tracking-[0.45em]"
        >
          {wedding.projectName} · {wedding.concept.toUpperCase()}
        </p>

        <h1
          aria-label={wedding.couple.names}
          className="mt-6 font-display text-[clamp(2.5rem,10vw,7.5rem)] font-medium leading-[1.02] tracking-[0.08em] text-balance sm:tracking-wide"
        >
          {nameWords.map((word, wi) => (
            <span key={word} className="inline-block whitespace-nowrap">
              {wi > 0 ? " " : null}
              {word.split("").map((ch, i) => (
                <span
                  key={`${wi}-${i}`}
                  data-hero-letter
                  aria-hidden="true"
                  className={`inline-block opacity-0 will-change-transform ${
                    ch === "&" ? "italic text-[#C9A86A]" : ""
                  }`}
                >
                  {ch}
                </span>
              ))}
            </span>
          ))}
        </h1>

        <svg
          aria-hidden="true"
          viewBox="0 0 320 12"
          className="mt-6 h-3 w-56 text-[#C9A86A] sm:w-80"
          fill="none"
        >
          <path
            ref={lineRef}
            d="M4 6 H 140 M 180 6 H 316"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <path
            ref={diamondRef}
            d="M160 2 L 166 6 L 160 10 L 154 6 Z"
            fill="currentColor"
            className="opacity-0"
          />
        </svg>

        <p
          data-hero-fade
          className="mt-6 font-display text-2xl italic opacity-0 sm:text-3xl"
        >
          {wedding.couple.tagline}
        </p>
        <p
          data-hero-fade
          className="mt-5 font-mono text-[0.7rem] tracking-[0.3em] opacity-0 sm:text-[0.75rem] sm:tracking-[0.4em]"
        >
          {wedding.date.day.toUpperCase()}, {wedding.date.display} · {wedding.date.time.toUpperCase()}
        </p>
        <p
          data-hero-fade
          className="mt-2 font-mono text-[0.65rem] tracking-[0.25em] opacity-0 sm:text-[0.7rem] sm:tracking-[0.3em]"
        >
          {wedding.venue.name.toUpperCase()} · {wedding.venue.shortAddress.toUpperCase()}
        </p>
        <p
          data-hero-fade
          className="mt-2 font-mono text-[0.65rem] tracking-[0.3em] text-[#E8CF9E] opacity-0"
        >
          {wedding.celebration}
        </p>

        <div data-hero-fade className="mt-10 opacity-0">
          <Countdown />
        </div>

        <button
          type="button"
          data-hero-fade
          onClick={() => scrollToSection("story")}
          className="mt-10 flex flex-col items-center gap-2 bg-transparent font-mono text-[0.65rem] tracking-[0.35em] text-paper/90 opacity-0 transition-colors hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C9A86A]"
          aria-label="Scroll to our story"
        >
          SCROLL
          <span aria-hidden="true" className="relative block h-12 w-px overflow-hidden bg-paper/30">
            <span ref={scrollDotRef} className="absolute left-0 top-0 block h-2.5 w-px bg-[#C9A86A]" />
          </span>
        </button>
      </div>

      {/* Bottom corner meta — desktop editorial detail */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 hidden items-end justify-between px-8 pb-5 font-mono text-[0.6rem] tracking-[0.35em] text-paper/60 sm:flex"
      >
        <span>{wedding.couple.monogram} — MMXXVI</span>
        <span>{wedding.venue.shortAddress.toUpperCase()}</span>
      </div>
    </section>
  );
}
