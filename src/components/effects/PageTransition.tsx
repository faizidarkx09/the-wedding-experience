"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";

/**
 * Page transition veil: a full-screen ivory panel carrying the couple's
 * monogram that covers the opening and lifts away once the invitation
 * has finished, so the site reveal feels like a scene change rather
 * than a hard cut. `active` is driven by the page (`active={!opened}`).
 *
 * The monogram fades a beat before the panel slides, and a thin gold
 * rule at the veil's lower edge trails the lift. Under reduced motion
 * there is no slide at all — the veil simply appears / disappears.
 */
export default function PageTransition({ active }: { active: boolean }) {
  const reduced = useReducedMotion();
  const [show, setShow] = useState(active);

  useEffect(() => {
    if (active) setShow(true);
  }, [active]);

  // Reduced motion: no animation, the veil is either there or it isn't.
  if (reduced) {
    if (!active) return null;
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center bg-ivory"
      >
        <p className="font-display text-4xl font-medium tracking-wide text-ink">
          M <span className="text-gold">&amp;</span> E
        </p>
      </div>
    );
  }

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center bg-ivory"
          initial={{ y: 0 }}
          animate={{ y: active ? 0 : "-100%" }}
          exit={{ y: "-100%" }}
          transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
          onAnimationComplete={() => {
            if (!active) setShow(false);
          }}
        >
          <motion.div
            className="flex flex-col items-center gap-4"
            initial={{ opacity: 1 }}
            animate={{ opacity: active ? 1 : 0 }}
            transition={{ duration: active ? 0.4 : 0.35 }}
          >
            <p className="font-display text-5xl font-medium tracking-wide text-ink sm:text-6xl">
              M <span className="text-gold">&amp;</span> E
            </p>
            <span aria-hidden="true" className="h-px w-16 bg-gold/70" />
            <p className="font-mono text-[0.65rem] tracking-[0.4em] text-stone">
              18 · 12 · 2026
            </p>
          </motion.div>
          {/* Gold edge that trails the lifting veil. */}
          <span
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[2px] bg-gold"
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
