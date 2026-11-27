"use client";

import { useState } from "react";
import Image from "next/image";
import { BedDouble, CalendarDays, Car, Check, Clock, Copy, MapPin, Navigation } from "lucide-react";
import { images, wedding } from "@/config/wedding";
import InteractiveMap from "./InteractiveMap";

/**
 * Venue: editorial photo, address (with copy-to-clipboard), ceremony
 * date/time at a glance, parking + accommodation, Google Maps directions,
 * and the interactive OpenStreetMap embed below.
 */
export default function VenueSection() {
  const v = wedding.venue;
  const [copied, setCopied] = useState(false);

  const copyAddress = async () => {
    const text = `${v.name}, ${v.address}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard API unavailable (older browsers / non-secure context):
      // fall back to a temporary textarea + execCommand.
      const el = document.createElement("textarea");
      el.value = text;
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      try {
        document.execCommand("copy");
      } catch {
        /* Copy unsupported — leave the button state unchanged. */
        document.body.removeChild(el);
        return;
      }
      document.body.removeChild(el);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };

  return (
    <section id="location" aria-label="Venue and location" className="bg-ivory py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <header className="mb-14 text-center sm:mb-20">
          <p className="eyebrow">Where we gather</p>
          <h2 className="mt-4 font-display text-4xl font-medium text-ink sm:text-6xl">
            The Venue
          </h2>
          <div className="rule-ornament mt-6"><span aria-hidden="true">◆</span></div>
        </header>

        <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-14">
          <div className="relative overflow-hidden rounded-md">
            <div className="relative aspect-[4/3]">
              <Image
                src={images.venue}
                alt="The Pearl Continental Grand Ballroom, Lahore"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                loading="lazy"
                className="object-cover transition duration-700 motion-safe:hover:scale-[1.03]"
              />
            </div>
            <div className="absolute bottom-4 left-4 right-4 rounded-md bg-paper/90 px-5 py-4 backdrop-blur-sm sm:right-auto">
              <p className="font-display text-xl font-semibold text-ink">{v.name}</p>
              <p className="mt-1 flex items-start gap-1.5 text-sm text-stone">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                {v.address}
              </p>
            </div>
          </div>

          <div>
            <h3 className="font-display text-2xl font-semibold text-ink sm:text-3xl">
              {v.tagline}
            </h3>
            <p className="mt-4 leading-relaxed text-stone">
              {v.description}
            </p>

            {/* At a glance — ceremony date, time, city (from wedding config) */}
            <dl className="mt-8 grid grid-cols-3 divide-x divide-gold/30 rounded-md border border-gold/30 bg-paper text-center">
              <div className="px-2 py-4">
                <dt className="flex items-center justify-center gap-1 font-mono text-[0.6rem] tracking-[0.2em] text-gold">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  DATE
                </dt>
                <dd className="mt-1.5 text-xs font-semibold leading-snug text-ink sm:text-sm">
                  {wedding.date.display}
                </dd>
              </div>
              <div className="px-2 py-4">
                <dt className="flex items-center justify-center gap-1 font-mono text-[0.6rem] tracking-[0.2em] text-gold">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  TIME
                </dt>
                <dd className="mt-1.5 text-xs font-semibold leading-snug text-ink sm:text-sm">
                  {wedding.date.time}
                </dd>
              </div>
              <div className="px-2 py-4">
                <dt className="flex items-center justify-center gap-1 font-mono text-[0.6rem] tracking-[0.2em] text-gold">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  CITY
                </dt>
                <dd className="mt-1.5 text-xs font-semibold leading-snug text-ink sm:text-sm">
                  {v.shortAddress}
                </dd>
              </div>
            </dl>

            <div className="mt-8 space-y-6">
              <div className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gold/50 text-gold">
                  <Car className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h4 className="font-semibold text-ink">Parking</h4>
                  <p className="mt-1 text-sm leading-relaxed text-stone">{v.parking}</p>
                </div>
              </div>
              <div className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gold/50 text-gold">
                  <BedDouble className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h4 className="font-semibold text-ink">Staying over</h4>
                  <p className="mt-1 text-sm leading-relaxed text-stone">{v.accommodation}</p>
                </div>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href={v.directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Get directions to ${v.name} on Google Maps (opens in a new tab)`}
                className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-xs font-semibold tracking-wide text-paper transition hover:bg-gold"
              >
                <Navigation className="h-4 w-4" aria-hidden="true" />
                Get Directions
              </a>
              <button
                type="button"
                onClick={copyAddress}
                aria-live="polite"
                className="inline-flex items-center gap-2 rounded-full border border-gold/50 px-5 py-3 text-xs font-semibold tracking-wide text-ink transition hover:border-gold hover:text-gold"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-gold" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                {copied ? "Address copied" : "Copy address"}
              </button>
            </div>
          </div>
        </div>

        <InteractiveMap />
      </div>
    </section>
  );
}
