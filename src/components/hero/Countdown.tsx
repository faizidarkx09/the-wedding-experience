"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useCountdown } from "@/hooks/useCountdown";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { wedding } from "@/config/wedding";

/**
 * Flip timing (seconds): the old value tilts away, then the new value tilts
 * in. Total 0.6s — safely inside the 1s tick, so flips never overlap.
 */
const FLIP_OUT = 0.22;
const FLIP_IN = 0.38;

function format(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * One countdown unit. When its value changes the tile flips in 3D
 * (CSS `perspective` from the `.flip-card` wrapper + GSAP
 * `transformPerspective`): the old number tilts away, the text swaps while
 * the tile is edge-on (invisible), then the new number tilts in. A dark
 * shade deepens mid-flip and a soft drop shadow + top gloss give the tile
 * depth. Reduced-motion users get a plain instant swap — no animation.
 *
 * Note: the previous implementation added a `flipped` class to the inner
 * element, but the CSS selector (`.flip-card.flipped .flip-inner`) needs
 * it on the parent, so the flip never fired; a single-face
 * `rotateX(-180deg)` would also have shown a mirrored backface. This
 * version animates the tile directly with GSAP instead.
 */
function Unit({
  value,
  label,
  singular,
}: {
  value: number;
  label: string;
  singular: string;
}) {
  const [displayed, setDisplayed] = useState(value);
  const tileRef = useRef<HTMLDivElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (displayed === value) return;
    const tile = tileRef.current;
    if (
      reduced ||
      !tile ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setDisplayed(value);
      return;
    }

    const shade = shadeRef.current;
    const tl = gsap.timeline({
      defaults: { transformPerspective: 600 },
      onComplete: () => {
        gsap.set(tile, { clearProps: "transform" });
        if (shade) gsap.set(shade, { opacity: 0 });
      },
    });
    // Old value tilts away; swap the text at the edge-on midpoint.
    tl.to(
      tile,
      {
        rotationX: -90,
        duration: FLIP_OUT,
        ease: "power2.in",
        onComplete: () => setDisplayed(value),
      },
      0,
    );
    // New value tilts in. immediateRender: false is essential — without it
    // the fromTo would jump the tile to rotationX 90 at t = 0 and fight
    // the tilt-away tween.
    tl.fromTo(
      tile,
      { rotationX: 90 },
      { rotationX: 0, duration: FLIP_IN, ease: "power3.out", immediateRender: false },
      FLIP_OUT,
    );
    // Shadow deepens through the flip, then lifts.
    if (shade) {
      tl.to(shade, { opacity: 0.55, duration: FLIP_OUT, ease: "power1.in" }, 0);
      tl.to(shade, { opacity: 0, duration: FLIP_IN, ease: "power1.out" }, FLIP_OUT);
    }

    return () => {
      tl.kill();
      gsap.set(tile, { clearProps: "transform" });
      if (shade) gsap.set(shade, { opacity: 0 });
    };
  }, [value, displayed, reduced]);

  return (
    <div
      role="group"
      aria-label={`${displayed} ${displayed === 1 ? singular : `${singular}s`}`}
      className="flex min-w-0 flex-col items-center gap-2"
    >
      <div className="flip-card">
        <div
          ref={tileRef}
          className="relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border border-white/25 bg-white/10 px-1 font-display text-2xl font-semibold text-paper tabular-nums shadow-[0_14px_28px_-10px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.35)] backdrop-blur-sm will-change-transform backface-hidden sm:h-20 sm:w-20 sm:text-4xl"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent"
          />
          <span className="relative">{format(displayed)}</span>
          <div
            ref={shadeRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-black opacity-0"
          />
        </div>
      </div>
      <span className="font-mono text-[0.6rem] tracking-[0.3em] text-paper/80">{label}</span>
    </div>
  );
}

function Separator() {
  return (
    <span
      aria-hidden="true"
      className="flex h-14 items-center font-display text-xl text-paper/70 sm:h-20 sm:text-2xl"
    >
      :
    </span>
  );
}

export default function Countdown() {
  const { days, hours, minutes, seconds, passed } = useCountdown(wedding.date.iso);

  const liveLabel = passed
    ? "Maher and Elara are married"
    : `Countdown to the wedding: ${days} days, ${hours} hours, ${minutes} minutes, ${seconds} seconds`;

  /**
   * Screen-reader announcement, updated at most once per minute: the
   * visible timer ticks every second, so announcing its label each tick
   * would speak every second. This summary drops the seconds and is only
   * replaced when the minute (or day/hour/passed) value changes — the
   * effect below depends on days/hours/minutes/passed, not seconds, so a
   * seconds tick never re-runs it.
   */
  const [announcement, setAnnouncement] = useState(
    passed
      ? "Maher and Elara are married"
      : `${days} days, ${hours} hours and ${minutes} minutes until the wedding`,
  );

  useEffect(() => {
    const next = passed
      ? "Maher and Elara are married"
      : `${days} days, ${hours} hours and ${minutes} minutes until the wedding`;
    setAnnouncement((prev) => (prev === next ? prev : next));
  }, [days, hours, minutes, passed]);

  return (
    <div className="flex w-full flex-col items-center gap-4">
      {passed && (
        <p className="font-mono text-[0.65rem] tracking-[0.4em] text-[#E8CF9E]">
          JUST MARRIED
        </p>
      )}
      <div
        role="timer"
        aria-live="off"
        aria-label={liveLabel}
        className="mx-auto flex w-full max-w-[20rem] items-start justify-center gap-2 sm:max-w-md sm:gap-4"
      >
        <Unit value={days} label="DAYS" singular="day" />
        <Separator />
        <Unit value={hours} label="HOURS" singular="hour" />
        <Separator />
        <Unit value={minutes} label="MINUTES" singular="minute" />
        <Separator />
        <Unit value={seconds} label="SECONDS" singular="second" />
      </div>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {passed && (
        <p className="font-display text-2xl italic text-paper">
          Maher &amp; Elara are married.
        </p>
      )}
    </div>
  );
}
