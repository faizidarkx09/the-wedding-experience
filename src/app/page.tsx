"use client";

import Navigation from "@/components/navigation/Navigation";
import CinematicHero from "@/components/hero/CinematicHero";
import LoveTimeline from "@/components/story/LoveTimeline";
import EventSection from "@/components/events/EventSection";
import VenueSection from "@/components/venue/VenueSection";
import GalleryGrid from "@/components/gallery/GalleryGrid";
import DressCode from "@/components/dress-code/DressCode";
import RSVPForm from "@/components/rsvp/RSVPForm";
import WeddingFooter from "@/components/footer/WeddingFooter";
import { wedding } from "@/config/wedding";

/**
 * THE WEDDING EXPERIENCE — Maher & Elara, 18 December 2026.
 *
 * No opening screen: the homepage loads directly on the hero
 * (user order 2026-11-28 — the whole opening was removed; no
 * invitation intro, no tap-to-open, no skip, no opening veil).
 *
 * Site-wide effects (Lenis smooth scroll, cursor ring, scroll
 * progress) live in layout.tsx.
 *
 * Section order + ids (never rename — Navigation links to them):
 *   home        CinematicHero (+ Countdown)   id="home"
 *   story       LoveTimeline                  id="story"
 *   celebration EventSection                  id="celebration"
 *   location    VenueSection                  id="location"
 *   gallery     GalleryGrid                   id="gallery"
 *   dress code  DressCode                     (no nav id — not in navItems)
 *   rsvp        RSVP section below            id="rsvp"
 *   footer      WeddingFooter                 <footer> landmark
 */
export default function HomePage() {
  return (
    <>
      {/* Fixed header/nav landmark — outside <main>, as it should be. */}
      <Navigation />

      <main
        id="main-content"
        tabIndex={-1}
        className="min-h-svh bg-ivory font-body text-ink"
      >
        <CinematicHero />
        <LoveTimeline />
        <EventSection />
        <VenueSection />
        <GalleryGrid />
        <DressCode />

        <section
          id="rsvp"
          aria-label="RSVP"
          className="bg-cream py-24 sm:py-32"
        >
          <div className="mx-auto max-w-2xl px-4 sm:px-6">
            <header className="mb-12 text-center">
              <p className="eyebrow">{wedding.rsvp.deadlineLabel}</p>
              <h2 className="mt-4 font-display text-4xl font-medium text-ink sm:text-6xl">
                Will You Join Us?
              </h2>
              <p className="mx-auto mt-5 max-w-lg leading-relaxed text-stone">
                Your presence is the greatest gift. Tell us who is coming,
                what you would like to eat, and which song will get you on
                the dance floor.
              </p>
              <div className="rule-ornament mt-6">
                <span aria-hidden="true">◆</span>
              </div>
            </header>
            <RSVPForm />
          </div>
        </section>

        <section aria-label="Closing" className="bg-ivory py-20 text-center">
          <p className="font-display text-3xl italic text-ink sm:text-4xl">
            “Two souls, one beautiful story —{wedding.concept.toLowerCase()}.”
          </p>
          <p className="mt-4 font-mono text-[0.65rem] tracking-[0.35em] text-stone">
            {wedding.couple.names.toUpperCase()} · {wedding.date.display}
          </p>
        </section>
      </main>

      {/* <footer> landmark — outside <main>. */}
      <WeddingFooter />
    </>
  );
}
