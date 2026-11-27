/**
 * Design tokens — the single source of truth for colour, type, space
 * and motion.
 *
 * These values MIRROR the `@theme` block in `src/app/globals.css`,
 * which is what Tailwind actually compiles into utilities
 * (`bg-ivory`, `text-gold`, `font-display`, …). The CSS file is the
 * runtime source; keep the two in step whenever a token changes.
 *
 * The `colors` keys keep both naming styles on purpose: the short
 * semantic names (`bg`, `text`, `gold` …) and the CSS token names
 * (`ivory`, `cream`, `ink`, `stone`, `paper`) are the same values,
 * so JS code can use whichever reads better at the call site.
 */

export const theme = {
  colors: {
    // Semantic names.
    bg: "#F8F5EF",
    bgSecondary: "#EFE9DE",
    text: "#24221F",
    textSecondary: "#77716A",
    gold: "#B69A70",
    sage: "#A5AA95",
    white: "#FFFEFC",
    // CSS token names (identical values — see globals.css @theme).
    ivory: "#F8F5EF",
    cream: "#EFE9DE",
    ink: "#24221F",
    stone: "#77716A",
    paper: "#FFFEFC",
  },
  fonts: {
    heading: "var(--font-cormorant), Georgia, 'Times New Roman', serif",
    body: "var(--font-manrope), ui-sans-serif, system-ui, sans-serif",
    mono: "var(--font-dm-mono), ui-monospace, 'SF Mono', monospace",
  },
  /** Section rhythm: generous vertical padding, capped content width. */
  spacing: {
    sectionY: "6rem",
    sectionYSm: "8rem",
    containerMax: "72rem",
    gutter: "1rem",
    gutterSm: "1.5rem",
  },
  radii: {
    sm: "0.375rem",
    md: "0.5rem",
    pill: "9999px",
  },
  /** Tailwind breakpoints (px) — match the defaults in globals.css. */
  breakpoints: {
    sm: 640,
    md: 768,
    lg: 1024,
    xl: 1280,
  },
  shadows: {
    card: "0 10px 30px rgb(36 34 31 / 0.08)",
    lift: "0 24px 60px rgb(36 34 31 / 0.16)",
  },
  /** Motion: the flip-card easing in globals.css is `flip` (0.5s). */
  motion: {
    durationFast: "200ms",
    durationBase: "500ms",
    durationSlow: "900ms",
    easeFlip: "cubic-bezier(0.2, 0.7, 0.2, 1)",
    easeOut: "cubic-bezier(0.22, 1, 0.36, 1)",
  },
} as const;

export type Theme = typeof theme;
export type ThemeColorKey = keyof typeof theme.colors;
export type ThemeFontKey = keyof typeof theme.fonts;
