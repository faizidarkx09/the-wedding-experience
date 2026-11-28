"use client";

import { useEffect, useRef } from "react";

/**
 * Floating petals — LANE 3 (atmosphere).
 *
 * A small number (12) of soft petal shapes drawn with bezier curves on a
 * single 2D canvas — ivory / champagne / blush tones, slow downward drift
 * with a gentle sway, slow rotation, and a fade in/out over each petal's
 * life. Never circles or dots.
 *
 * Second layer: 9 large, faint petals (40–66px, alpha 0.14–0.24)
 * drifting extra slowly through the mid-screen band (50–86% of height)
 * — the band between the invitation card and the CTA that otherwise
 * reads empty.
 * They are the same bezier petal shape, just bigger, fainter, slower.
 *
 * Third layer (round 3): 6 even larger, even softer petals (68–95px,
 * alpha 0.08–0.15) drifting slowest of all through the same band, so
 * the mid-band gains one more step of warmth/density without any
 * single element reading as a blob. At desktop widths their x is
 * biased toward the left/right edges, so the wide field stops
 * reading empty at the sides.
 *
 * Performance: one small canvas, DPR capped at 1.5, a single
 * requestAnimationFrame loop that pauses when the tab is hidden
 * (visibilitychange) and when the canvas is off-screen
 * (IntersectionObserver). Under prefers-reduced-motion the loop never
 * starts — five static petals are drawn once instead.
 */

type Petal = {
  /** Position in CSS pixels (canvas is scaled by DPR). */
  x: number;
  y: number;
  /** Petal length in px. */
  size: number;
  /** Current rotation in radians. */
  angle: number;
  /** Rotation speed, radians per second. */
  spin: number;
  /** Downward speed, px per second. */
  vy: number;
  /** Horizontal sway amplitude in px. */
  swayAmp: number;
  /** Horizontal sway frequency, radians per second. */
  swayFreq: number;
  /** Sway phase offset. */
  phase: number;
  /** Base opacity (0–1); multiplied by the life fade. */
  alpha: number;
  /** Fill colour (ivory / champagne / blush). */
  fill: string;
};

const PETAL_COUNT = 12;
/** Second layer: large, faint petals in the mid-screen band. */
const AMBIENT_COUNT = 9;
/** Third layer: largest, softest petals, same band, desktop edge-biased. */
const MID_COUNT = 6;
const MAX_DPR = 1.5;

const PETAL_FILLS = [
  "rgba(255, 253, 247, 0.9)", // ivory
  "rgba(232, 214, 188, 0.9)", // champagne
  "rgba(214, 187, 150, 0.85)", // muted gold
  "rgba(240, 228, 210, 0.9)", // blush ivory
] as const;

const rand = (min: number, max: number): number =>
  min + Math.random() * (max - min);

function makePetal(width: number, height: number, randomY: boolean): Petal {
  return {
    x: rand(0, width),
    y: randomY ? rand(-40, height) : rand(-80, -20),
    size: rand(11, 22),
    angle: rand(0, Math.PI * 2),
    spin: rand(-0.25, 0.25),
    vy: rand(7, 15),
    swayAmp: rand(8, 22),
    swayFreq: rand(0.25, 0.55),
    phase: rand(0, Math.PI * 2),
    alpha: rand(0.28, 0.55),
    fill: PETAL_FILLS[Math.floor(Math.random() * PETAL_FILLS.length)],
  };
}

/**
 * Second-layer petal: large and faint, living only in the
 * mid-screen band (50–86% of height). `randomY` seeds it somewhere in
 * the band; on respawn it re-enters near the top of the band so the
 * band stays populated instead of emptying out.
 */
function makeAmbientPetal(width: number, height: number, randomY: boolean): Petal {
  return {
    x: rand(0, width),
    y: randomY ? rand(height * 0.5, height * 0.86) : rand(height * 0.48, height * 0.56),
    size: rand(40, 66),
    angle: rand(0, Math.PI * 2),
    spin: rand(-0.08, 0.08),
    vy: rand(3, 6),
    swayAmp: rand(6, 14),
    swayFreq: rand(0.15, 0.3),
    phase: rand(0, Math.PI * 2),
    alpha: rand(0.14, 0.24),
    fill: PETAL_FILLS[Math.floor(Math.random() * PETAL_FILLS.length)],
  };
}

/**
 * Third-layer petal: largest and softest, living only in the
 * mid-screen band (52–84% of height). At desktop widths the x is
 * biased to the left/right edge zones so the wide band reads dressed
 * at the sides; on mobile it is uniform. `randomY` seeds it somewhere
 * in the band; on respawn it re-enters near the top of the band.
 */
function makeMidPetal(width: number, height: number, randomY: boolean): Petal {
  let x: number;
  if (width >= 1024 && Math.random() < 0.55) {
    x =
      Math.random() < 0.5
        ? rand(0, width * 0.16)
        : rand(width * 0.84, width);
  } else {
    x = rand(0, width);
  }
  return {
    x,
    y: randomY ? rand(height * 0.52, height * 0.84) : rand(height * 0.5, height * 0.58),
    size: rand(68, 95),
    angle: rand(0, Math.PI * 2),
    spin: rand(-0.05, 0.05),
    vy: rand(2, 4),
    swayAmp: rand(5, 12),
    swayFreq: rand(0.1, 0.22),
    phase: rand(0, Math.PI * 2),
    alpha: rand(0.08, 0.15),
    fill: PETAL_FILLS[Math.floor(Math.random() * PETAL_FILLS.length)],
  };
}

/** One soft petal: two mirrored bezier curves, pointed at both ends. */
function drawPetal(ctx: CanvasRenderingContext2D, p: Petal, alpha: number): void {
  const w = p.size * 0.42;
  const l = p.size;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(0, -l / 2);
  ctx.bezierCurveTo(w, -l / 4, w * 0.9, l / 4, 0, l / 2);
  ctx.bezierCurveTo(-w * 0.9, l / 4, -w, -l / 4, 0, -l / 2);
  ctx.closePath();
  ctx.fillStyle = p.fill;
  ctx.fill();
  // Faint centre crease, so the shape reads as a petal, not a blob.
  ctx.beginPath();
  ctx.moveTo(0, -l / 2 + 1);
  ctx.quadraticCurveTo(w * 0.18, 0, 0, l / 2 - 1);
  ctx.strokeStyle = "rgba(182, 154, 112, 0.22)";
  ctx.lineWidth = 0.6;
  ctx.stroke();
  ctx.restore();
}

export default function PetalsCanvas(): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let rafId = 0;
    let lastTime = 0;
    let elapsed = 0;
    let running = false;
    let inView = true;
    let petals: Petal[] = [];
    let ambient: Petal[] = [];
    let mid: Petal[] = [];

    const resize = (): void => {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduced) drawStatic();
    };

    /** Reduced motion: a few petals at fixed positions, drawn once. */
    const drawStatic = (): void => {
      ctx.clearRect(0, 0, width, height);
      // [x-fraction, y-fraction, size, angle, alpha]
      const spots: Array<[number, number, number, number, number]> = [
        [0.1, 0.16, 18, 0.6, 0.4],
        [0.88, 0.12, 15, -0.9, 0.4],
        [0.06, 0.6, 14, 1.4, 0.4],
        [0.93, 0.56, 19, 2.4, 0.4],
        [0.5, 0.07, 13, -2.1, 0.4],
        // Second layer, static: four large faint petals in the mid band.
        [0.82, 0.66, 46, 0.8, 0.16],
        [0.14, 0.73, 38, -1.2, 0.15],
        [0.32, 0.58, 52, 0.4, 0.17],
        [0.66, 0.8, 44, -0.5, 0.16],
        // Third layer, static: three largest, softest petals — two at
        // the band's edges (desktop edge presence), one near centre.
        [0.05, 0.68, 72, 0.7, 0.1],
        [0.95, 0.7, 68, -0.8, 0.1],
        [0.5, 0.63, 80, 0.3, 0.09],
      ];
      spots.forEach(([fx, fy, size, angle, spotAlpha], i) => {
        drawPetal(
          ctx,
          {
            x: fx * width,
            y: fy * height,
            size,
            angle,
            spin: 0,
            vy: 0,
            swayAmp: 0,
            swayFreq: 0,
            phase: 0,
            alpha: spotAlpha,
            fill: PETAL_FILLS[i % PETAL_FILLS.length],
          },
          spotAlpha,
        );
      });
    };

    const step = (time: number): void => {
      if (!running) return;
      const dt = Math.min((time - lastTime) / 1000, 0.1);
      lastTime = time;
      elapsed += dt;
      ctx.clearRect(0, 0, width, height);
      for (const p of petals) {
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
        const sway = Math.sin(elapsed * p.swayFreq + p.phase) * p.swayAmp;
        // Fade in over the first ~2s of life, fade out near the bottom.
        const fadeIn = Math.min(1, (p.y + 80) / 90);
        const fadeOut = Math.min(1, (height + 30 - p.y) / 90);
        drawPetal(ctx, { ...p, x: p.x + sway }, p.alpha * Math.max(0, Math.min(fadeIn, fadeOut)));
        if (p.y > height + 40) {
          Object.assign(p, makePetal(width, height, false));
        }
      }
      // Second layer: large faint petals stay inside the mid band —
      // no bottom fade-out, they simply re-enter at the band's top.
      for (const p of ambient) {
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
        const sway = Math.sin(elapsed * p.swayFreq + p.phase) * p.swayAmp;
        drawPetal(ctx, { ...p, x: p.x + sway }, p.alpha);
        if (p.y > height * 0.88 + 40) {
          Object.assign(p, makeAmbientPetal(width, height, false));
        }
      }
      // Third layer: largest, softest petals — same band discipline,
      // slowest drift, re-enter at the band's top.
      for (const p of mid) {
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
        const sway = Math.sin(elapsed * p.swayFreq + p.phase) * p.swayAmp;
        drawPetal(ctx, { ...p, x: p.x + sway }, p.alpha);
        if (p.y > height * 0.86 + 40) {
          Object.assign(p, makeMidPetal(width, height, false));
        }
      }
      rafId = requestAnimationFrame(step);
    };

    const start = (): void => {
      if (running || reduced || document.hidden || !inView) return;
      running = true;
      lastTime = performance.now();
      rafId = requestAnimationFrame(step);
    };

    const stop = (): void => {
      running = false;
      cancelAnimationFrame(rafId);
    };

    const onVisibility = (): void => {
      if (document.hidden) stop();
      else start();
    };

    resize();
    petals = Array.from({ length: PETAL_COUNT }, () => makePetal(width, height, true));
    ambient = Array.from({ length: AMBIENT_COUNT }, () =>
      makeAmbientPetal(width, height, true),
    );
    mid = Array.from({ length: MID_COUNT }, () => makeMidPetal(width, height, true));

    if (reduced) {
      drawStatic();
    } else {
      start();
    }

    const observer = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
        if (inView) start();
        else stop();
      },
      { threshold: 0 },
    );
    observer.observe(canvas);

    const resizeObserver = new ResizeObserver(() => {
      resize();
      if (!reduced && !running) {
        // Size changed while paused — redraw is cheap, keep petals in bounds.
        petals = petals.map((p) => ({ ...p, x: Math.min(p.x, width), y: Math.min(p.y, height) }));
        ambient = ambient.map((p) => ({
          ...p,
          x: Math.min(p.x, width),
          y: Math.min(p.y, height * 0.86),
        }));
        mid = mid.map((p) => ({
          ...p,
          x: Math.min(p.x, width),
          y: Math.min(p.y, height * 0.84),
        }));
      }
    });
    resizeObserver.observe(canvas);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      stop();
      observer.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
    />
  );
}
