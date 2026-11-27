"use client";

import { useState } from "react";
import { ExternalLink, Layers, MapPin } from "lucide-react";
import { wedding } from "@/config/wedding";

type MapLayer = "mapnik" | "hot";

const LAYER_OPTIONS: { id: MapLayer; label: string }[] = [
  { id: "mapnik", label: "Standard" },
  { id: "hot", label: "Detailed" },
];

/**
 * InteractiveMap — OpenStreetMap embed, no API key needed.
 *
 * The map loads only when the guest asks for it (click-to-load facade),
 * so the page stays light until then. Once loaded, the guest can pan and
 * zoom inside the frame, switch between the Standard and Detailed
 * (Humanitarian) tile layers, or open the full map on openstreetmap.org.
 * A decorative gold marker pulses over the venue pin at the centre.
 */
export default function InteractiveMap() {
  const v = wedding.venue;
  const [loaded, setLoaded] = useState(false);
  const [layer, setLayer] = useState<MapLayer>("mapnik");

  // The config URL pins the Standard (mapnik) layer; swapping the layer
  // query param is all it takes to switch tile styles.
  const src =
    layer === "mapnik"
      ? v.mapEmbedUrl
      : v.mapEmbedUrl.replace("layer=mapnik", "layer=hot");

  return (
    <figure className="relative mt-12 overflow-hidden rounded-md border border-gold/30 bg-cream shadow-[0_18px_50px_-24px_rgba(36,34,31,0.45)]">
      {/* Decorative corner flourishes */}
      <span aria-hidden="true" className="pointer-events-none absolute left-3 top-3 z-20 h-5 w-5 border-l-2 border-t-2 border-gold/70" />
      <span aria-hidden="true" className="pointer-events-none absolute right-3 top-3 z-20 h-5 w-5 border-r-2 border-t-2 border-gold/70" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-3 left-3 z-20 h-5 w-5 border-b-2 border-l-2 border-gold/70" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-3 right-3 z-20 h-5 w-5 border-b-2 border-r-2 border-gold/70" />

      <div className="relative h-[340px] w-full sm:h-[420px]">
        {!loaded ? (
          /* Click-to-load facade — no map tiles fetched until requested. */
          <div className="flex h-full flex-col items-center justify-center gap-4 bg-cream px-6 text-center">
            <span aria-hidden="true" className="relative flex h-14 w-14 items-center justify-center rounded-full border border-gold/50 bg-paper text-gold">
              <span className="absolute inset-0 animate-ping rounded-full bg-gold/25" />
              <MapPin className="relative h-6 w-6" />
            </span>
            <div>
              <p className="font-display text-2xl font-semibold text-ink">{v.name}</p>
              <p className="mt-1 text-sm text-stone">{v.address}</p>
            </div>
            <button
              type="button"
              onClick={() => setLoaded(true)}
              className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-xs font-semibold tracking-wide text-paper transition hover:bg-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              Load interactive map
            </button>
            <p className="font-mono text-[0.6rem] tracking-[0.25em] text-stone/80">
              MAP BY OPENSTREETMAP · LOADS ON TAP
            </p>
          </div>
        ) : (
          <>
            <iframe
              title={`Interactive map — ${v.name}, ${v.address}`}
              src={src}
              loading="lazy"
              className="h-full w-full border-0"
            />
            {/* Animated gold marker over the venue pin at the map centre */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2"
            >
              <span className="absolute -inset-4 animate-ping rounded-full bg-gold/40" />
              <span className="relative block h-4 w-4 rounded-full border-2 border-paper bg-gold shadow-lg" />
            </div>
          </>
        )}
      </div>

      {/* Map controls + caption bar */}
      <figcaption className="relative z-10 flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-gold/30 bg-paper px-4 py-3 sm:px-5">
        <span className="flex min-w-0 items-center gap-2 text-sm text-ink">
          <MapPin className="h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
          <span className="truncate">{v.address}</span>
        </span>

        {loaded && (
          <span className="ml-auto flex items-center gap-1 rounded-full border border-gold/40 p-1" role="group" aria-label="Map style">
            <Layers className="ml-1.5 h-3.5 w-3.5 shrink-0 text-gold" aria-hidden="true" />
            {LAYER_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setLayer(option.id)}
                aria-pressed={layer === option.id}
                className={`rounded-full px-3 py-1 text-[0.7rem] font-semibold tracking-wide transition ${
                  layer === option.id
                    ? "bg-ink text-paper"
                    : "text-stone hover:text-ink"
                }`}
              >
                {option.label}
              </button>
            ))}
          </span>
        )}

        <a
          href={v.mapLink}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open larger map of ${v.name} on OpenStreetMap (opens in a new tab)`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink underline decoration-gold decoration-2 underline-offset-4 transition hover:text-gold"
        >
          Open larger map
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </figcaption>
    </figure>
  );
}
