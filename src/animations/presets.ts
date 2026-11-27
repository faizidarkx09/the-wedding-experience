import { EASE, EASE_SLOW, EASE_SOFT, gsap, prefersReducedMotion, setFinalState } from "./gsap";
import type { gsap as Gs } from "gsap";

/**
 * Motion design system — one preset per interaction, per the brief.
 *
 * Two layers:
 *  1. `presets` — pure vars factories. They return plain TweenVars and
 *     never touch the DOM, so they are safe to spread into any gsap call:
 *        gsap.from(el, presets.revealUp());
 *        gsap.to(card, presets.cardHover());
 *  2. `animate*` / `attach*` executors — run a preset against a target
 *     and return the tween / timeline / cleanup function so the caller
 *     can kill it on unmount. Every executor respects reduced motion:
 *     the target is set straight to its end state and no motion runs.
 *
 * All presets share the site's motion voice (see gsap.ts): EASE for
 * reveals, EASE_SLOW for image work, EASE_SOFT for hovers.
 */

export type PresetVars = gsap.TweenVars;

/** Merge preset defaults with caller overrides (overrides win). */
function merge(base: PresetVars, overrides: PresetVars = {}): PresetVars {
  return { ...base, ...overrides };
}

export const presets = {
  /**
   * Reveal up — "from" vars for gsap.from / fromTo.
   * opacity 0→1, y 35→0, 0.8s, power3.out.
   */
  revealUp: (overrides: PresetVars = {}): PresetVars =>
    merge({ opacity: 0, y: 35, duration: 0.8, ease: EASE }, overrides),

  /**
   * Image reveal — "from" vars for gsap.from / fromTo.
   * scale 1.08→1 + clip-path inset(0% 0% 100% 0%)→inset(0% 0% 0% 0%),
   * 1.1s, power4.out.
   */
  imageReveal: (overrides: PresetVars = {}): PresetVars =>
    merge(
      {
        scale: 1.08,
        clipPath: "inset(0% 0% 100% 0%)",
        duration: 1.1,
        ease: EASE_SLOW,
      },
      overrides,
    ),

  /**
   * Card hover — "to" vars for gsap.to on pointer enter / focus.
   * translateY -6px, scale 1.01, 0.35s, power2.out.
   */
  cardHover: (overrides: PresetVars = {}): PresetVars =>
    merge({ y: -6, scale: 1.01, duration: 0.35, ease: EASE_SOFT }, overrides),

  /**
   * Card hover-out — the rest state paired with cardHover. Use on
   * pointer leave / blur so the card settles back with the same timing.
   */
  cardHoverOut: (overrides: PresetVars = {}): PresetVars =>
    merge({ y: 0, scale: 1, duration: 0.35, ease: EASE_SOFT }, overrides),

  /**
   * Text reveal — "from" vars for the word/character spans produced by
   * splitText(). Each span rises from yPercent 110 with a 0.045s
   * stagger, 0.9s, power3.out. Apply to the spans, not the container.
   */
  textReveal: (overrides: PresetVars = {}): PresetVars =>
    merge(
      { opacity: 0, yPercent: 110, duration: 0.9, ease: EASE, stagger: 0.045 },
      overrides,
    ),

  /**
   * Section reveal — "from" vars for a scroll-triggered entrance.
   * Same motion as revealUp (opacity 0→1, y 35→0, 0.8s, power3.out);
   * the ScrollTrigger itself is attached by sectionReveal() /
   * animateSectionReveal(), not by these vars.
   */
  sectionReveal: (overrides: PresetVars = {}): PresetVars =>
    merge({ opacity: 0, y: 35, duration: 0.8, ease: EASE }, overrides),
} as const;

/* ------------------------------------------------------------------ */
/* Executors — run a preset, return something the caller can clean up.  */
/* ------------------------------------------------------------------ */

/**
 * Reveal-up: opacity 0→1, y 35→0 over 0.8s (power3.out).
 * Reduced motion: target is set to its end state, no tween runs.
 * Returns the tween — kill it on unmount (or let gsap.context do it).
 */
export function animateRevealUp(
  target: gsap.TweenTarget,
  overrides: PresetVars = {},
): gsap.core.Tween {
  if (prefersReducedMotion()) {
    setFinalState(target, { opacity: 1, y: 0 });
    return gsap.to(target, { duration: 0 });
  }
  const vars = presets.revealUp(overrides);
  return gsap.fromTo(target, vars, { ...vars, opacity: 1, y: 0 });
}

/**
 * Image reveal: scale 1.08→1 + clip-path wipe over 1.1s (power4.out).
 * Reduced motion: target is set to its end state, no tween runs.
 */
export function animateImageReveal(
  target: gsap.TweenTarget,
  overrides: PresetVars = {},
): gsap.core.Tween {
  if (prefersReducedMotion()) {
    setFinalState(target, { scale: 1, clipPath: "inset(0% 0% 0% 0%)" });
    return gsap.to(target, { duration: 0 });
  }
  const vars = presets.imageReveal(overrides);
  return gsap.fromTo(target, vars, {
    ...vars,
    scale: 1,
    clipPath: "inset(0% 0% 0% 0%)",
  });
}

/**
 * Section reveal: scroll-triggered opacity + position entrance.
 * Fires once when the element's top reaches 85% of the viewport.
 * Reduced motion: element is set to its end state immediately and
 * NO ScrollTrigger is created, so this returns null — callers must
 * handle null (there is nothing to clean up in that case).
 */
export function animateSectionReveal(
  el: HTMLElement,
  overrides: PresetVars = {},
): ScrollTrigger | null {
  if (prefersReducedMotion()) {
    setFinalState(el, { opacity: 1, y: 0 });
    return null;
  }
  const vars = presets.sectionReveal(overrides);
  const tween = gsap.fromTo(
    el,
    vars,
    {
      ...vars,
      opacity: 1,
      y: 0,
      scrollTrigger: { trigger: el, start: "top 85%", once: true },
    },
  );
  return tween.scrollTrigger as ScrollTrigger;
}

/**
 * Backwards-compatible form of animateSectionReveal: takes the gsap
 * instance as its first argument (the original signature). Prefer
 * animateSectionReveal() in new code. Same reduced-motion behaviour:
 * returns null and sets the end state when reduced motion is on.
 */
export function sectionReveal(
  gsapInstance: typeof Gs,
  el: HTMLElement,
  vars: gsap.TweenVars = {},
): ScrollTrigger | null {
  if (prefersReducedMotion()) {
    setFinalState(el, { opacity: 1, y: 0 });
    return null;
  }
  const base = presets.sectionReveal(vars);
  const tween = gsapInstance.fromTo(
    el,
    base,
    {
      ...base,
      opacity: 1,
      y: 0,
      scrollTrigger: { trigger: el, start: "top 85%", once: true },
    },
  );
  return tween.scrollTrigger as ScrollTrigger;
}

/**
 * Apply a section reveal to every element in `targets` (selector,
 * NodeList or array). Returns the created ScrollTriggers — kill them
 * (or revert the enclosing gsap.context) on unmount. Elements under
 * reduced motion are set to their end state and contribute no trigger.
 */
export function revealOnScroll(
  targets: gsap.TweenTarget,
  overrides: PresetVars = {},
): ScrollTrigger[] {
  const triggers: ScrollTrigger[] = [];
  gsap.utils.toArray<HTMLElement>(targets).forEach((el) => {
    const trigger = animateSectionReveal(el, overrides);
    if (trigger) triggers.push(trigger);
  });
  return triggers;
}

/* ------------------------------------------------------------------ */
/* Card hover — pointer + keyboard, with cleanup.                       */
/* ------------------------------------------------------------------ */

/**
 * Attach the card-hover interaction to an element: pointer enter / focus
 * lifts it (y -6, scale 1.01, 0.35s), pointer leave / blur settles it
 * back. Reduced motion: no listeners are attached at all.
 * Returns a cleanup function — call it on unmount. Any in-flight hover
 * tween is killed by the cleanup.
 */
export function attachCardHover(
  el: HTMLElement,
  overrides: PresetVars = {},
): () => void {
  if (prefersReducedMotion()) return () => undefined;
  let tween: gsap.core.Tween | null = null;
  const enter = () => {
    tween?.kill();
    tween = gsap.to(el, presets.cardHover(overrides));
  };
  const leave = () => {
    tween?.kill();
    tween = gsap.to(el, presets.cardHoverOut(overrides));
  };
  el.addEventListener("mouseenter", enter);
  el.addEventListener("mouseleave", leave);
  el.addEventListener("focus", enter);
  el.addEventListener("blur", leave);
  return () => {
    el.removeEventListener("mouseenter", enter);
    el.removeEventListener("mouseleave", leave);
    el.removeEventListener("focus", enter);
    el.removeEventListener("blur", leave);
    tween?.kill();
  };
}

/* ------------------------------------------------------------------ */
/* Text reveal — word / character splitting.                            */
/* ------------------------------------------------------------------ */

export type TextSplitMode = "word" | "char";

/** Original markup of split elements, so a split can be undone. */
const originalHtml = new WeakMap<HTMLElement, string>();

export interface SplitTextResult {
  /** The animated inner spans (apply presets.textReveal() to these). */
  parts: HTMLElement[];
  /** Restore the element's original markup. */
  restore: () => void;
}

/**
 * Split an element's plain text into masked word (or character) spans
 * for a staggered text reveal. Each unit becomes
 * `<span class="anim-word"><span class="anim-word-inner">…</span></span>`
 * — the outer span masks (overflow hidden), the inner span is what moves.
 *
 * Only plain-text elements are split; if the element contains child
 * elements, it is returned unsplit as a single part (animate the element
 * itself instead). Call `restore()` on unmount if the split must be
 * undone; a gsap.context revert does not restore DOM structure.
 */
export function splitText(
  el: HTMLElement,
  mode: TextSplitMode = "word",
): SplitTextResult {
  const restore = () => {
    const original = originalHtml.get(el);
    if (original !== undefined) {
      el.innerHTML = original;
      originalHtml.delete(el);
    }
  };

  const text = el.textContent ?? "";
  if (!text.trim() || el.children.length > 0) {
    return { parts: [el], restore };
  }

  originalHtml.set(el, el.innerHTML);
  el.innerHTML = "";

  const units =
    mode === "char"
      ? text.split("")
      : text.split(/(\s+)/).filter((part) => part.length > 0);

  const parts: HTMLElement[] = [];
  units.forEach((unit) => {
    if (/^\s+$/.test(unit)) {
      el.appendChild(document.createTextNode(unit));
      return;
    }
    const outer = document.createElement("span");
    outer.className = "anim-word";
    outer.style.display = "inline-block";
    outer.style.overflow = "hidden";
    outer.style.verticalAlign = "top";
    const inner = document.createElement("span");
    inner.className = "anim-word-inner";
    inner.style.display = "inline-block";
    inner.style.willChange = "transform, opacity";
    inner.textContent = mode === "char" && unit === " " ? " " : unit;
    outer.appendChild(inner);
    el.appendChild(outer);
    parts.push(inner);
  });

  return { parts, restore };
}

/**
 * Staggered text reveal: splits the target into word (default) or
 * character spans and animates them (yPercent 110→0, opacity 0→1,
 * 0.9s, power3.out, 0.045s stagger — or 0.03s for characters).
 * Reduced motion: no split, no motion; the text is left as-is.
 * Returns a playing timeline — pause / kill it on unmount, and call
 * the returned timeline's `revert()` to restore the original text
 * (the split is registered on the timeline's revert via a callback).
 */
export function animateTextReveal(
  target: HTMLElement,
  options: PresetVars & { by?: TextSplitMode } = {},
): gsap.core.Timeline {
  const { by = "word", ...overrides } = options;
  if (prefersReducedMotion()) {
    return gsap.timeline({ paused: true });
  }
  const { parts, restore } = splitText(target, by);
  const vars = presets.textReveal({
    stagger: by === "char" ? 0.03 : 0.045,
    ...overrides,
  });
  const tl = gsap.timeline({
    onComplete: () => {
      // Leave the words in place but drop the masks so selection,
      // wrapping and screen readers behave normally afterwards.
      parts.forEach((part) => {
        const outer = part.parentElement;
        if (outer) outer.style.overflow = "visible";
      });
    },
  });
  tl.fromTo(parts, vars, { ...vars, opacity: 1, yPercent: 0 });
  // Reverting the timeline also restores the element's original markup.
  const originalRevert = tl.revert.bind(tl);
  tl.revert = (config?: object) => {
    const result = originalRevert(config);
    restore();
    return result;
  };
  return tl;
}
