"use client";

import { useEffect, useRef, useState } from "react";
import { gsap, registerGsap } from "@/animations/gsap";
import { events, wedding, type WeddingEvent } from "@/config/wedding";
import EventCard from "./EventCard";
import EventDetails from "./EventDetails";

/**
 * The celebration — four events across three days.
 * Owns the EventDetails modal state; the header reveals as a GSAP
 * staggered sequence (eyebrow → title → intro → rule) once on scroll,
 * skipped entirely for reduced-motion users.
 */
export default function EventSection() {
  const [selected, setSelected] = useState<WeddingEvent | null>(null);
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    registerGsap();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        "[data-reveal]",
        { opacity: 0, y: 28 },
        {
          opacity: 1,
          y: 0,
          duration: 0.9,
          ease: "power3.out",
          stagger: 0.12,
          scrollTrigger: { trigger: rootRef.current, start: "top 78%", once: true },
        },
      );
      gsap.fromTo(
        "[data-rule]",
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 1,
          ease: "power4.out",
          delay: 0.45,
          scrollTrigger: { trigger: rootRef.current, start: "top 78%", once: true },
        },
      );
    }, rootRef);
    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={rootRef}
      id="celebration"
      aria-label="Celebration events"
      className="bg-cream py-24 sm:py-32"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <header className="mb-14 text-center sm:mb-20">
          <p data-reveal className="eyebrow">
            Three days · Four moments
          </p>
          <h2
            data-reveal
            className="mt-4 font-display text-4xl font-medium text-ink sm:text-6xl"
          >
            The Celebration
          </h2>
          <p data-reveal className="mx-auto mt-5 max-w-xl leading-relaxed text-stone">
            From the first welcome toast to the last dance — everything happens
            at The Pearl Continental, Lahore. Add any event to your calendar
            with one tap, or open it for directions, dress code and timings.
          </p>
          <div data-rule className="rule-ornament mt-6">
            <span aria-hidden="true">◆</span>
          </div>
        </header>

        <div className="grid gap-6 sm:gap-8 md:grid-cols-2">
          {events.map((event, i) => (
            <EventCard
              key={event.id}
              event={event}
              index={i}
              featured={event.id === "ceremony"}
              onDetails={setSelected}
            />
          ))}
        </div>

        <p data-reveal className="mx-auto mt-12 max-w-xl text-center text-sm leading-relaxed text-stone">
          All four events take place at {wedding.venue.name}, {wedding.venue.shortAddress}.
          Complimentary valet parking runs from 4:00 PM — tap any event for
          full details.
        </p>
      </div>

      <EventDetails event={selected} onClose={() => setSelected(null)} />
    </section>
  );
}
