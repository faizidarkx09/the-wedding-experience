"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Menu } from "lucide-react";
import { navItems, wedding } from "@/config/wedding";
import { scrollToSection } from "@/components/effects/LenisProvider";
import MobileNavigation from "./MobileNavigation";

/**
 * Floating glass navigation.
 *
 * Desktop: centred glass pill with the monogram + date, a sliding active
 * pill (framer-motion layoutId), magnetic hover on the links, and a gold
 * animated underline on hover/focus. Mobile: hamburger opens the
 * full-screen MobileNavigation overlay (focus-trapped, Esc closes).
 *
 * Active section is tracked with an IntersectionObserver over the section
 * ids in `navItems`; when several sections intersect, the one whose top is
 * closest to the viewport top wins, and near the top of the page HOME is
 * forced active. Scrolling uses the shared Lenis helper so it stays in
 * sync with the LenisProvider (native smooth scroll under reduced motion).
 */
export default function Navigation() {
  const [active, setActive] = useState<string>("home");
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const magnetRefs = useRef(new Map<string, HTMLButtonElement>());
  const menuOpenRef = useRef(false);
  const reduceMotion = useReducedMotion() ?? false;

  // Active-section tracking + scrolled state.
  useEffect(() => {
    const visible = new Set<string>();

    const pickActive = () => {
      if (window.scrollY < 80) {
        setActive("home");
        return;
      }
      let best: string | null = null;
      let bestTop = Infinity;
      for (const id of visible) {
        const el = document.getElementById(id);
        if (!el) continue;
        const top = el.getBoundingClientRect().top;
        if (top < bestTop) {
          bestTop = top;
          best = id;
        }
      }
      if (best) setActive(best);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        pickActive();
      },
      { rootMargin: "-20% 0px -70% 0px" },
    );

    const observeAll = () => {
      for (const item of navItems) {
        const el = document.getElementById(item.id);
        if (el) observer.observe(el);
      }
    };
    observeAll();
    // Re-check once shortly after mount in case a section mounted late.
    const retry = window.setTimeout(observeAll, 800);

    const onScroll = () => {
      setScrolled(window.scrollY > 40);
      pickActive();
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(retry);
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    menuOpenRef.current = menuOpen;
  }, [menuOpen]);

  const closeMenu = useCallback(() => setMenuOpen(false), []);

  const go = useCallback((id: string) => {
    const wasOpen = menuOpenRef.current;
    setMenuOpen(false);
    if (wasOpen) {
      // Let the overlay release its scroll lock first, then scroll.
      window.setTimeout(() => scrollToSection(id), 60);
    } else {
      scrollToSection(id);
    }
  }, []);

  // Magnetic hover — fine pointers only, never under reduced motion.
  const onMagnet = (id: string, e: React.MouseEvent<HTMLButtonElement>) => {
    const el = magnetRefs.current.get(id);
    if (
      !el ||
      reduceMotion ||
      !window.matchMedia("(pointer: fine)").matches
    )
      return;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.3;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.4;
    el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  };
  const offMagnet = (id: string) => {
    const el = magnetRefs.current.get(id);
    if (el) el.style.transform = "";
  };

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-[75] transition-all duration-300 ${
          scrolled ? "py-2" : "py-3.5"
        }`}
      >
        <nav
          aria-label="Main navigation"
          className={`mx-auto flex w-[min(1100px,94vw)] items-center justify-between rounded-full border border-white/50 px-4 py-2 shadow-[0_10px_30px_rgba(36,34,31,0.08)] backdrop-blur-xl transition-all duration-300 sm:px-5 ${
            scrolled
              ? "bg-paper/85 shadow-[0_14px_36px_rgba(36,34,31,0.12)]"
              : "bg-paper/70"
          }`}
        >
          <button
            type="button"
            onClick={() => go("home")}
            className="flex shrink-0 items-baseline gap-2 rounded-full bg-transparent font-display text-xl font-semibold tracking-wide text-ink transition-colors duration-200 hover:text-gold"
            aria-label="Go to top — Maher and Elara"
          >
            <span className="text-gold">{wedding.couple.initials}</span>
            <span className="hidden font-mono text-[0.6rem] tracking-[0.3em] text-stone sm:inline">
              {wedding.date.display}
            </span>
          </button>

          {/* Desktop links — sliding active pill + animated underline. */}
          <ul className="relative hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const isActive = active === item.id;
              return (
                <li key={item.id} className="relative">
                  <button
                    ref={(el) => {
                      if (el) magnetRefs.current.set(item.id, el);
                      else magnetRefs.current.delete(item.id);
                    }}
                    type="button"
                    onClick={() => go(item.id)}
                    onMouseMove={(e) => onMagnet(item.id, e)}
                    onMouseLeave={() => offMagnet(item.id)}
                    aria-current={isActive ? "page" : undefined}
                    className={`group relative z-10 rounded-full px-3.5 py-2 font-mono text-[0.68rem] tracking-[0.22em] transition-[transform,color,background-color] duration-300 ease-out lg:px-4 ${
                      isActive
                        ? "text-paper"
                        : "text-ink hover:text-gold"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="nav-active-pill"
                        aria-hidden="true"
                        className="absolute inset-0 -z-10 rounded-full bg-ink shadow-[0_6px_20px_rgba(36,34,31,0.25)]"
                        transition={
                          reduceMotion
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 400, damping: 32 }
                        }
                      />
                    )}
                    <span className="relative">{item.label}</span>
                    {!isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-3.5 bottom-1 h-px origin-left scale-x-0 bg-gold transition-transform duration-300 ease-out group-hover:scale-x-100 group-focus-visible:scale-x-100"
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => go("rsvp")}
              className="hidden rounded-full bg-gold px-4 py-2 font-mono text-[0.68rem] tracking-[0.22em] text-paper transition-all duration-200 hover:bg-ink active:scale-[0.98] sm:block"
            >
              RSVP
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              className="rounded-full p-2 text-ink transition-colors duration-200 hover:bg-cream md:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </nav>
      </header>

      <MobileNavigation
        open={menuOpen}
        active={active}
        onClose={closeMenu}
        onNavigate={go}
      />
    </>
  );
}
