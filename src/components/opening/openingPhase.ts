/**
 * Shared opening-ceremony phase contract (Lane 2 — orchestration).
 *
 * One source of truth for the ceremony's progress, shared by the
 * orchestrator (InvitationOpening) and the R3F envelope (Envelope3D):
 *
 *   "idle"          — at rest. The card is tucked FULLY INSIDE the
 *                     envelope; nothing is visible outside it.
 *   "seal-breaking" — the wax seal cracks (~0.1s after the tap).
 *   "seal-broken"   — the seal has split and fades away (~0.45s).
 *   "flap-open"     — the envelope flap has rotated open (~0.6s).
 *   "card-rising"   — the card slides up out of the envelope (~1.35s).
 *   "expanding"     — the card grows toward the viewer (~2.3s).
 *   "done"          — the ceremony finished (or was skipped).
 *
 * The GSAP timeline in InvitationOpening is the clock: on the WebGL
 * path it advances this phase at the time points above and the R3F
 * scene animates from the phase. On the DOM fallback path (no WebGL,
 * reduced motion, low-power) the phase stays "idle" and the CSS-3D
 * timeline does the work instead.
 *
 * `webglAvailable` is the canvas getContext check formerly inline in
 * Envelope3D, moved here so both components share one check.
 * `prefersReducedMotion` is the matchMedia helper for the same reason.
 * Both are client-only and SSR-safe (false with no window/document).
 */

export type OpenPhase =
  | "idle"
  | "seal-breaking"
  | "seal-broken"
  | "flap-open"
  | "card-rising"
  | "expanding"
  | "done";

export function webglAvailable(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
