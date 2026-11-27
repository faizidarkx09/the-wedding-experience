"use client";

import { useEffect, useState } from "react";
import { navItems, wedding } from "@/config/wedding";
import { scrollToSection } from "@/components/effects/LenisProvider";

const BACK_TO_TOP_THRESHOLD = 600;

/**
 * Site footer — monogram, date & venue, quick navigation, credits,
 * and a back-to-top button. All couple/date/venue copy comes from
 * src/config/wedding.ts; nothing is hard-coded here.
 */
export default function WeddingFooter() {
  const [showBackToTop, setShowBackToTop] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShowBackToTop(window.scrollY > BACK_TO_TOP_THRESHOLD);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToTop = () => {
    // Reduced motion: jump instantly. Otherwise reuse the site's smooth
    // scroll helper (Lenis when active) to the top of the hero.
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      window.scrollTo(0, 0);
      return;
    }
    scrollToSection("home");
  };

  const weddingYear = wedding.date.iso.slice(0, 4);

  return (
    <footer className="bg-ink px-4 py-16 text-center text-paper sm:py-20">
      {/* Couple monogram — double gold ring, initials from config. */}
      <div
        aria-hidden="true"
        className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-gold/70 outline outline-1 outline-offset-4 outline-gold/40"
      >
        <span className="font-display text-2xl font-medium tracking-[0.08em] text-gold">
          {wedding.couple.initials}
        </span>
      </div>

      <p className="mt-8 font-mono text-[0.65rem] tracking-[0.45em] text-gold">
        {wedding.concept.toUpperCase()}
      </p>
      <p className="mt-6 font-display text-4xl font-medium tracking-wide sm:text-5xl">
        {wedding.couple.names}
      </p>
      <p className="mt-4 font-display text-xl italic text-paper/80">
        {wedding.couple.tagline}
      </p>

      {/* Date, day & time, then venue. */}
      <p className="mt-6 font-mono text-[0.7rem] leading-relaxed tracking-[0.35em] text-paper/70">
        {wedding.date.day.toUpperCase()} · {wedding.date.display} ·{" "}
        {wedding.date.time.toUpperCase()}
      </p>
      <p className="mt-3 font-display text-lg text-paper/85">
        {wedding.venue.name}
      </p>
      <p className="mt-1 font-mono text-[0.65rem] tracking-[0.3em] text-paper/60">
        {wedding.venue.shortAddress.toUpperCase()}
      </p>

      {/* Decorative divider — same ornament pattern as every section. */}
      <div className="rule-ornament mt-10" aria-hidden="true">
        <span>◆</span>
      </div>

      {/* Quick nav — same anchors as the main navigation. */}
      <nav aria-label="Footer navigation" className="mt-10">
        <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 px-2">
          {navItems.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="bg-transparent font-mono text-[0.65rem] tracking-[0.25em] text-paper/80 underline-offset-4 transition hover:text-paper hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {/* Bottom bar — credits + copyright, with a text back-to-top link. */}
      <div className="mx-auto mt-10 max-w-xl border-t border-paper/15 pt-6">
        <p className="text-xs leading-relaxed text-paper/60">
          {wedding.projectName} — crafted with love for{" "}
          {wedding.couple.names}.
          <br />
          Photos on this page are stand-ins; the couple&apos;s real
          photographs will replace them before invitations go out.
        </p>
        <p className="mt-4 font-mono text-[0.6rem] tracking-[0.3em] text-paper/50">
          © {weddingYear} {wedding.couple.names.toUpperCase()} · ALL MOMENTS
          RESERVED
        </p>
        <button
          type="button"
          onClick={scrollToTop}
          className="mt-5 bg-transparent font-mono text-[0.65rem] tracking-[0.3em] text-gold underline-offset-4 transition hover:text-paper hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
        >
          BACK TO TOP ↑
        </button>
      </div>

      {/* Floating back-to-top — appears once the page is scrolled. */}
      <button
        type="button"
        onClick={scrollToTop}
        aria-label="Back to top"
        aria-hidden={!showBackToTop}
        tabIndex={showBackToTop ? 0 : -1}
        className={`fixed bottom-5 right-5 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-gold/60 bg-ink/90 text-gold shadow-lg backdrop-blur transition-all duration-300 hover:bg-gold hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold motion-reduce:transition-none ${
          showBackToTop
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-3 opacity-0"
        }`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
        >
          <path d="M12 19V5" />
          <path d="m5 12 7-7 7 7" />
        </svg>
      </button>
    </footer>
  );
}
