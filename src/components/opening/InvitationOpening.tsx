"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX, X } from "lucide-react";
import { gsap, registerGsap } from "@/animations/gsap";
import { wedding } from "@/config/wedding";
import { playChime } from "./sound";
import OpeningAtmosphere from "./atmosphere/OpeningAtmosphere";

/**
 * The card-only invitation opening (2026-11-28, Lane 1 rebuild).
 *
 * NO ENVELOPE AT THE START — by the user's final order. The site opens
 * directly on the invitation CARD itself, centred on the photographic
 * palace-hall background (OpeningAtmosphere). There is no envelope in
 * any form here: no 3D envelope scene, no DOM envelope (flap / pocket /
 * side flaps), no wax seal, no seal-break, no flap-open ceremony, and
 * no "Opening your invitation" envelope language. This file imports
 * neither Envelope3D nor WaxSeal.
 *
 * Sequence: monogram + headings fade in → card rests, whole and
 * readable, on the hall backdrop → "TAP TO OPEN" → tap: a soft chime,
 * the headings and CTA fade away, the card holds ~1s fully readable,
 * then it expands IN PLACE (scale only, transform-origin centre, no
 * vertical travel — it never shoots up out of view, never slices,
 * never shows a blank panel) while the overlay dissolves into the
 * hero. GSAP timeline, guarded against double execution,
 * interruptible (Skip / Escape at any point), skip-able.
 * Sound (a soft two-note chime) plays only after the tap, and only if
 * unmuted. Reduced motion: the card is shown statically, held a beat,
 * then the overlay dissolves — no scale, no float.
 *
 * The card face is the existing design: TOGETHER WITH THEIR FAMILIES /
 * MAHER & ELARA / 18 DECEMBER 2026 / 18 · 12 · 2026.
 */

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export default function InvitationOpening({ onComplete }: { onComplete: () => void }) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLSpanElement>(null);
  const ctaRef = useRef<HTMLParagraphElement>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const floatRef = useRef<gsap.core.Tween | null>(null);
  const runningRef = useRef(false);
  const doneRef = useRef(false);
  /** Tap-time wall-clock safety timer: if GSAP ticks starve on a loaded
   * device, the overlay still dissolves 5s after the tap — the guest is
   * never trapped on the opening. finish()/skip() clear it. */
  const safetyTimerRef = useRef<number | null>(null);
  const [opening, setOpening] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  /** The idle float tween writes `y` on the card — it must be dead
   * before the opening timeline (or a skip fade) touches the same
   * element, or the two tweens fight over `y` for the rest of the
   * ceremony. */
  const stopFloat = useCallback(() => {
    floatRef.current?.kill();
    floatRef.current = null;
  }, []);

  // Entrance: monogram + headings + card fade in, card floats gently.
  useEffect(() => {
    registerGsap();
    if (prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        "[data-open-anim]",
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0, duration: 1, stagger: 0.18, ease: "power3.out", delay: 0.15 },
      );
      if (cardRef.current) {
        floatRef.current = gsap.to(cardRef.current, {
          y: -6,
          duration: 2.6,
          ease: "sine.inOut",
          yoyo: true,
          repeat: -1,
        });
      }
    }, overlayRef);
    return () => {
      ctx.revert();
      floatRef.current = null;
    };
  }, []);

  // Keyboard-modality gate for the open button (R3-1): focus it only
  // once the user starts tabbing. On the first plain Tab from the body,
  // focus the button (preventDefault so the browser's own Tab advance
  // doesn't immediately move focus past it to Skip) — the focus-visible
  // ring then appears, as it should for keyboard users, and Enter /
  // Space opens the invitation. Until then the first-paint rest state
  // stays clean, with no ring. Shift+Tab is left alone, and if focus is
  // already on another element (e.g. after a click) the listener stands
  // down so the natural tab order is untouched.
  useEffect(() => {
    const onFirstTab = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || e.shiftKey) return;
      window.removeEventListener("keydown", onFirstTab);
      if (document.activeElement && document.activeElement !== document.body) return;
      e.preventDefault();
      // preventScroll: the overlay is fixed, so there is nothing to scroll to.
      openButtonRef.current?.focus({ preventScroll: true });
    };
    window.addEventListener("keydown", onFirstTab);
    return () => window.removeEventListener("keydown", onFirstTab);
  }, []);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    stopFloat();
    timelineRef.current?.kill();
    timelineRef.current = null;
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    onCompleteRef.current();
  }, [stopFloat]);

  const open = useCallback(() => {
    if (runningRef.current || doneRef.current) return;
    runningRef.current = true;
    // Tap-time wall-clock safety net: independent of the GSAP timeline.
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
    }
    safetyTimerRef.current = window.setTimeout(() => finish(), 5000);
    setOpening(true);
    setAnnouncement("Opening your invitation.");
    if (!mutedRef.current) playChime();

    if (prefersReducedMotion()) {
      // Reduced motion: show the WHOLE card statically, hold it for a
      // beat so the guest actually sees the invitation, then dissolve
      // the overlay. (Skip still exits instantly via skip(), which
      // bypasses this.)
      gsap.to(overlayRef.current, {
        opacity: 0,
        duration: 0.4,
        delay: 1.0,
        ease: "power2.out",
        onComplete: finish,
      });
      return;
    }

    stopFloat();
    const tl = gsap.timeline({
      defaults: { ease: "power3.inOut" },
      onComplete: finish,
    });
    timelineRef.current = tl;

    // Headings + CTA fade away (opacity only — layout never moves, so
    // the card stays exactly where it rested, centred in the viewport).
    tl.to(headerRef.current, { opacity: 0, duration: 0.4 }, 0);
    tl.to(ctaRef.current, { opacity: 0, duration: 0.3 }, 0);
    // HOLD: the whole card sits readable for ~1s after the tap
    // (nothing moves between 0.4s and 1.0s), then it expands IN PLACE
    // — scale only, centred, no vertical travel — while the overlay
    // dissolves. The card is never translated, so it cannot leave the
    // viewport, slice, or show a blank panel.
    tl.to(cardRef.current, { scale: 1.3, duration: 0.8, ease: "power2.in" }, 1.0);
    tl.to(overlayRef.current, { opacity: 0, duration: 0.7, ease: "power2.inOut" }, 1.45);
  }, [finish, stopFloat]);

  const skip = useCallback(() => {
    if (doneRef.current) return;
    runningRef.current = true;
    setOpening(true);
    setAnnouncement("Skipping the invitation.");
    stopFloat();
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    if (prefersReducedMotion()) {
      finish();
      return;
    }
    const overlay = overlayRef.current;
    if (!overlay) {
      finish();
      return;
    }
    // finish() kills the open timeline if it is mid-flight, so a skip
    // pressed during the ceremony interrupts it instead of racing it.
    gsap.to(overlay, { opacity: 0, duration: 0.4, ease: "power2.out", onComplete: finish });
  }, [finish, stopFloat]);

  // Escape skips — the interrupt path for keyboard users, mid-ceremony too.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") skip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [skip]);

  useEffect(() => {
    return () => {
      timelineRef.current?.kill();
      floatRef.current?.kill();
      if (safetyTimerRef.current !== null) window.clearTimeout(safetyTimerRef.current);
    };
  }, []);

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label="Wedding invitation — tap to open"
      className="grain safe-overlay fixed inset-0 z-[90] flex flex-col overflow-x-hidden overflow-y-auto bg-ivory px-4"
    >
      <OpeningAtmosphere />

      {/* Screen-reader status for the open / skip transition. */}
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {/* m-auto centres the card when it fits and lets short viewports
          scroll instead of clipping the top; pb-24 keeps content clear of
          the absolute Skip / Sound controls at the bottom. */}
      <div className="relative z-10 m-auto flex w-full max-w-xl flex-col items-center pb-24 pt-6 sm:pt-8 lg:max-w-2xl lg:pt-10">
        <div ref={headerRef} className="flex w-full flex-col items-center">
          {/* Monogram mark — thin gold ring only. */}
          <h1
            data-open-anim
            className="monogram-ring relative mt-1 h-24 w-24 sm:h-28 sm:w-28"
          >
            <span className="font-display text-[1.75rem] font-medium leading-none tracking-wide text-gold-deep sm:text-[2rem]">
              {wedding.couple.monogram}
            </span>
          </h1>
          {/* Eyebrow flanked by hairline rules. */}
          <p data-open-anim className="mt-5 flex items-center justify-center gap-3 text-center">
            <span aria-hidden="true" className="h-px w-8 bg-gold/60 sm:w-12" />
            <span className="eyebrow max-[360px]:text-[0.6rem] max-[360px]:tracking-[0.28em]">{wedding.projectName}</span>
            <span aria-hidden="true" className="h-px w-8 bg-gold/60 sm:w-12" />
          </p>
          <p
            data-open-anim
            className="mt-3 text-center font-display text-[clamp(2rem,9vw,3.25rem)] italic leading-[1.05] text-ink lg:text-6xl"
          >
            {wedding.concept}
          </p>
          <p
            data-open-anim
            className="mt-3 text-center font-mono text-[0.65rem] uppercase leading-relaxed tracking-[0.3em] text-stone max-[360px]:tracking-[0.22em] sm:text-[0.7rem]"
          >
            {wedding.couple.tagline}
          </p>
          <div data-open-anim aria-hidden="true" className="rule-ornament mt-5">
            <span className="text-[0.55rem] leading-none">◆</span>
          </div>
        </div>

        {/* THE INVITATION CARD — the opening itself. No envelope: the
            card stands alone, whole and readable, on the hall backdrop. */}
        <button
          type="button"
          ref={openButtonRef}
          onClick={open}
          aria-label="Tap to open the invitation"
          aria-disabled={opening}
          className="group mt-5 block cursor-pointer touch-manipulation bg-transparent p-2 outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-4 focus-visible:ring-offset-ivory sm:mt-6 lg:mt-8"
          data-open-anim
        >
          <span
            ref={cardRef}
            className="relative flex aspect-[8/5] w-[min(420px,88vw)] flex-col items-center justify-center gap-1 rounded-[3px] border border-gold/40 bg-paper px-4 py-3 text-center shadow-[0_24px_50px_rgba(36,34,31,0.22)] will-change-transform lg:w-[min(520px,58vw)]"
          >
            {/* Double gold edge trim — hairline frame inside the card. */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-[6px] rounded-[2px] border border-[#b08d4f]/50"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-[10px] rounded-[1px] border border-[#c9a86a]/35"
            />
            <span className="font-mono text-[0.6rem] tracking-[0.35em] text-gold">
              TOGETHER WITH THEIR FAMILIES
            </span>
            <span className="font-display text-[clamp(1.5rem,7vw,2.25rem)] font-semibold leading-tight text-ink">
              {wedding.couple.names}
            </span>
            <span className="h-px w-16 bg-gold/70" />
            <span className="font-mono text-[0.7rem] tracking-[0.25em] text-stone">
              {wedding.date.display}
            </span>
            <span className="font-mono text-[0.65rem] tracking-[0.3em] text-gold">
              18 · 12 · 2026
            </span>
          </span>
        </button>

        <p
          ref={ctaRef}
          data-open-anim
          className="mt-5 flex flex-col items-center gap-4 text-center sm:mt-6"
        >
          <span className="relative grid h-24 w-24 place-items-center">
            <span
              aria-hidden="true"
              className="tap-pulse-ring absolute inset-0 rounded-full border border-gold/60"
            />
            <span
              aria-hidden="true"
              className="absolute inset-3 rounded-full border border-gold/25"
            />
            <span aria-hidden="true" className="absolute -top-2 text-[0.6rem] leading-none text-gold">
              ✦
            </span>
            <span aria-hidden="true" className="absolute -bottom-2 text-[0.6rem] leading-none text-gold">
              ✦
            </span>
            <span className="relative font-mono text-[0.7rem] leading-relaxed tracking-[0.35em] text-stone">
              TAP TO OPEN
            </span>
          </span>
          <span className="flex flex-col items-center gap-2">
            <span aria-hidden="true" className="h-5 w-px bg-gold/60" />
            <svg
              aria-hidden="true"
              viewBox="0 0 20 30"
              className="h-7 w-5 text-stone"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
            >
              <rect x="1.5" y="1.5" width="17" height="27" rx="8.5" />
              <line x1="10" y1="6.5" x2="10" y2="10.5" />
            </svg>
            <span className="font-mono text-[0.6rem] tracking-[0.35em] text-stone">
              SCROLL FOR MORE
            </span>
          </span>
        </p>
      </div>

      {/* Skip + mute controls — stay usable (and focusable) while the
          ceremony runs, so Skip / Escape can interrupt it at any point. */}
      <div className="absolute inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-10 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 sm:gap-x-6">
        <button
          type="button"
          onClick={skip}
          className="flex items-center gap-1.5 rounded-md bg-transparent px-2 py-1.5 text-sm font-medium text-stone underline underline-offset-4 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-gold sm:px-3 sm:py-2"
        >
          <X className="h-4 w-4" aria-hidden="true" />
          Skip invitation
        </button>
        <button
          type="button"
          onClick={() => {
            setMuted((m) => {
              mutedRef.current = !m;
              return !m;
            });
          }}
          aria-pressed={muted}
          aria-label={muted ? "Unmute opening sound" : "Mute opening sound"}
          className="flex items-center gap-1.5 rounded-full border border-gold/50 bg-paper/70 px-2.5 py-1.5 text-sm font-medium text-stone outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-gold sm:px-3 sm:py-2"
        >
          {muted ? (
            <VolumeX className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4" aria-hidden="true" />
          )}
          {muted ? "Muted" : "Sound on"}
        </button>
      </div>
    </div>
  );
}
