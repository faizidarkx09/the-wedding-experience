"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CalendarPlus,
  Check,
  Clock,
  MapPin,
  Navigation,
  Shirt,
} from "lucide-react";
import type { WeddingEvent } from "@/config/wedding";
import { downloadIcs, directionsUrl } from "@/lib/calendar";
import { useReducedMotion } from "@/hooks/useReducedMotion";

type EventCardProps = {
  event: WeddingEvent;
  index: number;
  /** Ceremony only: full-width, horizontal layout with a gold band. */
  featured?: boolean;
  /** Opens the EventDetails modal for this event. */
  onDetails?: (event: WeddingEvent) => void;
};

/** Per-event accent — each of the four cards reads differently at a glance. */
const ACCENTS: Record<string, { chip: string; rule: string; tag?: string }> = {
  "welcome-dinner": {
    chip: "bg-sage/90 text-ink",
    rule: "bg-sage",
  },
  mehndi: {
    chip: "bg-gold/90 text-paper",
    rule: "bg-gold",
    tag: "Henna · Music · Dance",
  },
  ceremony: {
    chip: "bg-ink/85 text-paper",
    rule: "bg-gold",
    tag: "The Main Event",
  },
  reception: {
    chip: "bg-ink/85 text-paper",
    rule: "bg-gold",
    tag: "Dinner · Speeches · First Dance",
  },
};

/**
 * One event card — image, date, time, venue, dress code, description,
 * working Add to Calendar (.ics download with confirmation) and
 * Get Directions (Google Maps), plus a View details button that opens
 * the EventDetails modal. The ceremony card is featured: full-width
 * and horizontal on desktop.
 */
export default function EventCard({ event, index, featured = false, onDetails }: EventCardProps) {
  const reduced = useReducedMotion();
  const [added, setAdded] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleAddToCalendar = () => {
    downloadIcs(event);
    setAdded(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setAdded(false), 3000);
  };

  const accent = ACCENTS[event.id] ?? { chip: "bg-ink/85 text-paper", rule: "bg-gold" };
  const dayNo = String(index + 1).padStart(2, "0");

  return (
    <motion.article
      initial={reduced ? false : { opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.7, delay: (index % 2) * 0.12, ease: [0.22, 1, 0.36, 1] }}
      whileHover={reduced ? undefined : { y: -6 }}
      className={`group relative flex flex-col overflow-hidden rounded-md bg-paper shadow-[0_14px_40px_rgba(36,34,31,0.09)] ${
        featured ? "md:col-span-2 md:flex-row" : ""
      }`}
    >
      {/* Gold hairline — the card's top edge, thickens on hover. */}
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 z-10 h-[3px] ${accent.rule} transition-[height] duration-300 group-hover:h-[5px]`}
      />

      <div
        className={`relative overflow-hidden ${
          featured ? "aspect-[16/10] md:aspect-auto md:w-[46%] md:shrink-0" : "aspect-[16/10]"
        }`}
      >
        <Image
          src={event.image}
          alt={event.imageAlt}
          fill
          sizes={featured ? "(max-width: 768px) 100vw, 46vw" : "(max-width: 768px) 100vw, 50vw"}
          loading="lazy"
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-ink/35 via-transparent to-transparent"
          aria-hidden="true"
        />
        <div className="absolute left-4 top-4 flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-3.5 py-1.5 font-mono text-[0.65rem] tracking-[0.22em] backdrop-blur-sm ${accent.chip}`}
          >
            {event.dateLabel.toUpperCase()}
          </span>
        </div>
        <span
          aria-hidden="true"
          className="absolute bottom-3 right-4 font-display text-5xl font-medium text-paper/85 drop-shadow-[0_1px_6px_rgba(36,34,31,0.45)]"
        >
          {dayNo}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-6 sm:p-7">
        {accent.tag && (
          <p className="mb-2 font-mono text-[0.65rem] uppercase tracking-[0.28em] text-gold">
            {accent.tag}
          </p>
        )}
        <h3 className="font-display text-2xl font-semibold leading-tight text-ink sm:text-[1.7rem]">
          {event.title}
        </h3>
        <p className="mt-3 text-[0.95rem] leading-relaxed text-stone">{event.description}</p>

        <dl className="mt-5 space-y-2.5 text-sm text-ink">
          <div className="flex items-start gap-2.5">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
            <dt className="sr-only">Time</dt>
            <dd>{event.timeLabel}</dd>
          </div>
          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
            <dt className="sr-only">Venue</dt>
            <dd>{event.venue}</dd>
          </div>
          <div className="flex items-start gap-2.5">
            <Shirt className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
            <dt className="sr-only">Dress code</dt>
            <dd>{event.dressCode}</dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleAddToCalendar}
            className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold tracking-wide text-paper transition ${
              added ? "bg-sage" : "bg-ink hover:bg-gold"
            }`}
          >
            {added ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : (
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            )}
            {added ? "Added to calendar" : "Add to Calendar"}
          </button>
          <a
            href={directionsUrl(event.venue)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-gold/60 px-4 py-2.5 text-xs font-semibold tracking-wide text-ink transition hover:border-gold hover:bg-cream"
          >
            <Navigation className="h-4 w-4" aria-hidden="true" />
            Get Directions
          </a>
          <button
            type="button"
            onClick={() => onDetails?.(event)}
            aria-haspopup="dialog"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 py-2.5 text-xs font-semibold tracking-wide text-gold transition hover:text-ink"
          >
            View details
            <ArrowRight
              className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
              aria-hidden="true"
            />
          </button>
        </div>
        <p aria-live="polite" className="sr-only">
          {added ? `${event.title} calendar file downloaded.` : ""}
        </p>
      </div>
    </motion.article>
  );
}
