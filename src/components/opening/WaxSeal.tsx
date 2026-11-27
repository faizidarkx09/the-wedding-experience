"use client";

import { useEffect, useState } from "react";
import { wedding } from "@/config/wedding";

/**
 * Metallic champagne wax seal with the couple's monogram.
 *
 * Hand-poured look: an irregular, slightly wobbly blob (never a perfect
 * circle), a champagne-gold radial gradient with a specular sheen, an
 * embossed inner ring and an embossed "M&E" monogram in Cormorant Garamond.
 *
 * `state` drives the break — "intact" | "breaking" | "broken":
 *   intact   — whole seal, sheen and monogram visible.
 *   breaking — a jagged crack draws itself down the centre (stroke-dash
 *              animation) and the seal pulses very slightly, as if pressed.
 *   broken   — the seal splits into two halves that tumble away from each
 *              other (translate + rotate + fade, staggered), three small wax
 *              crumbs drop along the crack line, and the monogram fades
 *              first so the letters never hang in mid-air on a half-seal.
 *
 * The break is pure CSS transitions on SVG groups, so it works with WebGL
 * off and on any mobile browser. With prefers-reduced-motion the timings
 * collapse to zero — the seal simply appears broken, no animation.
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

  // Seal monogram from the config monogram ("M & E") with spaces
  // removed — never `initials` ("ME"): the ampersand must survive.
  // (Navigation/footer keep using `initials` for their compact wordmark.)
  const sealText = wedding.couple.monogram.replace(/\s/g, "");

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
  const crumbs: Array<{ cx: number; cy: number; dx: number; dy: number; r: number; delay: number }> = [
    { cx: 49, cy: 30, dx: -6, dy: 13, r: 2.4, delay: 0.1 },
    { cx: 52, cy: 55, dx: 7, dy: 11, r: 2.0, delay: 0.16 },
    { cx: 47, cy: 78, dx: -4, dy: 15, r: 2.6, delay: 0.22 },
  ];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={`Wax seal with the monogram ${wedding.couple.monogram}`}
      style={{
        display: "block",
        filter: "drop-shadow(0 8px 16px rgba(90, 70, 20, 0.35))",
      }}
    >
      <defs>
        <radialGradient id="waxGold" cx="38%" cy="30%" r="78%">
          <stop offset="0%" stopColor="#F0DCA8" />
          <stop offset="35%" stopColor="#D9BC7E" />
          <stop offset="62%" stopColor="#C9A86A" />
          <stop offset="85%" stopColor="#A98548" />
          <stop offset="100%" stopColor="#86682F" />
        </radialGradient>
        <radialGradient id="waxSheen" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <clipPath id="sealLeft">
          <rect x="0" y="0" width="50" height="100" />
        </clipPath>
        <clipPath id="sealRight">
          <rect x="50" y="0" width="50" height="100" />
        </clipPath>
      </defs>

      {/* Whole-seal pulse while the crack forms. */}
      <g
        style={{
          transform: state === "breaking" ? "scale(1.05)" : "scale(1)",
          transformOrigin: "50px 50px",
          transition: `transform ${0.35 * d}s ease`,
        }}
      >
        {/* Left half of the wax blob */}
        <g
          clipPath="url(#sealLeft)"
          style={{
            transform: leftTransform,
            opacity: broken ? 0 : 1,
            transformOrigin: "50px 50px",
            transition: halfTransition(0),
          }}
        >
          <path d={BLOB} fill="url(#waxGold)" />
          <path
            d={BLOB}
            fill="none"
            stroke="#F2E3BC"
            strokeWidth="1"
            opacity="0.5"
            transform="translate(50 50) scale(0.8) translate(-50 -50)"
          />
          <ellipse cx="38" cy="94" rx="3.2" ry="5" fill="url(#waxGold)" />
        </g>

        {/* Right half of the wax blob */}
        <g
          clipPath="url(#sealRight)"
          style={{
            transform: rightTransform,
            opacity: broken ? 0 : 1,
            transformOrigin: "50px 50px",
            transition: halfTransition(0.07),
          }}
        >
          <path d={BLOB} fill="url(#waxGold)" />
          <path
            d={BLOB}
            fill="none"
            stroke="#F2E3BC"
            strokeWidth="1"
            opacity="0.5"
            transform="translate(50 50) scale(0.8) translate(-50 -50)"
          />
          <ellipse cx="64" cy="95" rx="2.6" ry="4.2" fill="url(#waxGold)" />
        </g>

        {/* Specular sheen — vanishes as the seal splits. */}
        <ellipse
          cx="36"
          cy="27"
          rx="19"
          ry="10"
          fill="url(#waxSheen)"
          transform="rotate(-24 36 27)"
          style={{
            opacity: broken ? 0 : 1,
            transition: `opacity ${0.3 * d}s ease`,
          }}
        />

        {/* Crack line — always mounted so the draw-in can animate:
            invisible (dashoffset 100, opacity 0) while intact, draws itself
            down the centre while breaking, fades with the halves once broken. */}
        <path
          d="M50 5 L47 22 L53 38 L46 55 L54 72 L48 95"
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

        {/* Wax crumbs — appear as chips on the crack while breaking, then
            drop and fade as the halves split. */}
        {cracking &&
          crumbs.map((c) => (
            <circle
              key={`${c.cx}-${c.cy}`}
              cx={c.cx}
              cy={c.cy}
              r={c.r}
              fill="#A98548"
              style={{
                transform: broken ? `translate(${c.dx}px, ${c.dy}px)` : "translate(0px, 0px)",
                opacity: broken ? 0 : 0.95,
                transition:
                  `transform ${0.6 * d}s cubic-bezier(0.3, 0.7, 0.3, 1) ${c.delay * d}s, ` +
                  `opacity ${0.4 * d}s ease ${c.delay * d}s`,
              }}
            />
          ))}

        {/* Embossed monogram — shadow copy + lit copy, fades first on break. */}
        <g
          style={{
            opacity: broken ? 0 : 1,
            transition: `opacity ${0.3 * d}s ease`,
          }}
        >
          <text
            x="50"
            y="59"
            textAnchor="middle"
            fontFamily="'Cormorant Garamond', Georgia, 'Times New Roman', serif"
            fontSize="27"
            fontWeight="600"
            fill="#7A5A1E"
            opacity="0.55"
          >
            {sealText}
          </text>
          <text
            x="50"
            y="58"
            textAnchor="middle"
            fontFamily="'Cormorant Garamond', Georgia, 'Times New Roman', serif"
            fontSize="27"
            fontWeight="600"
            fill="#FFF7E0"
          >
            {sealText}
          </text>
        </g>
      </g>
    </svg>
  );
}

/**
 * The hand-poured wax blob: an irregular, slightly wobbly outline, drawn
 * once and reused by both halves (each half is the same path, clipped).
 */
const BLOB =
  "M50 4 " +
  "C64 3 78 8 86 20 " +
  "C94 32 96 46 92 60 " +
  "C88 74 80 86 66 92 " +
  "C54 97 40 96 28 90 " +
  "C16 84 7 72 5 58 " +
  "C3 44 6 30 14 19 " +
  "C22 8 36 5 50 4 Z";
