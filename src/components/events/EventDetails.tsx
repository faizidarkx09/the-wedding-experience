"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import {
  BedDouble,
  CalendarPlus,
  Car,
  Check,
  Clock,
  MapPin,
  Navigation,
  Shirt,
  X,
} from "lucide-react";
import { wedding, type WeddingEvent } from "@/config/wedding";
import { downloadIcs, directionsUrl } from "@/lib/calendar";
import { useReducedMotion } from "@/hooks/useReducedMotion";

/** "3 hours" / "3.5 hours" from the event's ISO start/end. */
function durationLabel(event: WeddingEvent): string {
  const hours = (new Date(event.end).getTime() - new Date(event.start).getTime()) / 3_600_000;
  if (Number.isInteger(hours)) return `${hours} hour${hours === 1 ? "" : "s"}`;
  return `${hours.toFixed(1)} hours`;
}

type EventDetailsProps = {
  /** Null = closed. The parent owns which event is open. */
  event: WeddingEvent | null;
  onClose: () => void;
};

/**
 * Expanded detail view for one event — an accessible modal dialog.
 * Esc closes, backdrop click closes, focus is moved in on open and
 * restored to the trigger on close, Tab cycles inside the dialog, and
 * body scroll is locked while it is open. Reduced-motion users get no
 * enter/exit animation.
 */
export default function EventDetails({ event, onClose }: EventDetailsProps) {
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [added, setAdded] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => setMounted(true), []);

  // Reset the "added" confirmation whenever a different event opens.
  useEffect(() => {
    setAdded(false);
  }, [event?.id]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!event) return;
    triggerRef.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        return;
      }
      // Simple focus trap: keep Tab cycling inside the dialog.
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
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
      document.body.style.overflow = prevOverflow;
      triggerRef.current?.focus();
    };
  }, [event, onClose]);

  const handleAddToCalendar = () => {
    if (!event) return;
    downloadIcs(event);
    setAdded(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setAdded(false), 3000);
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {event && (
        <motion.div
          key="backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.25 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 backdrop-blur-sm sm:items-center sm:p-6"
          onClick={onClose}
        >
          <motion.div
            key="dialog"
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-details-title"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 48, scale: 0.98 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 32, scale: 0.98 }}
            transition={{ duration: reduced ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="relative max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-lg bg-paper shadow-[0_32px_80px_rgba(36,34,31,0.35)] sm:rounded-md"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Image header */}
            <div className="relative aspect-[16/9] overflow-hidden">
              <Image
                src={event.image}
                alt={event.imageAlt}
                fill
                sizes="(max-width: 640px) 100vw, 576px"
                className="object-cover"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-ink/55 via-ink/10 to-transparent"
                aria-hidden="true"
              />
              <p className="absolute bottom-4 left-5 rounded-full bg-paper/90 px-3.5 py-1.5 font-mono text-[0.65rem] tracking-[0.22em] text-ink backdrop-blur-sm">
                {event.dateLabel.toUpperCase()}
              </p>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="Close event details"
                className="absolute right-4 top-4 inline-flex h-11 w-11 items-center justify-center rounded-full bg-paper/90 text-ink backdrop-blur-sm transition hover:bg-paper focus-visible:outline-2 focus-visible:outline-gold"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 sm:p-8">
              <h3
                id="event-details-title"
                className="font-display text-3xl font-semibold leading-tight text-ink"
              >
                {event.title}
              </h3>
              <p className="mt-3 leading-relaxed text-stone">{event.description}</p>

              {/* At a glance */}
              <dl className="mt-6 space-y-3 border-y border-gold/25 py-5 text-sm text-ink">
                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                  <dt className="sr-only">Time</dt>
                  <dd>
                    {event.timeLabel}
                    <span className="text-stone"> · {durationLabel(event)}</span>
                  </dd>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                  <dt className="sr-only">Venue</dt>
                  <dd>
                    {event.venue}
                    <span className="block text-stone">{wedding.venue.address}</span>
                  </dd>
                </div>
                <div className="flex items-start gap-3">
                  <Shirt className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                  <dt className="sr-only">Dress code</dt>
                  <dd>{event.dressCode}</dd>
                </div>
              </dl>

              {/* Practical info — same hotel for every event. */}
              <div className="mt-6 space-y-4 text-sm leading-relaxed">
                <div className="flex items-start gap-3">
                  <Car className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                  <p>
                    <span className="font-semibold text-ink">Getting there. </span>
                    <span className="text-stone">{wedding.venue.parking}</span>
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <BedDouble className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                  <p>
                    <span className="font-semibold text-ink">Staying over. </span>
                    <span className="text-stone">{wedding.venue.accommodation}</span>
                  </p>
                </div>
              </div>

              {/* Actions */}
              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <button
                  type="button"
                  onClick={handleAddToCalendar}
                  className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-3 text-xs font-semibold tracking-wide text-paper transition ${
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
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-gold/60 px-5 py-3 text-xs font-semibold tracking-wide text-ink transition hover:border-gold hover:bg-cream"
                >
                  <Navigation className="h-4 w-4" aria-hidden="true" />
                  Get Directions
                </a>
              </div>
              <p aria-live="polite" className="sr-only">
                {added ? `${event.title} calendar file downloaded.` : ""}
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
