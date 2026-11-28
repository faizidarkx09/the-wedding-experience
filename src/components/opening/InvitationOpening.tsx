"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import { Volume2, VolumeX, X } from "lucide-react";
import { gsap, registerGsap } from "@/animations/gsap";
import { wedding } from "@/config/wedding";
import WaxSeal from "./WaxSeal";
import FloralSprig from "./atmosphere/FloralSprig";
import { playChime, playRustle, playSwell } from "./sound";
import { prefersReducedMotion, webglAvailable, type OpenPhase } from "./openingPhase";
import OpeningAtmosphere from "./atmosphere/OpeningAtmosphere";

/**
 * The 3D invitation opening.
 *
 * THE CARD-TUCK RULE (learned from past rejections): at rest the invitation
 * card sits fully INSIDE the envelope — its top edge is below the envelope's
 * top edge and it is covered by the closed flap and the front pocket. It
 * slides up out of the envelope ONLY after the guest taps to open.
 *
 * Sequence: monogram fades in → envelope floats in → "TAP TO OPEN" →
 * tap: wax seal breaks → flap rotates open in 3D → card rises out →
 * card expands and the overlay dissolves into the site. DOM FALLBACK
 * CARD RULE (fix 2026-11-28, from the user's phone screenshot): the
 * rising card must pass IN FRONT of the pocket (z-50 at rise start,
 * raised from z-10 only once the ceremony starts, so at rest it stays
 * tucked inside) and rise DEEP enough (yPercent -112) that its whole
 * body clears the envelope top edge before it expands — the old
 * yPercent -64 left ~40% of the card behind the pocket, whose V-notch
 * diagonals sliced "MAHER & ELARA" / "TOGETHER WITH THEIR FAMILIES"
 * mid-glyph. SEAL ROUND-2 (2026-11-28): z-50 at rise start was NOT
 * enough — the flap uncovers the pocket's V-notch at ~0.84s, half a
 * second BEFORE the rise starts, so the card still showed sliced
 * through the notch (round-1 QA, 1.38s frame). The card is now hidden
 * (opacity 0) from the tap until the rise starts, so the notch shows
 * only the empty envelope interior while the flap opens; it fades back
 * in (0.2s) exactly as it starts rising, in front of the pocket.
 * The overlay fade is delayed until after a full-visibility hold, so
 * the whole card is seen before it dissolves.
 * path the overlay fade is GATED on the scene reporting the card fully
 * risen + expanded on a rendered frame (onRevealReady) — the fade
 * never runs on the GSAP clock alone, so the card cannot vanish
 * mid-ceremony; a 5s tap-time wall-clock safety timer (independent
 * of GSAP — Lane 2b) dissolves the overlay if the scene never reports. GSAP timeline, guarded against double execution,
 * interruptible (Skip / Escape at any point), skip-able.
 * Sound (a soft two-note chime) plays only after the tap, and only if unmuted.
 *
 * COORDINATION NOTE (Lane 2 — orchestration): the ceremony runs on one
 * of two paths, chosen once on mount. WebGL path — Envelope3D (R3F)
 * renders the envelope inside the open button and is driven by the
 * shared `OpenPhase` state from ./openingPhase ("idle" → "seal-breaking"
 * → "seal-broken" → "flap-open" → "card-rising" → "expanding" → "done");
 * the DOM envelope is unmounted and WaxSeal is not rendered (the R3F
 * scene owns the seal). Fallback path (no WebGL, reduced motion, or
 * low-power) — the CSS-3D DOM envelope below + WaxSeal `state` prop,
 * animated by the GSAP timeline, exactly as before; phase stays "idle".
 * The R3F canvas is pointer-events-none so taps always reach the button.
 */

// Heavy WebGL scene — dynamic import, never blocks the opening.
// The R3F lane owns Envelope3D's props; this cast pins the phase
// contract from ./openingPhase so this file typechecks (and the old
// ambient-only scene safely ignores the extra prop at runtime) even
// while that rewrite is still landing.
const Envelope3D = dynamic(() => import("./Envelope3D"), { ssr: false });
const Envelope3DScene = Envelope3D as unknown as ComponentType<{
  phase: OpenPhase;
  onRevealReady?: () => void;
}>;

// Sound lives in ./sound (playChime / playRustle / playSwell) — imported
// above. All three play only after the tap, and only if unmuted.

// ------------------------------------------------------------------
// FlapPalmette — DOM mirror of the 3D face's ornate palmette motif
// (see three/textures.ts drawPalmette): five curved fronds with
// paired leaflets, scroll volutes at the base, a bud at the top and
// berries tucked between the fronds. ViewBox 0 0 160 104, origin at
// the flap apex (80, 100); fronds rise toward the top edge. Visuals
// only — no refs, no state, no animation.
// ------------------------------------------------------------------

/** One pointed leaflet, base at the origin, tip pointing up (-y). */
const PALMETTE_LEAFLET_D =
  "M0 0 C 3.5 -4, 4 -9, 0 -14 C -4 -9, -3.5 -4, 0 0 Z";

function FlapPalmette({ fill, stroke }: { fill: string; stroke: string }): React.JSX.Element {
  // [x, y, rotation, scale] — leaflet pairs along each frond, plus a
  // terminal leaflet at each frond tip.
  const leaflets: Array<[number, number, number, number]> = [
    // Centre frond.
    [80, 84, -38, 1],
    [80, 84, 38, 1],
    [80, 66, -38, 1],
    [80, 66, 38, 1],
    [80, 48, -38, 0.95],
    [80, 48, 38, 0.95],
    [80, 32, -36, 0.9],
    [80, 32, 36, 0.9],
    [80, 20, 0, 1.2],
    // Inner-right frond.
    [86, 84, -52, 1],
    [86, 84, 18, 1],
    [93, 66, -55, 1],
    [93, 66, 15, 1],
    [99, 48, -58, 0.95],
    [99, 48, 12, 0.95],
    [102, 32, -14, 1.15],
    // Inner-left frond (mirror of inner-right).
    [74, 84, -18, 1],
    [74, 84, 52, 1],
    [67, 66, -15, 1],
    [67, 66, 55, 1],
    [61, 48, -12, 0.95],
    [61, 48, 58, 0.95],
    [58, 32, 14, 1.15],
    // Outer-right frond.
    [92, 88, -72, 1],
    [92, 88, -8, 1],
    [105, 73, -75, 1],
    [105, 73, -12, 1],
    [117, 58, -78, 0.95],
    [117, 58, -16, 0.95],
    [126, 44, -40, 1.1],
    // Outer-left frond (mirror of outer-right).
    [68, 88, 8, 1],
    [68, 88, 72, 1],
    [55, 73, 12, 1],
    [55, 73, 75, 1],
    [43, 58, 16, 0.95],
    [43, 58, 78, 0.95],
    [34, 44, 40, 1.1],
  ];
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Curved frond stems + base scroll volutes. */}
      <g fill="none" stroke={stroke} strokeWidth="1.6">
        <path d="M80 100 C 79 76, 81 50, 80 22" />
        <path d="M80 100 C 90 80, 98 58, 102 34" />
        <path d="M80 100 C 70 80, 62 58, 58 34" />
        <path d="M80 100 C 96 84, 114 66, 126 44" />
        <path d="M80 100 C 64 84, 46 66, 34 44" />
        <path d="M66 97 C 56 96, 50 88, 54 81 C 57 76, 65 76, 66 82 C 67 86, 62 88, 60 85" />
        <path d="M94 97 C 104 96, 110 88, 106 81 C 103 76, 95 76, 94 82 C 93 86, 98 88, 100 85" />
      </g>
      {/* Paired leaflets along the fronds. */}
      <g fill={fill} stroke={stroke} strokeWidth="1.1">
        {leaflets.map(([x, y, r, s], i) => (
          <path
            key={i}
            d={PALMETTE_LEAFLET_D}
            transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}
          />
        ))}
      </g>
      {/* Berries tucked between the fronds + the top bud. */}
      <g fill={stroke} stroke="none">
        <circle cx="63" cy="78" r="2.2" />
        <circle cx="97" cy="78" r="2.2" />
        <circle cx="53" cy="62" r="1.9" />
        <circle cx="107" cy="62" r="1.9" />
        <circle cx="80" cy="9" r="2.2" />
      </g>
    </g>
  );
}

export default function InvitationOpening({ onComplete }: { onComplete: () => void }) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const envelopeRef = useRef<HTMLDivElement>(null);
  const flapRef = useRef<HTMLDivElement>(null);
  const letterRef = useRef<HTMLDivElement>(null);
  const sealWrapRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLParagraphElement>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const floatRef = useRef<gsap.core.Tween | null>(null);
  const runningRef = useRef(false);
  const doneRef = useRef(false);
  /** Set by the R3F scene (via markRevealReady) on the first rendered
   * frame where the card has fully risen + expanded. The overlay fade
   * waits for it — see fadeWhenReady (Lane 2 tap-vanish fix). */
  const revealReadyRef = useRef(false);
  /** Wall time of the tap, for the fade safety net. */
  const tapTimeRef = useRef(0);
  /** Pending fadeWhenReady re-poll, so skip/unmount can cancel it. */
  const fadeTimerRef = useRef<number | null>(null);
  /** Set once the overlay fade tween starts, so the fade can never be
   * started twice (the timeline poll and the safety timer can both
   * reach fadeWhenReady). */
  const fadeStartedRef = useRef(false);
  /** Tap-time wall-clock safety timer (Lane 2b hardening): scheduled
   * in open() with setTimeout, INDEPENDENT of the GSAP timeline. The
   * old safety only started polling from the timeline at 2.55s — if
   * GSAP ticks starve on a loaded device, the poll never starts and
   * the overlay traps the guest. This timer guarantees fadeWhenReady
   * is called 5s after the tap no matter what the timeline does. */
  const safetyTimerRef = useRef<number | null>(null);
  const [seal, setSeal] = useState<"intact" | "breaking" | "broken">("intact");
  const [opening, setOpening] = useState(false);
  /** Shared ceremony phase — drives <Envelope3DScene phase={phase} />
   * on the WebGL path; stays "idle" on the DOM fallback path. */
  const [phase, setPhase] = useState<OpenPhase>("idle");
  /** Render path, decided once on mount (see entrance effect). False
   * until then, so the first paint is the DOM fallback. */
  const [useWebGL, setUseWebGL] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  /** The idle float tween also writes `y` on the envelope — it must be dead
   * before the opening timeline (or a skip fade) touches the same element,
   * or the two tweens fight over `y` for the rest of the ceremony. */
  const stopFloat = useCallback(() => {
    floatRef.current?.kill();
    floatRef.current = null;
  }, []);

  // Entrance: monogram + envelope fade/float in. The render path is
  // decided once here, on mount (client-only — no window on the server):
  // WebGL only when a context exists AND motion is full AND the device
  // is not low-power. Low-power = a narrow viewport on a ≤4-core device,
  // or the user asked the browser to save data.
  useEffect(() => {
    registerGsap();
    const reduced = prefersReducedMotion();
    const lowPower =
      (window.innerWidth < 640 && (navigator.hardwareConcurrency ?? Infinity) <= 4) ||
      Boolean(
        (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData,
      );
    const webgl = webglAvailable() && !reduced && !lowPower;
    setUseWebGL(webgl);
    // No auto-focus on mount: Blink treats programmatic focus on fresh
    // load as :focus-visible, so focusing here paints the gold
    // focus-visible ring in the as-loaded rest state (R3-1). Keyboard
    // users still reach the envelope — see the one-time Tab listener
    // below, which focuses it only after the user starts tabbing.
    if (reduced) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        "[data-open-anim]",
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0, duration: 1, stagger: 0.18, ease: "power3.out", delay: 0.15 },
      );
      // Idle float is DOM-fallback only: on the WebGL path the R3F
      // scene floats the envelope itself, and a DOM tween on the same
      // element would fight it. envelopeRef is null once the DOM
      // envelope unmounts, so guard the target as well.
      if (!webgl && envelopeRef.current) {
        floatRef.current = gsap.to(envelopeRef.current, {
          y: -8,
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

  // Keyboard-modality gate for the envelope button (R3-1): focus it only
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
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    onCompleteRef.current();
  }, [stopFloat]);

  const markRevealReady = useCallback(() => {
    revealReadyRef.current = true;
  }, []);

  /**
   * Fade the overlay ONLY once the 3D scene has rendered the card
   * fully risen + expanded (Lane 2 tap-vanish fix). The old code faded
   * on the GSAP clock at 2.55s while the damped scene lagged ~1.5s
   * behind it, so the card never visibly left the envelope before the
   * overlay dissolved. Safety net: if the scene never reports (e.g.
   * the WebGL context is lost mid-ceremony) the overlay still
   * dissolves 5s after the tap — the guest is never trapped on the
   * opening. Two independent triggers reach this function: the
   * timeline calls it at 2.55s (then it polls every 100ms), and the
   * tap-time wall-clock safety timer calls it at 5s even if GSAP
   * ticks starve and the timeline never gets there (Lane 2b
   * hardening). Single-fire via fadeStartedRef; Skip cancels it.
   */
  const fadeWhenReady = useCallback(() => {
    if (doneRef.current || fadeStartedRef.current) return;
    if (revealReadyRef.current || performance.now() - tapTimeRef.current > 5000) {
      fadeStartedRef.current = true;
      if (safetyTimerRef.current !== null) {
        window.clearTimeout(safetyTimerRef.current);
        safetyTimerRef.current = null;
      }
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
      gsap.to(overlayRef.current, {
        opacity: 0,
        duration: 0.7,
        ease: "power2.inOut",
        onComplete: () => {
          setPhase("done");
          finish();
        },
      });
      return;
    }
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current);
    }
    fadeTimerRef.current = window.setTimeout(fadeWhenReady, 100);
  }, [finish]);

  const open = useCallback(() => {
    if (runningRef.current || doneRef.current) return;
    runningRef.current = true;
    tapTimeRef.current = performance.now();
    revealReadyRef.current = false;
    fadeStartedRef.current = false;
    // Tap-time wall-clock safety net (Lane 2b): independent of the
    // GSAP timeline — if GSAP ticks starve, the timeline's 2.55s
    // fadeWhenReady never fires, but this timer still calls it at
    // 5s, so the overlay can never trap the guest. finish()/skip()
    // clear it; fadeWhenReady clears it once the fade starts.
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
    }
    safetyTimerRef.current = window.setTimeout(() => fadeWhenReady(), 5000);
    setOpening(true);
    setAnnouncement("Opening your invitation.");
    if (!mutedRef.current) playChime();

    if (prefersReducedMotion()) {
      // Reduced motion: show the WHOLE card statically instead of
      // skipping it into invisibility — seal broken, flap open, card
      // fully risen in front of the pocket — hold it for a beat so the
      // guest actually sees the invitation, then dissolve the overlay.
      // (Skip still exits instantly via skip(), which bypasses this.)
      setSeal("broken");
      if (sealWrapRef.current) gsap.set(sealWrapRef.current, { opacity: 0 });
      if (flapRef.current)
        gsap.set(flapRef.current, { rotationX: 180, transformPerspective: 1200 });
      if (letterRef.current)
        gsap.set(letterRef.current, { yPercent: -112, zIndex: 50 });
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
      onComplete: () => {
        // DOM fallback: the timeline IS the ceremony — finish when it
        // ends. WebGL path: finish() is driven by fadeWhenReady (the
        // card-reveal gate), never by this clock.
        if (!useWebGL) finish();
      },
    });
    timelineRef.current = tl;

    // The CTA fade hides TAP TO OPEN + SCROLL FOR MORE together.
    tl.to(ctaRef.current, { opacity: 0, duration: 0.3 }, 0);

    if (useWebGL) {
      // WebGL path: the timeline is the clock — it advances the shared
      // phase at the same time points the DOM timeline used, and the
      // R3F scene animates seal / flap / card from the phase. The
      // overlay fade is NOT on this clock: fadeWhenReady (at 2.55s)
      // waits until the scene has actually rendered the card fully
      // risen + expanded, so the card can never vanish mid-ceremony.
      tl.add(() => setPhase("seal-breaking"), 0.1)
        .add(() => setPhase("seal-broken"), 0.45)
        .add(() => {
          setPhase("flap-open");
          if (!mutedRef.current) playRustle();
        }, 0.6)
        .add(() => {
          setPhase("card-rising");
          if (!mutedRef.current) playSwell();
        }, 1.35)
        .add(() => setPhase("expanding"), 2.3)
        .add(fadeWhenReady, 2.55);
      return;
    }

    // DOM fallback path: the CSS-3D envelope + WaxSeal, as before.
    setSeal("breaking");
    tl.to(sealWrapRef.current, { scale: 1.12, duration: 0.35, ease: "power2.out" }, 0.1)
      // Seal Round-2 — hide the card the instant the ceremony starts.
      // The card is fully covered at rest (flap + pocket), so this is
      // a visual no-op — but once the flap rotates open (0.6–1.5s) its
      // projected triangle stops covering the pocket's V-notch (~0.84s,
      // when the flap passes ~22°), and the card still sitting behind
      // the pocket (z-10) shows through the notch with "TOGETHER WITH
      // THEIR FAMILIES" / "Maher & Elara" sliced mid-glyph until the
      // rise starts (1.35s) — the exact composition of the user's
      // complaint, caught again in round-1 QA at 1.38s. Hidden here,
      // the notch shows only the empty envelope interior while the
      // flap opens — no sliced text on any frame, even if a GSAP
      // callback lands a frame late. The card reappears (z-50, in
      // front of the pocket) exactly as it starts rising.
      .add(() => {
        if (letterRef.current) gsap.set(letterRef.current, { opacity: 0 });
      }, 0.1)
      .add(() => setSeal("broken"), 0.45)
      .to(sealWrapRef.current, { opacity: 0, duration: 0.4 }, 0.55)
      // Flap rotates open around its top edge in 3D perspective.
      .add(() => {
        if (!mutedRef.current) playRustle();
      }, 0.6)
      .to(
        flapRef.current,
        { rotationX: 180, duration: 0.9, ease: "power3.inOut", transformPerspective: 1200 },
        0.6,
      )
      // The card rises OUT of the envelope — only now, after the tap.
      // IN FRONT of the pocket: raise it to z-50 at rise start (from
      // z-10 at rest, so the tuck is preserved) and fade it back in
      // over 0.2s as the rise begins, so it is never seen behind the
      // pocket — the Round-2 hide above keeps it invisible while the
      // flap is opening, and the fade softens its reappearance as it
      // starts moving. DEEP rise: yPercent -112 moves the card
      // 1.12 × 86% ≈ 96% of the envelope height, so its bottom edge
      // ends ~6% ABOVE the envelope top — the whole card is clear of
      // the pocket before it expands. The old -64 left ~40% still
      // behind the pocket. Hold at full opacity (rise ends 2.50,
      // envelope fade starts 3.00), then expand + dissolve together
      // with the overlay (overlay fade 3.30, not 2.55) so the card is
      // never half-inside when fading.
      .add(() => {
        if (!mutedRef.current) playSwell();
        if (letterRef.current) gsap.set(letterRef.current, { zIndex: 50 });
      }, 1.35)
      .to(letterRef.current, { opacity: 1, duration: 0.2, ease: "power1.out" }, 1.35)
      .to(letterRef.current, { yPercent: -112, duration: 1.15, ease: "power3.inOut" }, 1.35)
      // Card expands toward the viewer as the overlay dissolves.
      .to(
        letterRef.current,
        { scale: 1.35, duration: 0.7, ease: "power2.in" },
        2.85,
      )
      .to(envelopeRef.current, { opacity: 0, y: 30, scale: 0.94, duration: 0.7 }, 3.0)
      .to(overlayRef.current, { opacity: 0, duration: 0.7, ease: "power2.inOut" }, 3.3);
  }, [finish, stopFloat, useWebGL, fadeWhenReady]);

  const skip = useCallback(() => {
    if (doneRef.current) return;
    runningRef.current = true;
    setOpening(true);
    setAnnouncement("Skipping the invitation.");
    stopFloat();
    // Cancel a pending reveal-gated fade — skip fades now, itself.
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    // Interrupt mid-ceremony: the R3F scene jumps straight to its end
    // state; the DOM fallback never leaves "idle".
    if (useWebGL) setPhase("done");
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
  }, [finish, stopFloat, useWebGL]);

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
      if (fadeTimerRef.current !== null) window.clearTimeout(fadeTimerRef.current);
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

      {/* m-auto centres the ceremony when it fits and lets short viewports
          scroll instead of clipping the top; pb-24 keeps content clear of
          the absolute Skip / Sound controls at the bottom. */}
      <div className="relative z-10 m-auto flex w-full max-w-xl flex-col items-center pb-24 pt-6 sm:pt-8 lg:max-w-2xl lg:pt-10">
        {/* Monogram mark — thin gold ring + delicate floral sprig. */}
        <h1
          data-open-anim
          className="monogram-ring relative mt-1 h-24 w-24 sm:h-28 sm:w-28"
        >
          <span className="font-display text-[1.75rem] font-medium leading-none tracking-wide text-gold-deep sm:text-[2rem]">
            {wedding.couple.monogram}
          </span>
          <svg
            aria-hidden="true"
            viewBox="0 0 40 56"
            className="pointer-events-none absolute -right-2 -top-3 h-14 w-10 text-gold"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            strokeLinecap="round"
          >
            <path d="M20 54C20 40 19 28 13 14" />
            <path d="M19 46c7-2 11-8 11-14-6 1-10 7-11 14Z" />
            <path d="M19 34c-6-2-10-7-10-13 6 1 9 6 10 13Z" />
            <path d="M17 24c5-3 8-8 8-13-5 1-8 6-8 13Z" />
            <circle cx="13" cy="12" r="1.4" fill="currentColor" stroke="none" />
            <circle cx="26" cy="20" r="1.2" fill="currentColor" stroke="none" />
            <circle cx="9" cy="30" r="1.2" fill="currentColor" stroke="none" />
          </svg>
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

        {/* Envelope scene — the card is tucked INSIDE at rest. */}
        <button
          type="button"
          ref={openButtonRef}
          onClick={open}
          aria-label="Tap to open the invitation"
          aria-disabled={opening}
          className="group mt-5 block cursor-pointer touch-manipulation bg-transparent p-2 outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-4 focus-visible:ring-offset-ivory sm:mt-6 lg:mt-8"
          data-open-anim
        >
          {useWebGL ? (
            /* WebGL path: the R3F envelope fills this box; the canvas is
               pointer-events-none (inside the scene and on this wrapper)
               so the tap always reaches the button. The card is tucked
               inside the R3F envelope at rest, exactly as in the DOM
               fallback — it rises only when phase advances past the tap. */
            <span className="pointer-events-none relative block aspect-[8/5] w-[min(400px,84vw)]">
              <Envelope3DScene phase={phase} onRevealReady={markRevealReady} />
            </span>
          ) : (
            <span className="block [perspective:1200px]">
            <span
              ref={envelopeRef}
              className="relative block aspect-[8/5] w-[min(400px,86vw)] rounded-md shadow-[0_24px_50px_rgba(36,34,31,0.22)] lg:w-[min(520px,58vw)]"
              style={{ background: "#EFE9DE" }}
            >
              {/* Envelope back */}
              <span className="absolute inset-0 rounded-md border border-gold/40 bg-cream" />

              {/* THE CARD — fully inside the envelope at rest:
                  top 4% / bottom 10% keep it within the envelope bounds,
                  and the flap + pocket cover it completely. */}
              <span
                ref={letterRef}
                className="absolute inset-x-[5%] bottom-[10%] top-[4%] z-10 flex flex-col items-center justify-center gap-1 rounded-[3px] bg-paper px-4 py-3 text-center shadow-[0_2px_12px_rgba(36,34,31,0.14)] will-change-transform"
              >
                <span className="font-mono text-[0.6rem] tracking-[0.35em] text-gold">
                  TOGETHER WITH THEIR FAMILIES
                </span>
                <span className="font-display text-[clamp(1.4rem,6vw,2rem)] font-semibold leading-tight text-ink">
                  {wedding.couple.names}
                </span>
                <span className="h-px w-16 bg-gold/70" />
                <span className="font-mono text-[0.7rem] tracking-[0.25em] text-stone">
                  {wedding.date.display}
                </span>
              </span>

              {/* Front pocket — the V-cut panel the card slides out from behind.
                  Corner sprigs (same thin-line gold motif as the 3D face
                  texture) rise from the pocket's lower corners — large
                  and clearly visible, not delicate. */}
              <span
                aria-hidden="true"
                className="absolute inset-0 z-20 rounded-md bg-[#E7DECB]"
                style={{
                  clipPath: "polygon(0 0, 50% 52%, 100% 0, 100% 100%, 0 100%)",
                }}
              >
                <FloralSprig className="absolute bottom-[3%] left-[4%] h-[58%] w-auto opacity-90" />
                <FloralSprig
                  flip
                  className="absolute bottom-[3%] right-[4%] h-[58%] w-auto opacity-90"
                />
              </span>
              <span
                aria-hidden="true"
                className="absolute inset-0 z-20 rounded-md border border-gold/25"
                style={{
                  clipPath: "polygon(0 0, 50% 52%, 100% 0, 100% 100%, 0 100%)",
                }}
              />

              {/* Flap — rotates open around its top edge. The palmette
                  centrepiece + gold fold lines live INSIDE the flap so
                  they rotate with it; the double-stroke (pale highlight
                  offset over gold) mimics the 3D face's emboss. */}
              <span
                ref={flapRef}
                aria-hidden="true"
                className="absolute inset-x-0 top-0 z-30 h-[56%] will-change-transform"
                style={{
                  clipPath: "polygon(0 0, 100% 0, 50% 100%)",
                  background: "#F3ECDD",
                  transformOrigin: "top center",
                  backfaceVisibility: "hidden",
                }}
              >
                {/* Gold fold lines along the flap's diagonal edges. */}
                <svg
                  viewBox="0 0 100 56"
                  preserveAspectRatio="none"
                  className="absolute inset-0 h-full w-full"
                >
                  <g
                    stroke="#b08d4f"
                    strokeWidth="1.5"
                    vectorEffect="non-scaling-stroke"
                    opacity="0.55"
                  >
                    <line x1="0" y1="0" x2="50" y2="56" />
                    <line x1="100" y1="0" x2="50" y2="56" />
                  </g>
                </svg>
                {/* Central palmette — ORNATE fan mirroring the 3D face
                    motif: five curved fronds (centre + two mirrored
                    pairs) with paired leaflets, scroll volutes at the
                    base, a bud at the top and berries tucked between
                    the fronds. Origin at the flap apex (80, 100);
                    fronds reach up toward the top edge and out across
                    the flap. Rendered twice — a pale highlight offset
                    under the gold — so it reads embossed at 390px. */}
                <svg
                  viewBox="0 0 160 104"
                  className="absolute left-1/2 top-[4%] w-[25%] -translate-x-1/2 opacity-60"
                >
                  <g transform="translate(1.5 1.8)" opacity="0.5">
                    <FlapPalmette fill="#fffdf6" stroke="#fffdf6" />
                  </g>
                  <FlapPalmette fill="#dcc79c" stroke="#a98548" />
                </svg>
              </span>

              {/* Double gold edge trim — hairline frame around the whole
                  envelope, UNDER the wax seal (z-40) and above flap /
                  pocket; border-only so it never covers the card. */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-[4px] z-[35] rounded-[3px] border border-[#b08d4f]/50"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-[8px] z-[35] rounded-[2px] border border-[#c9a86a]/35"
              />

              {/* Wax seal at the flap tip — 76px: 22.7% of the 335px
                  envelope at 390px, inside the 22–26% band (was 72px /
                  21.5%). */}
              <span
                ref={sealWrapRef}
                className="absolute left-1/2 top-[52%] z-40 -translate-x-1/2 -translate-y-1/2"
              >
                <WaxSeal state={seal} size={76} />
              </span>
            </span>
          </span>
          )}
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
