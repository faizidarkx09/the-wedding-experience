"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { navItems, wedding } from "@/config/wedding";
import { getLenis } from "@/components/effects/LenisProvider";

export type MobileNavigationProps = {
  /** Whether the overlay is open. */
  open: boolean;
  /** Id of the section currently in view (drives the active row). */
  active: string;
  /** Close the overlay (Esc, close button, backdrop not needed — full screen). */
  onClose: () => void;
  /** Navigate to a section; the parent closes the overlay, then scrolls. */
  onNavigate: (id: string) => void;
};

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Full-screen mobile menu overlay.
 *
 * Controlled by Navigation: it owns `open` state and passes `onClose` /
 * `onNavigate`. While open it locks scrolling (Lenis stop + body overflow),
 * traps Tab focus inside the dialog, closes on Escape, and returns focus to
 * whatever triggered it when it closes.
 */
export default function MobileNavigation({
  open,
  active,
  onClose,
  onNavigate,
}: MobileNavigationProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const reduceMotion = useReducedMotion() ?? false;

  useEffect(() => {
    if (!open) return;

    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    // Lock scrolling: stop Lenis (it drives window scroll) and, for the
    // reduced-motion path where Lenis never started, lock the body too.
    const lenis = getLenis();
    lenis?.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Move focus into the dialog so keyboard users land on the close button.
    closeRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab") return;
      const root = dialogRef.current;
      if (!root) return;
      const items = Array.from(
        root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      lenis?.start();
      document.body.style.overflow = prevOverflow;
      previouslyFocusedRef.current?.focus();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          id="mobile-menu"
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label="Menu — Maher and Elara"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.25 }}
          className="fixed inset-0 z-[80] flex flex-col overflow-y-auto bg-ivory/[0.98] backdrop-blur-xl md:hidden"
        >
          {/* Top bar — mirrors the floating nav's brand + close control. */}
          <div className="flex items-center justify-between px-5 pt-5">
            <p className="flex items-baseline gap-2">
              <span className="font-display text-xl font-semibold tracking-wide text-gold">
                {wedding.couple.initials}
              </span>
              <span className="font-mono text-[0.6rem] tracking-[0.3em] text-stone">
                {wedding.date.display}
              </span>
            </p>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close menu"
              className="rounded-full bg-cream p-2.5 text-ink transition-colors duration-200 hover:bg-gold hover:text-paper"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Links — large serif rows, staggered entrance, active in gold. */}
          <nav aria-label="Mobile navigation" className="flex flex-1 flex-col justify-center px-6 py-6">
            <ul className="flex flex-col">
              {navItems.map((item, i) => {
                const isActive = active === item.id;
                return (
                  <motion.li
                    key={item.id}
                    initial={reduceMotion ? false : { opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: reduceMotion ? 0 : 0.35,
                      delay: reduceMotion ? 0 : 0.08 + i * 0.06,
                      ease: "easeOut",
                    }}
                    className="border-b border-ink/10 last:border-b-0"
                  >
                    <button
                      type="button"
                      onClick={() => onNavigate(item.id)}
                      aria-current={isActive ? "page" : undefined}
                      className="group flex w-full items-baseline gap-4 py-4 text-left"
                    >
                      <span className="font-mono text-[0.65rem] tracking-[0.3em] text-gold">
                        0{i + 1}
                      </span>
                      <span
                        className={`font-display text-[2rem] leading-none font-medium tracking-wide transition-colors duration-200 ${
                          isActive
                            ? "text-gold"
                            : "text-ink group-hover:text-gold"
                        }`}
                      >
                        {item.label}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`ml-auto font-display text-xl transition-opacity duration-200 ${
                          isActive
                            ? "text-gold opacity-100"
                            : "text-stone opacity-0 group-hover:opacity-100"
                        }`}
                      >
                        →
                      </span>
                    </button>
                  </motion.li>
                );
              })}
            </ul>
          </nav>

          {/* Footer — couple, date, venue. */}
          <motion.div
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{
              duration: reduceMotion ? 0 : 0.4,
              delay: reduceMotion ? 0 : 0.45,
            }}
            className="px-6 pb-8 pt-4 text-center"
          >
            <div className="rule-ornament">
              <span aria-hidden="true">◆</span>
            </div>
            <p className="mt-4 font-display text-lg italic text-ink">
              {wedding.couple.names}
            </p>
            <p className="mt-1.5 font-mono text-[0.65rem] tracking-[0.3em] text-stone">
              {wedding.date.display} · {wedding.venue.shortAddress}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
