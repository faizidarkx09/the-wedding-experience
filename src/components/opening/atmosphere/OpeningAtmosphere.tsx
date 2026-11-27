"use client";

import { useEffect, useRef } from "react";
import FloralSprig from "./FloralSprig";
import PetalsCanvas from "./PetalsCanvas";

/**
 * OpeningAtmosphere — LANE 3 (atmosphere).
 *
 * The full procedural atmosphere for the invitation opening, composed as
 * one pointer-events-none, aria-hidden layer. The orchestrator renders
 * this in place of the old radial-glow div inside InvitationOpening.
 *
 * Layers, bottom to top (all procedural CSS / SVG / canvas — no images):
 *   1. Warm ivory/champagne radial washes (`.opening-wash`) — soft
 *      background depth, large and low-opacity, with a deeper champagne
 *      wash across the mid-screen band so the space between envelope
 *      and CTA stops reading empty.
 *   2. Marble surface suggestion (`.opening-marble`) — an extremely faint
 *      veined wash across the lower third, fading in from a soft edge.
 *   3. Contact shadow (`.opening-shadow`) — a soft low ellipse anchored
 *      to the envelope's REAL bottom edge. It is positioned in JS from
 *      the envelope element's live bounding rect (measured on mount,
 *      resize, scroll, and every style mutation on the open-button
 *      subtree, so it follows the entrance, the idle float, and the
 *      DOM ↔ WebGL path swap) — never a fixed top-% that drifts when
 *      the layout changes. Until the first measurement lands it stays
 *      invisible (opacity 0 in CSS), so a misplaced smudge can never
 *      flash on first paint.
 *   4. Delicate floral sprigs — thin-line gold SVG at the top corners,
 *      two peeking in from the edges of the mid-screen band, and two
 *      smaller, fainter sprigs lower in the band, echoing the
 *      reference's monogram wreath. Round 3 adds a third, sparser
 *      layer in the band plus two larger edge sprigs that appear only
 *      at desktop widths, so the wide field reads dressed at the
 *      sides.
 *   5. Floating petals — a small 2D canvas of drifting bezier petals,
 *      plus a second layer of large, very faint petals that drift
 *      slowly through the mid-screen band, and a third layer of even
 *      larger, softer petals (see PetalsCanvas).
 *   6. Warm vignette (`.opening-vignette`) — a faint darkening at the
 *      edges so the centre light holds.
 *
 * Film grain is NOT duplicated here: the overlay root already carries the
 * shared `.grain` class (refined in globals.css), which paints over this
 * layer. Everything here is static CSS/SVG except the one small petals
 * canvas, which pauses when hidden or off-screen and stays still under
 * prefers-reduced-motion.
 */
export default function OpeningAtmosphere(): React.JSX.Element {
  const rootRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const shadow = shadowRef.current;
    if (!root || !shadow) return;

    let rafId = 0;
    let scheduled = false;
    let lastTop = Number.NaN;
    let lastLeft = Number.NaN;
    let lastWidth = Number.NaN;
    let envelopeEl: HTMLElement | null = null;
    let resizeObserver: ResizeObserver | null = null;

    /**
     * The envelope box, found from the open button. Both render paths
     * put the envelope inside that button as the aspect-[8/5] span
     * (DOM envelope, or the WebGL scene's box) — so this finds the real
     * element on either path, with no guessed selector depth.
     */
    const findEnvelope = (): HTMLElement | null => {
      const button = document.querySelector<HTMLButtonElement>(
        'button[aria-label="Tap to open the invitation"]',
      );
      if (!button) return null;
      return button.querySelector<HTMLElement>('span[class*="aspect-"]');
    };

    /**
     * Anchor the shadow to the envelope's live rect: its top sits just
     * under the envelope's bottom edge (6px of overlap so no hairline
     * gap opens while the envelope floats), its width is ~88% of the
     * envelope, centred on it. Coordinates are viewport rects minus
     * the atmosphere layer's own rect, so scrolling is handled too.
     * Writes go straight to the shadow's style (no React state) and
     * are skipped when the rect moved less than half a pixel, so the
     * per-frame idle float costs one cheap rect read, not a re-render.
     */
    const applyPosition = (): void => {
      if (!envelopeEl) return;
      const env = envelopeEl.getBoundingClientRect();
      const box = root.getBoundingClientRect();
      if (env.width === 0 || env.height === 0) return;
      const shadowWidth = env.width * 0.88;
      const top = env.bottom - box.top - 6;
      const left = env.left - box.left + (env.width - shadowWidth) / 2;
      if (
        Math.abs(top - lastTop) < 0.5 &&
        Math.abs(left - lastLeft) < 0.5 &&
        Math.abs(shadowWidth - lastWidth) < 0.5
      ) {
        return;
      }
      lastTop = top;
      lastLeft = left;
      lastWidth = shadowWidth;
      shadow.style.top = `${top}px`;
      shadow.style.left = `${left}px`;
      shadow.style.width = `${shadowWidth}px`;
      shadow.style.opacity = "1";
    };

    /** Coalesce bursts of mutations / resizes into one rAF update. */
    const scheduleUpdate = (): void => {
      if (scheduled) return;
      scheduled = true;
      rafId = requestAnimationFrame(() => {
        scheduled = false;
        applyPosition();
      });
    };

    /** (Re-)find the envelope and watch it for size changes. Runs on
     * mount and whenever the button subtree mutates (DOM ↔ WebGL swap). */
    const attachEnvelope = (): void => {
      const next = findEnvelope();
      if (next === envelopeEl) return;
      envelopeEl = next;
      resizeObserver?.disconnect();
      resizeObserver = null;
      if (envelopeEl) {
        resizeObserver = new ResizeObserver(scheduleUpdate);
        resizeObserver.observe(envelopeEl);
      }
      scheduleUpdate();
    };

    // The envelope moves via GSAP writing inline styles on the open
    // button subtree (entrance, idle float, ceremony) and swaps DOM ↔
    // WebGL when the render path settles — watch that subtree for both
    // kinds of change and re-anchor from the live rect each time.
    const button = document.querySelector(
      'button[aria-label="Tap to open the invitation"]',
    );
    const subtreeObserver = button
      ? new MutationObserver(() => {
          attachEnvelope();
          scheduleUpdate();
        })
      : null;
    if (button && subtreeObserver) {
      subtreeObserver.observe(button, {
        attributes: true,
        attributeFilter: ["style"],
        childList: true,
        subtree: true,
      });
    }

    attachEnvelope();
    scheduleUpdate();
    // One more pass after the first paint settles (fonts / layout).
    const settleId = requestAnimationFrame(scheduleUpdate);
    window.addEventListener("resize", scheduleUpdate);
    window.addEventListener("scroll", scheduleUpdate, true);

    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(settleId);
      subtreeObserver?.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener("resize", scheduleUpdate);
      window.removeEventListener("scroll", scheduleUpdate, true);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* 1 — soft background depth. */}
      <div className="opening-wash absolute inset-0" />

      {/* 2 — marble surface under the envelope (lower third). */}
      <div className="opening-marble absolute inset-x-0 bottom-0 h-[38%]" />

      {/* 3 — contact shadow, anchored in JS to the envelope's real
          bottom edge (see effect above). Positioned via inline style;
          the class only carries the look + the invisible-until-measured
          default, so it can never float at a guessed top-%. */}
      <div ref={shadowRef} className="opening-shadow absolute" />

      {/* 4 — delicate floral ornaments. */}
      <FloralSprig className="absolute left-3 top-2 w-20 opacity-60 sm:left-5 sm:top-4 sm:w-28" />
      <FloralSprig
        flip
        className="absolute right-3 top-2 w-20 opacity-60 sm:right-5 sm:top-4 sm:w-28"
      />
      <FloralSprig className="absolute left-0 top-[58%] w-16 rotate-[18deg] opacity-55 sm:w-16" />
      {/* Second, sparser floral layer: faint sprigs at both edges of the
          mid-screen band, between envelope and CTA, plus two smaller
          ones lower in the band so the edges read dressed, not bare. */}
      <FloralSprig
        flip
        className="absolute right-0 top-[63%] w-14 -rotate-[14deg] opacity-45 sm:w-16"
      />
      <FloralSprig className="absolute left-0 top-[74%] w-10 -rotate-[10deg] opacity-30 sm:w-12" />
      <FloralSprig
        flip
        className="absolute right-0 top-[71%] w-10 rotate-[12deg] opacity-30 sm:w-12"
      />
      {/* Third floral layer (round 3): one more sparse pair in the
          mid-band, plus larger edge sprigs that appear only at desktop
          widths, so the 1280px field has floral presence at its sides. */}
      <FloralSprig className="absolute left-0 top-[52%] w-12 rotate-[24deg] opacity-40 sm:w-14" />
      <FloralSprig
        flip
        className="absolute right-0 top-[80%] w-12 -rotate-[18deg] opacity-35 sm:w-14"
      />
      <FloralSprig className="absolute left-0 top-[40%] hidden w-28 opacity-50 lg:block" />
      <FloralSprig
        flip
        className="absolute right-0 top-[86%] hidden w-24 opacity-45 lg:block"
      />

      {/* 5 — drifting petals (incl. the faint large mid-band layer). */}
      <PetalsCanvas />

      {/* 6 — faint warm vignette at the edges. */}
      <div className="opening-vignette absolute inset-0" />
    </div>
  );
}
