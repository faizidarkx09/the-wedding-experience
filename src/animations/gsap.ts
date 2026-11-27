import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

let registered = false;

/**
 * Register GSAP plugins once (safe to call repeatedly).
 * Call at the top of any client-side effect before creating tweens,
 * timelines or ScrollTriggers. Never call during render / SSR.
 */
export function registerGsap(): void {
  if (registered) return;
  gsap.registerPlugin(ScrollTrigger);
  registered = true;
}

export { gsap, ScrollTrigger };

/* ------------------------------------------------------------------ */
/* Motion voice — the site's single easing + duration language.        */
/* Every preset and timeline below draws from these constants so the   */
/* whole site moves the same way.                                      */
/* ------------------------------------------------------------------ */

/** Default ease: most reveals and entrances. */
export const EASE = "power3.out";
/** Slow, cinematic ease: image reveals, envelope / large moves. */
export const EASE_SLOW = "power4.out";
/** Soft ease: hovers, fades, parallax, small corrections. */
export const EASE_SOFT = "power2.out";
/** Symmetrical ease: line draws, cross-fades, overlay dissolves. */
export const EASE_SWIFT = "power2.inOut";
/** Slow symmetrical ease: full-screen clip reveals. */
export const EASE_CINEMATIC = "power4.inOut";

/** Canonical durations (seconds) — mirror the preset table in presets.ts. */
export const DURATIONS = {
  revealUp: 0.8,
  imageReveal: 1.1,
  cardHover: 0.35,
  textReveal: 0.9,
  sectionReveal: 0.8,
} as const;

/* ------------------------------------------------------------------ */
/* Reduced motion                                                       */
/* ------------------------------------------------------------------ */

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * True when the user asked for reduced motion. Client-only and SSR-safe:
 * returns false on the server (no window) so the first render never
 * differs from the hydrated one — motion decisions happen in effects,
 * after mount.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/**
 * Collapse any tween vars to an instant set when reduced motion is on.
 * Duration, delay and stagger all go to 0; the tween then jumps straight
 * to its end state. Pass through unchanged when motion is allowed.
 */
export function instantVars<T extends gsap.TweenVars>(vars: T): T {
  if (!prefersReducedMotion()) return vars;
  return { ...vars, duration: 0, delay: 0, stagger: 0 };
}

/**
 * Set a target straight to its finished state (used by the reduced-motion
 * branches of every preset executor). Equivalent to a zero-duration tween
 * with no ScrollTrigger attached.
 */
export function setFinalState(
  target: gsap.TweenTarget,
  vars: gsap.TweenVars,
): void {
  const { duration: _duration, delay: _delay, stagger: _stagger, ...rest } = vars;
  gsap.set(target, rest);
}

/* ------------------------------------------------------------------ */
/* Context + lifecycle helpers                                          */
/* ------------------------------------------------------------------ */

/**
 * Create a scoped gsap.context() (registers plugins first). Everything
 * created inside `setup` — tweens, timelines, ScrollTriggers — is
 * reverted when the returned context's `revert()` is called, which is
 * exactly what a component's effect cleanup should do:
 *
 *   useEffect(() => {
 *     const ctx = createContext(() => { ...animations... }, rootRef);
 *     return () => ctx.revert();
 *   }, []);
 */
export function createContext(
  setup: (context: gsap.Context) => void | (() => void),
  scope?: string | Element | object,
): gsap.Context {
  registerGsap();
  return gsap.context(setup, scope);
}

/** A gsap.matchMedia() instance, for breakpoint-scoped animations. */
export function createMatchMedia(): gsap.MatchMedia {
  registerGsap();
  return gsap.matchMedia();
}

/** Re-measure all ScrollTriggers (call after images/fonts settle). */
export function refreshScrollTriggers(): void {
  registerGsap();
  ScrollTrigger.refresh();
}
