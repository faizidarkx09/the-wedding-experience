"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { useReducedMotion } from "@/hooks/useReducedMotion";

let lenisInstance: Lenis | null = null;

export function getLenis(): Lenis | null {
  return lenisInstance;
}

/** Offset that clears the floating nav pill (~64px) with a little air. */
const NAV_OFFSET = -80;

function reducedMotionNow(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Smooth-scroll to a section id via Lenis, falling back to native
 * scrolling when Lenis isn't running. The nav (Lane 3) and hero/footer
 * all route through here, so this is the single place anchor behaviour
 * lives:
 * - "home" / "top" scroll to the very top (offset 0);
 * - every other section stops 80px short so its heading clears the
 *   floating nav instead of sliding underneath it;
 * - under reduced motion the jump is instant, never smooth;
 * - `immediate` forces an instant jump (e.g. after a menu closes).
 */
export function scrollToSection(
  id: string,
  opts?: { immediate?: boolean },
): void {
  if (typeof document === "undefined") return;
  const instant = opts?.immediate === true || reducedMotionNow();
  if (id === "home" || id === "top") {
    if (lenisInstance && !instant) {
      lenisInstance.scrollTo(0, { duration: 1.4 });
    } else {
      window.scrollTo({ top: 0, behavior: instant ? "auto" : "smooth" });
    }
    return;
  }
  const el = document.getElementById(id);
  if (!el) return;
  if (lenisInstance && !instant) {
    lenisInstance.scrollTo(el, { offset: NAV_OFFSET, duration: 1.4 });
  } else if (instant) {
    // Instant native jump that still respects the nav offset.
    const top = el.getBoundingClientRect().top + window.scrollY + NAV_OFFSET;
    window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
  } else {
    // Smooth native fallback that still respects the nav offset.
    const top = el.getBoundingClientRect().top + window.scrollY + NAV_OFFSET;
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }
}

/**
 * Smooth scrolling for the whole page, wired exactly once.
 * Disabled under reduced motion (native scrolling takes over).
 * `anchors: true` lets Lenis handle any plain `<a href="#…">` links
 * the same way, so native anchors and the nav's scrollToSection calls
 * never fight each other.
 */
export default function LenisProvider() {
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    const lenis = new Lenis({
      lerp: 0.09,
      smoothWheel: true,
      anchors: true,
    });
    lenisInstance = lenis;
    let raf = 0;
    const loop = (time: number) => {
      lenis.raf(time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
      lenisInstance = null;
    };
  }, [reduced]);
  return null;
}
