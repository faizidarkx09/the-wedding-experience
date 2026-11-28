"use client";

import { useEffect, useState } from "react";
import { wedding } from "@/config/wedding";

/**
 * The user's own wax seal, as a photograph — not drawn in code.
 *
 * `public/images/opening/wax-seal.png` is the seal image the user
 * supplied (ornate gold wax, floral ring, empty centre circle), with
 * its white background removed to transparency and the couple's
 * "M&E" monogram baked into the centre circle in engraved dark
 * antique gold. The DOM path renders it as a plain <img>; the 3D
 * path uses the same PNG as a texture, so both paths look identical.
 *
 * `state` drives the break — "intact" | "breaking" | "broken":
 *   intact   — whole seal, monogram visible.
 *   breaking — a jagged crack draws itself down the centre and the
 *              seal pulses very slightly, as if pressed.
 *   broken   — the seal splits into two halves (each half is the same
 *              PNG, clipped to its side) that tumble away from each
 *              other, three small wax crumbs drop along the crack
 *              line, and the whole seal fades so nothing hangs in
 *              mid-air on a half-seal.
 *
 * The break is pure CSS transitions on the two clipped halves, so it
 * works with WebGL off and on any mobile browser. With
 * prefers-reduced-motion the timings collapse to zero — the seal
 * simply appears broken, no animation.
 */
export default function WaxSeal({
  state = "intact",
  size = 84,
}: {
  state?: "intact" | "breaking" | "broken";
  size?: number;
}) {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  // 0 when reduced motion is requested — every transition becomes instant.
  const d = reduced ? 0 : 1;
  const broken = state === "broken";
  const cracking = state !== "intact";

  const halfTransition = (delay: number) =>
    `transform ${0.65 * d}s cubic-bezier(0.3, 0.7, 0.3, 1) ${delay * d}s, ` +
    `opacity ${0.45 * d}s ease ${(0.18 + delay) * d}s`;

  const leftTransform = broken
    ? "translate(-15px, 7px) rotate(-40deg)"
    : "translate(0px, 0px) rotate(0deg)";
  const rightTransform = broken
    ? "translate(15px, 7px) rotate(40deg)"
    : "translate(0px, 0px) rotate(0deg)";

  // Wax crumbs that fall from the crack line as the halves split.
  // Positions are percentages of the seal box (the old SVG used a
  // 100x100 viewBox, so the numbers carry over unchanged).
  const crumbs: Array<{ left: number; top: number; dx: number; dy: number; r: number; delay: number }> = [
    { left: 49, top: 30, dx: -6, dy: 13, r: 2.4, delay: 0.1 },
    { left: 52, top: 55, dx: 7, dy: 11, r: 2.0, delay: 0.16 },
    { left: 47, top: 78, dx: -4, dy: 15, r: 2.6, delay: 0.22 },
  ];

  const imgStyle = (clip: string): React.CSSProperties => ({
    display: "block",
    width: "100%",
    height: "100%",
    objectFit: "contain",
    clipPath: clip,
    pointerEvents: "none",
  });

  return (
    <span
      role="img"
      aria-label={`Wax seal with the monogram ${wedding.couple.monogram}`}
      style={{
        display: "block",
        position: "relative",
        width: size,
        height: size,
        filter: "drop-shadow(0 8px 16px rgba(90, 70, 20, 0.35))",
        transform: state === "breaking" ? "scale(1.05)" : "scale(1)",
        transition: `transform ${0.35 * d}s ease`,
      }}
    >
      {/* Left half of the seal — the PNG clipped to its left side. */}
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          transform: leftTransform,
          opacity: broken ? 0 : 1,
          transition: halfTransition(0),
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/opening/wax-seal.png"
          alt=""
          draggable={false}
          style={imgStyle("inset(0 50% 0 0)")}
        />
      </span>

      {/* Right half of the seal — the PNG clipped to its right side. */}
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          transform: rightTransform,
          opacity: broken ? 0 : 1,
          transition: halfTransition(0.07),
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/opening/wax-seal.png"
          alt=""
          draggable={false}
          style={imgStyle("inset(0 0 0 50%)")}
        />
      </span>

      {/* Crack line — always mounted so the draw-in can animate:
          invisible (dashoffset 100, opacity 0) while intact, draws itself
          down the centre while breaking, fades with the halves once broken. */}
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
        }}
      >
        <path
          d="M50 5 L47 22 L53 38 L46 55 L54 72 L48 87"
          fill="none"
          stroke="#6E5222"
          strokeWidth="1.6"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={100}
          strokeDashoffset={cracking ? 0 : 100}
          style={{
            opacity: broken ? 0 : cracking ? 0.9 : 0,
            transition:
              `stroke-dashoffset ${0.45 * d}s ease-out, ` +
              `opacity ${0.3 * d}s ease ${(broken ? 0 : 0.15) * d}s`,
          }}
        />
      </svg>

      {/* Wax crumbs — appear as chips on the crack while breaking, then
          drop and fade as the halves split. */}
      {cracking &&
        crumbs.map((c) => (
          <span
            key={`${c.left}-${c.top}`}
            aria-hidden="true"
            style={{
              position: "absolute",
              left: `${c.left}%`,
              top: `${c.top}%`,
              width: c.r * 2,
              height: c.r * 2,
              marginLeft: -c.r,
              marginTop: -c.r,
              borderRadius: "50%",
              background: "#A98548",
              transform: broken ? `translate(${c.dx}px, ${c.dy}px)` : "translate(0px, 0px)",
              opacity: broken ? 0 : 0.95,
              transition:
                `transform ${0.6 * d}s cubic-bezier(0.3, 0.7, 0.3, 1) ${c.delay * d}s, ` +
                `opacity ${0.4 * d}s ease ${c.delay * d}s`,
            }}
          />
        ))}
    </span>
  );
}
