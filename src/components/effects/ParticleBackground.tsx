"use client";

import { useEffect, useRef } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useReducedMotion } from "@/hooks/useReducedMotion";

/**
 * Lightweight gold-dust / petal canvas — slow-drifting champagne-gold
 * dust motes plus a few softly tumbling sage petals, drawn on a plain
 * 2D canvas. Capped particle count (fewer on small screens), DPR capped
 * at 2, and the loop genuinely pauses when the tab is hidden or the
 * canvas scrolls off-screen, resuming when it returns.
 *
 * Under reduced motion there is no loop at all: a single static frame
 * of dust is painted once so the hero keeps its texture without moving.
 */

type Particle = {
  kind: "dust" | "petal";
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  a: number;
  sway: number;
  rot: number;
  vr: number;
  twinkle: number;
};

const GOLD = "182, 154, 112";
const SAGE = "165, 170, 149";

function makeParticles(count: number): Particle[] {
  return Array.from({ length: count }, (_, i) => {
    const petal = i % 5 === 0; // ~1 in 5 particles is a petal
    return {
      kind: petal ? "petal" : "dust",
      x: Math.random(),
      y: Math.random(),
      r: petal ? 3 + Math.random() * 3.5 : 0.8 + Math.random() * 2.2,
      vx: (Math.random() - 0.5) * 0.00012,
      vy: -(0.00006 + Math.random() * 0.0002),
      a: petal ? 0.1 + Math.random() * 0.16 : 0.12 + Math.random() * 0.35,
      sway: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.02,
      twinkle: 0.5 + Math.random() * 2,
    };
  });
}

export default function ParticleBackground({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isMobile = useMediaQuery("(max-width: 767px)");
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let w = 0;
    let h = 0;
    let running = false;
    let onScreen = true;
    let tabVisible = !document.hidden;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const parts = makeParticles(isMobile ? 20 : 46);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const drawFrame = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.x += p.vx + Math.sin(p.sway) * 0.00005;
        p.y += p.vy;
        p.sway += 0.004;
        p.rot += p.vr;
        if (p.y < -0.03) {
          p.y = 1.03;
          p.x = Math.random();
        }
        if (p.x < -0.03) p.x = 1.03;
        if (p.x > 1.03) p.x = -0.03;

        const twinkle =
          p.kind === "dust" ? 0.75 + 0.25 * Math.sin((t / 1000) * p.twinkle + p.sway) : 1;
        const alpha = Math.max(0, Math.min(1, p.a * twinkle));
        const color = p.kind === "petal" ? SAGE : GOLD;
        ctx.fillStyle = `rgba(${color}, ${alpha})`;
        if (p.kind === "petal") {
          ctx.save();
          ctx.translate(p.x * w, p.y * h);
          ctx.rotate(p.rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const loop = (t: number) => {
      if (!running) return;
      drawFrame(t);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (running || !onScreen || !tabVisible) return;
      running = true;
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
      raf = 0;
    };

    if (reduced) {
      // Static texture only: one painted frame, no loop, no observers.
      drawFrame(0);
      return () => {
        ro.disconnect();
      };
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        if (onScreen) start();
        else stop();
      },
      { threshold: 0 },
    );
    io.observe(canvas);

    const onVisibility = () => {
      tabVisible = !document.hidden;
      if (tabVisible) start();
      else stop();
    };
    document.addEventListener("visibilitychange", onVisibility);
    start();

    return () => {
      stop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [isMobile, reduced]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
