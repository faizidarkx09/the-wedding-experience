import {
  EASE,
  EASE_CINEMATIC,
  EASE_SOFT,
  EASE_SWIFT,
  createContext,
  createMatchMedia,
  gsap,
  prefersReducedMotion,
  refreshScrollTriggers,
  registerGsap,
  setFinalState,
} from "./gsap";
import { presets } from "./presets";

export {
  attachCardHover,
  animateImageReveal,
  animateRevealUp,
  animateSectionReveal,
  animateTextReveal,
  presets,
  revealOnScroll,
  sectionReveal,
  splitText,
} from "./presets";
export type { PresetVars, SplitTextResult, TextSplitMode } from "./presets";
export {
  EASE,
  EASE_CINEMATIC,
  EASE_SLOW,
  EASE_SOFT,
  EASE_SWIFT,
  createContext,
  createMatchMedia,
  gsap,
  prefersReducedMotion,
  refreshScrollTriggers,
  registerGsap,
  setFinalState,
} from "./gsap";
export { ScrollTrigger } from "./gsap";

/**
 * Shared timelines — the site's sequenced entrances, built once here so
 * hero / opening / story / events / gallery all share one choreography
 * instead of each component re-inventing delays.
 *
 * Interruptible by design:
 *  - every helper returns a PAUSED timeline; the caller decides when it
 *    plays, so a tap / skip / unmount can intervene before a frame runs;
 *  - `skipTimeline(tl)` jumps to the end state (firing onComplete, so a
 *    "finished" callback still runs — the skip path);
 *  - `killTimeline(tl)` kills and reverts, restoring pre-animation inline
 *    styles (the unmount path);
 *  - under reduced motion every helper sets final states and returns an
 *    empty paused timeline, so callers can still call .play() / .kill()
 *    on it safely.
 *
 * All GSAP work here is client-side only: call these helpers inside a
 * useEffect (after mount), inside gsap.context(), never during render.
 */

/** Build a paused timeline with the site's default ease. */
export function createTimeline(vars: gsap.TimelineVars = {}): gsap.core.Timeline {
  registerGsap();
  return gsap.timeline({ paused: true, defaults: { ease: EASE }, ...vars });
}

/**
 * Interrupt a timeline by jumping it to its end state. onComplete fires,
 * so the sequence's "finished" logic still runs. Use for Skip buttons.
 */
export function skipTimeline(tl: gsap.core.Timeline): void {
  tl.pause();
  tl.progress(1);
}

/** Kill a timeline and revert its inline styles. Use on unmount. */
export function killTimeline(tl: gsap.core.Timeline): void {
  tl.kill();
  tl.revert();
}

/* ------------------------------------------------------------------ */
/* Hero sequence — mirrors CinematicHero's entrance.                   */
/* ------------------------------------------------------------------ */

export interface HeroSequenceTargets {
  /** Full-screen photo wrapper (clip-path wipe). */
  imageWrap?: gsap.TweenTarget;
  /** Inner photo (scale settle 1.18 → 1.06). */
  image?: gsap.TweenTarget;
  /** Name letters (staggered rise). */
  letters?: gsap.TweenTarget;
  /** Decorative SVG line (stroke draw). */
  line?: gsap.TweenTarget;
  /** Date / location / tagline fades. */
  fades?: gsap.TweenTarget;
}

export interface HeroSequenceOptions {
  /** Pre-measured line length; measured via getTotalLength() if omitted. */
  lineLength?: number;
  /** Extra delay before the sequence starts. Default 0. */
  delay?: number;
  /** Called when the sequence completes. */
  onComplete?: () => void;
}

/**
 * Hero entrance, paused: image clip-wipe (1.4s, power4.inOut) → photo
 * scale settle (1.8s) → name letters stagger in (0.9s, 0.045s stagger)
 * → line draws (1.2s) → date/location fades (0.9s, 0.15s stagger).
 * Missing targets are skipped, so a section can use a subset.
 * The 1.4s / 1.8s image timings are the hero's cinematic override of
 * the generic 1.1s imageReveal preset — deliberate, not a drift.
 * Reduced motion: final states are set and an empty timeline returns.
 */
export function heroSequence(
  targets: HeroSequenceTargets,
  options: HeroSequenceOptions = {},
): gsap.core.Timeline {
  const { lineLength, delay = 0, onComplete } = options;
  if (prefersReducedMotion()) {
    if (targets.imageWrap) setFinalState(targets.imageWrap, { clipPath: "inset(0% 0% 0% 0%)" });
    if (targets.image) setFinalState(targets.image, { scale: 1.06 });
    if (targets.letters) setFinalState(targets.letters, { opacity: 1, y: 0, rotateX: 0 });
    if (targets.line) setFinalState(targets.line, { strokeDashoffset: 0 });
    if (targets.fades) setFinalState(targets.fades, { opacity: 1, y: 0 });
    return gsap.timeline({ paused: true });
  }

  const tl = createTimeline({ delay, onComplete });

  if (targets.imageWrap) {
    tl.fromTo(
      targets.imageWrap,
      { clipPath: "inset(100% 0% 0% 0%)" },
      { clipPath: "inset(0% 0% 0% 0%)", duration: 1.4, ease: EASE_CINEMATIC },
      0.1,
    );
  }
  if (targets.image) {
    tl.fromTo(
      targets.image,
      { scale: 1.18 },
      { scale: 1.06, duration: 1.8, ease: EASE },
      0.1,
    );
  }
  if (targets.letters) {
    tl.fromTo(
      targets.letters,
      { opacity: 0, y: 44, rotateX: -40 },
      {
        opacity: 1,
        y: 0,
        rotateX: 0,
        transformPerspective: 600,
        duration: 0.9,
        stagger: 0.045,
        ease: EASE,
      },
      0.7,
    );
  }
  if (targets.line) {
    let len = lineLength;
    if (len === undefined) {
      try {
        const geom = targets.line as unknown as SVGGeometryElement;
        len = typeof geom.getTotalLength === "function" ? geom.getTotalLength() : 320;
      } catch {
        len = 320;
      }
    }
    tl.fromTo(
      targets.line,
      { strokeDasharray: len, strokeDashoffset: len },
      { strokeDashoffset: 0, duration: 1.2, ease: EASE_SWIFT },
      1.3,
    );
  }
  if (targets.fades) {
    tl.fromTo(
      targets.fades,
      { opacity: 0, y: 22 },
      { opacity: 1, y: 0, duration: 0.9, stagger: 0.15, ease: EASE },
      1.5,
    );
  }
  return tl;
}

/* ------------------------------------------------------------------ */
/* Opening sequence — mirrors InvitationOpening's tap-to-open.         */
/* ------------------------------------------------------------------ */

export interface OpeningSequenceTargets {
  /** "TAP TO OPEN" prompt (fades first). */
  cta?: gsap.TweenTarget;
  /** Wax seal wrapper (cracks, then fades). */
  sealWrap?: gsap.TweenTarget;
  /** Envelope flap (rotates open in 3D). */
  flap?: gsap.TweenTarget;
  /** The invitation card (rises out, then expands). */
  letter?: gsap.TweenTarget;
  /** Whole envelope (fades as the card expands). */
  envelope?: gsap.TweenTarget;
  /** Full-screen overlay (dissolves last). */
  overlay?: gsap.TweenTarget;
}

export interface OpeningSequenceOptions {
  /** Fired at 0.45s, when the seal splits — flip seal state to "broken". */
  onSealBroken?: () => void;
  /** Fired when the sequence completes — dismiss the overlay. */
  onComplete?: () => void;
}

/**
 * Envelope opening, paused: CTA fades → seal cracks and splits → flap
 * rotates open (rotationX 180, perspective 1200) → card rises out of
 * the envelope (yPercent -64) → card expands toward the viewer →
 * envelope and overlay dissolve. The card-tuck rule is honoured by
 * construction: the card only leaves the envelope after the tap that
 * plays this timeline. Reduced motion: empty timeline; the caller
 * should finish immediately (as InvitationOpening already does).
 * Guard against double execution in the caller (a running flag) — this
 * helper builds, it does not guard.
 */
export function openingSequence(
  targets: OpeningSequenceTargets,
  options: OpeningSequenceOptions = {},
): gsap.core.Timeline {
  const { onSealBroken, onComplete } = options;
  if (prefersReducedMotion()) {
    return gsap.timeline({ paused: true });
  }

  const tl = createTimeline({ defaults: { ease: "power3.inOut" }, onComplete });

  if (targets.cta) tl.to(targets.cta, { opacity: 0, duration: 0.3 }, 0);
  if (targets.sealWrap) {
    tl.to(targets.sealWrap, { scale: 1.12, duration: 0.35, ease: EASE_SOFT }, 0.1);
    if (onSealBroken) tl.add(onSealBroken, 0.45);
    tl.to(targets.sealWrap, { opacity: 0, duration: 0.4 }, 0.55);
  }
  if (targets.flap) {
    tl.to(
      targets.flap,
      { rotationX: 180, duration: 0.9, ease: "power3.inOut", transformPerspective: 1200 },
      0.6,
    );
  }
  if (targets.letter) {
    tl.to(targets.letter, { yPercent: -64, duration: 1.05, ease: "power3.inOut" }, 1.35);
    tl.to(targets.letter, { scale: 1.35, duration: 0.7, ease: "power2.in" }, 2.3);
  }
  if (targets.envelope) {
    tl.to(targets.envelope, { opacity: 0, y: 30, scale: 0.94, duration: 0.6 }, 2.35);
  }
  if (targets.overlay) {
    tl.to(targets.overlay, { opacity: 0, duration: 0.55, ease: EASE_SWIFT }, 2.55);
  }
  return tl;
}

/* ------------------------------------------------------------------ */
/* Generic sequenced entrance — staggered reveal-up for a group.       */
/* ------------------------------------------------------------------ */

export interface EntranceOptions {
  /** Stagger between items. Default 0.12s. */
  stagger?: number;
  /** Delay before the first item. Default 0. */
  delay?: number;
  /** Called when the sequence completes. */
  onComplete?: () => void;
}

/**
 * Staggered reveal-up for a group (e.g. gallery grid, event cards):
 * each item rises with presets.revealUp(), staggered. Reduced motion:
 * all items are set to their end state and an empty timeline returns.
 */
export function entranceSequence(
  targets: gsap.TweenTarget,
  options: EntranceOptions = {},
): gsap.core.Timeline {
  const { stagger = 0.12, delay = 0, onComplete } = options;
  if (prefersReducedMotion()) {
    setFinalState(targets, { opacity: 1, y: 0 });
    return gsap.timeline({ paused: true });
  }
  const vars = presets.revealUp({ stagger });
  const tl = createTimeline({ delay, onComplete });
  tl.fromTo(targets, vars, { ...vars, opacity: 1, y: 0 });
  return tl;
}
