"use client";

import { useEffect, useRef } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useReducedMotion } from "@/hooks/useReducedMotion";

/**
 * Custom cursor — a gold dot that tracks the pointer 1:1, a ring that
 * trails it with a soft lag, and a faint champagne glow that follows
 * behind both. Desktop (fine pointer) only, off under reduced motion.
 *
 * The native cursor is left visible: this is an accent, never a
 * replacement, so text selection, inputs and hit targets are untouched.
 * The RAF loop sleeps ~1.2s after the pointer stops moving and wakes on
 * the next pointermove, so an idle page costs nothing.
 */

const INTERACTIVE_SELECTOR =
  "a, button, [role='button'], input, select, textarea, label, summary, [data-cursor='interactive']";

const IDLE_MS = 1200;
const OFFSCREEN = "translate(-100px, -100px) translate(-50%, -50%)";

export default function CursorEffect() {
  const finePointer = useMediaQuery("(pointer: fine)");
  const reduced = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!finePointer || reduced) return;
    const dot = dotRef.current;
    const ring = ringRef.current;
    const glow = glowRef.current;
    const wrap = wrapRef.current;
    if (!dot || !ring || !glow || !wrap) return;

    let raf = 0;
    let lastMove = 0;
    let x = -100;
    let y = -100;
    let rx = -100;
    let ry = -100;
    let gx = -100;
    let gy = -100;
    let hovering = false;
    let pressed = false;
    let visible = false;

    const show = () => {
      if (!visible) {
        visible = true;
        wrap.style.opacity = "1";
      }
    };
    const hide = () => {
      if (visible) {
        visible = false;
        wrap.style.opacity = "0";
      }
    };

    const loop = (now: number) => {
      // Sleep once the pointer has been still a while and the ring has
      // caught up; the next pointermove restarts the loop.
      const dx = x - rx;
      const dy = y - ry;
      if (now - lastMove > IDLE_MS && Math.hypot(dx, dy) < 0.5) {
        raf = 0;
        return;
      }
      rx += dx * 0.16;
      ry += dy * 0.16;
      gx += (x - gx) * 0.07;
      gy += (y - gy) * 0.07;
      const scale = pressed ? 0.72 : hovering ? 1.9 : 1;
      ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%) scale(${scale})`;
      ring.style.borderColor = hovering
        ? "rgba(182, 154, 112, 0.95)"
        : "rgba(182, 154, 112, 0.6)";
      glow.style.transform = `translate(${gx}px, ${gy}px) translate(-50%, -50%)`;
      glow.style.opacity = hovering ? "0.5" : "0.28";
      raf = requestAnimationFrame(loop);
    };
    const wake = (now: number) => {
      lastMove = now;
      if (!raf) raf = requestAnimationFrame(loop);
    };

    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      show();
      dot.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      wake(performance.now());
    };
    const onOver = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      hovering = !!t?.closest?.(INTERACTIVE_SELECTOR);
    };
    const onDown = () => {
      pressed = true;
      wake(performance.now());
    };
    const onUp = () => {
      pressed = false;
      wake(performance.now());
    };
    const onLeave = () => hide();
    const onEnter = () => show();

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerover", onOver, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);
    document.documentElement.addEventListener("mouseenter", onEnter);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerover", onOver);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.documentElement.removeEventListener("mouseleave", onLeave);
      document.documentElement.removeEventListener("mouseenter", onEnter);
      cancelAnimationFrame(raf);
    };
  }, [finePointer, reduced]);

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      style={{ opacity: 0 }}
      className="pointer-events-none fixed inset-0 z-[70] hidden transition-opacity duration-300 [@media(pointer:fine)]:block"
    >
      {/* Soft champagne glow — slowest follower, purely decorative. */}
      <div
        ref={glowRef}
        style={{ transform: OFFSCREEN, opacity: 0.28 }}
        className="fixed left-0 top-0 h-24 w-24 rounded-full bg-[radial-gradient(circle,rgba(182,154,112,0.35)_0%,rgba(182,154,112,0.12)_45%,transparent_70%)]"
      />
      <div
        ref={ringRef}
        style={{ transform: OFFSCREEN }}
        className="fixed left-0 top-0 h-9 w-9 rounded-full border border-gold/60"
      />
      <div
        ref={dotRef}
        style={{ transform: OFFSCREEN }}
        className="fixed left-0 top-0 h-1.5 w-1.5 rounded-full bg-gold"
      />
    </div>
  );
}
