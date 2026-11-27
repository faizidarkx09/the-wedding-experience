import { useMediaQuery } from "./useMediaQuery";

/**
 * True when the user asked for reduced motion
 * (`prefers-reduced-motion: reduce`).
 *
 * SSR-safe — it is `useMediaQuery` with the reduced-motion query, so
 * the server render uses `false` and the client corrects on mount
 * without a hydration mismatch.
 *
 * Note: `globals.css` already neutralises CSS animations/transitions
 * under the same media query; use this hook for JS-driven motion
 * (framer-motion, GSAP, Lenis, canvas/3D) that CSS cannot reach.
 */
export function useReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}
