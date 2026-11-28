/**
 * FloralSprig — LANE 3 (atmosphere).
 *
 * A thin-line SVG sprig echoing the monogram wreath in the design
 * reference: one gently curving stem with a second side twig, small
 * outline leaves alternating along it, and tiny buds / berries at
 * the tips. Stroke-only (1.2px, muted gold #B69A70), no fill blobs,
 * no colour — it is ornament, not illustration. Enriched in round 3
 * (second twig, lower leaf pair, berry cluster) so it reads clearly
 * at 390px, including at the small sizes used in the hall backdrop.
 *
 * `flip` mirrors the sprig horizontally so a matching pair can frame
 * the top corners. Opacity and size are controlled by the caller's
 * className.
 */

type FloralSprigProps = {
  className?: string;
  flip?: boolean;
};

export default function FloralSprig({
  className,
  flip = false,
}: FloralSprigProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 120 220"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
      style={flip ? { transform: "scaleX(-1)" } : undefined}
    >
      <g
        stroke="#B69A70"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.75"
      >
        {/* Main stem — a gentle S-curve. */}
        <path d="M60 214 C58 172 63 132 58 92 C55 62 62 32 60 10" />
        {/* Side twigs — one right near the middle, one left lower. */}
        <path d="M59 118 C70 110 78 98 82 86" />
        <path d="M59 150 C50 142 44 130 42 118" />
        {/* Leaves — closed outline shapes, stroke only. */}
        <path d="M59 196 C49 190 42 179 40 166 C51 172 57 183 59 196 Z" />
        <path d="M60 192 C70 186 77 175 79 162 C68 168 62 179 60 192 Z" />
        <path d="M59 168 C48 162 40 150 38 136 C50 142 57 154 59 168 Z" />
        <path d="M60 140 C71 134 79 122 81 108 C69 114 62 126 60 140 Z" />
        <path d="M59 112 C49 106 42 95 40 82 C51 88 57 99 59 112 Z" />
        <path d="M60 84 C70 78 77 67 79 55 C68 61 62 72 60 84 Z" />
        <path d="M60 52 C51 47 45 38 44 28 C52 33 58 42 60 52 Z" />
        <path d="M60 30 C68 25 74 16 75 7 C67 12 61 20 60 30 Z" />
        {/* Buds — tiny open circles at the stem and twig tips. */}
        <circle cx="60" cy="8" r="2.4" />
        <circle cx="82" cy="84" r="2" />
        <circle cx="44" cy="26" r="1.8" />
        <circle cx="42" cy="116" r="1.8" />
        {/* Berries — small filled dots clustered near the top. */}
        <g fill="#B69A70" stroke="none">
          <circle cx="52" cy="18" r="1.7" />
          <circle cx="70" cy="14" r="1.7" />
          <circle cx="48" cy="40" r="1.5" />
          <circle cx="74" cy="22" r="1.5" />
        </g>
      </g>
    </svg>
  );
}
