"use client";

import { useCallback, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Flower2, MoonStar, Shirt, Sparkles, Sun } from "lucide-react";
import { dressPalette, events, images } from "@/config/wedding";

/**
 * Dress code: an interactive palette explorer.
 *
 * Five swatches (Champagne / Sage / Ivory / Mocha / Soft Gold). Selecting a
 * swatch updates the preview panel, the description, the wear guidance and
 * the events it suits best. Formal and traditional guidance are kept as two
 * clearly separated sections below, followed by per-event notes drawn from
 * the shared `events` config.
 *
 * Accessibility: the swatches are a real radiogroup — arrow keys move
 * between colours, each button carries role="radio" + aria-checked, and
 * selection changes are announced via aria-live. Motion is disabled when
 * the user prefers reduced motion.
 */
export default function DressCode() {
  const reduceMotion = useReducedMotion();
  const [activeId, setActiveId] = useState(dressPalette[0].id);
  const active = dressPalette.find((s) => s.id === activeId) ?? dressPalette[0];
  const detail = SWATCH_DETAIL[active.id] ?? SWATCH_DETAIL.champagne;
  const swatchRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const selectByIndex = useCallback((index: number) => {
    const next = dressPalette[(index + dressPalette.length) % dressPalette.length];
    setActiveId(next.id);
    swatchRefs.current[index]?.focus();
  }, []);

  const onSwatchKeyDown = (event: React.KeyboardEvent, index: number) => {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      selectByIndex(index + 1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      selectByIndex(index - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectByIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      selectByIndex(dressPalette.length - 1);
    }
  };

  return (
    <section aria-label="Dress code" className="bg-ivory py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <header className="mb-14 text-center sm:mb-20">
          <p className="eyebrow">What to wear</p>
          <h2 className="mt-4 font-display text-4xl font-medium text-ink sm:text-6xl">
            Dress Code
          </h2>
          <p className="mx-auto mt-5 max-w-xl leading-relaxed text-stone">
            Five colours, one palette. Tap a swatch to see how to wear it —
            formal or traditional, the choice is yours.
          </p>
          <div className="rule-ornament mt-6">
            <span aria-hidden="true">◆</span>
          </div>
        </header>

        {/* ——— Swatch explorer ——— */}
        <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-14">
          <div>
            <p id="swatch-label" className="font-mono text-xs tracking-[0.2em] text-stone uppercase">
              The palette — choose a colour
            </p>
            <div
              role="radiogroup"
              aria-labelledby="swatch-label"
              className="mt-4 flex flex-wrap gap-3 sm:gap-4"
            >
              {dressPalette.map((sw, index) => {
                const selected = activeId === sw.id;
                return (
                  <button
                    key={sw.id}
                    ref={(el) => {
                      swatchRefs.current[index] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={`${sw.name} — ${sw.hex}`}
                    onClick={() => setActiveId(sw.id)}
                    onKeyDown={(e) => onSwatchKeyDown(e, index)}
                    className={`flex h-14 w-14 items-center justify-center rounded-full border-2 shadow-md transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold sm:h-20 sm:w-20 ${
                      selected
                        ? "scale-110 border-ink"
                        : "border-white/70 hover:scale-105"
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  >
                    {selected && (
                      <Check
                        className="h-5 w-5 sm:h-6 sm:w-6"
                        style={{ color: sw.textOn }}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Live preview — the colour fills the panel as it changes */}
            <div
              aria-live="polite"
              className="mt-8 overflow-hidden rounded-md border border-gold/30"
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={active.id}
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                  transition={{ duration: reduceMotion ? 0.01 : 0.35 }}
                >
                  {/* Colour field */}
                  <div
                    className="relative flex min-h-40 items-end justify-between p-6 transition-colors duration-500 sm:min-h-48"
                    style={{ backgroundColor: active.hex }}
                  >
                    <div>
                      <p
                        className="font-mono text-[11px] tracking-[0.25em] uppercase"
                        style={{ color: active.textOn, opacity: 0.75 }}
                      >
                        Colour {dressPalette.findIndex((s) => s.id === active.id) + 1} of{" "}
                        {dressPalette.length}
                      </p>
                      <p
                        className="mt-1 font-display text-4xl font-semibold sm:text-5xl"
                        style={{ color: active.textOn }}
                      >
                        {active.name}
                      </p>
                    </div>
                    <p
                      className="font-mono text-xs tracking-widest sm:text-sm"
                      style={{ color: active.textOn, opacity: 0.8 }}
                    >
                      {active.hex}
                    </p>
                  </div>

                  {/* Description + guidance */}
                  <div className="bg-paper p-6 sm:p-8">
                    <p className="leading-relaxed text-stone">{active.guidance}</p>
                    <p className="mt-4 text-sm leading-relaxed text-ink">
                      <span className="font-semibold">How to wear it: </span>
                      {active.wear}
                    </p>

                    {/* Outfit inspiration for this colour */}
                    <div className="mt-6 grid gap-4 border-t border-gold/20 pt-6 sm:grid-cols-2">
                      <div>
                        <h4 className="flex items-center gap-2 font-mono text-[11px] tracking-[0.2em] text-gold uppercase">
                          <Flower2 className="h-4 w-4" aria-hidden="true" />
                          For her
                        </h4>
                        <p className="mt-2 text-sm leading-relaxed text-stone">{detail.her}</p>
                      </div>
                      <div>
                        <h4 className="flex items-center gap-2 font-mono text-[11px] tracking-[0.2em] text-gold uppercase">
                          <Shirt className="h-4 w-4" aria-hidden="true" />
                          For him
                        </h4>
                        <p className="mt-2 text-sm leading-relaxed text-stone">{detail.him}</p>
                      </div>
                    </div>

                    {/* Events this colour suits best */}
                    <div className="mt-6">
                      <h4 className="font-mono text-[11px] tracking-[0.2em] text-gold uppercase">
                        Wears best at
                      </h4>
                      <ul className="mt-3 flex flex-wrap gap-2">
                        {detail.bestFor.map((eventId) => {
                          const ev = events.find((e) => e.id === eventId);
                          if (!ev) return null;
                          return (
                            <li
                              key={ev.id}
                              className="rounded-full border border-gold/40 bg-cream px-3 py-1.5 text-xs font-medium text-ink"
                            >
                              {ev.title} · {ev.dateLabel.replace(" 2026", "")}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* ——— Editorial imagery ——— */}
          <div>
            <figure className="relative aspect-[4/3] overflow-hidden rounded-md">
              <Image
                src={images.dressCode}
                alt="Guests dressed in the wedding palette — champagne, sage and soft gold"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                loading="lazy"
                className="object-cover"
              />
              <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent px-5 pt-10 pb-4 font-display text-lg text-white italic">
                Champagne, sage &amp; soft gold — the evening, in colour.
              </figcaption>
            </figure>

            {/* The full palette, at a glance */}
            <div
              className="mt-4 flex h-10 overflow-hidden rounded-md border border-black/10"
              role="img"
              aria-label="The full wedding palette: champagne, sage, ivory, mocha and soft gold"
            >
              {dressPalette.map((sw) => (
                <button
                  key={sw.id}
                  type="button"
                  onClick={() => setActiveId(sw.id)}
                  aria-label={`Show ${sw.name}`}
                  className="min-w-0 flex-1 transition-all duration-300 hover:flex-[1.6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
            </div>
            <p className="mt-2 text-center font-mono text-[11px] tracking-[0.2em] text-stone uppercase">
              The palette, at a glance — tap a band to explore it
            </p>
          </div>
        </div>

        {/* ——— Formal vs Traditional ——— */}
        <div className="mt-16 grid gap-6 sm:mt-20 lg:grid-cols-2">
          <article className="rounded-md border border-gold/30 bg-paper p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cream" aria-hidden="true">
                <MoonStar className="h-5 w-5 text-gold" />
              </span>
              <div>
                <h3 className="font-display text-2xl font-semibold text-ink sm:text-3xl">
                  Formal
                </h3>
                <p className="font-mono text-[11px] tracking-[0.2em] text-stone uppercase">
                  Ceremony &amp; Reception
                </p>
              </div>
            </div>
            <p className="mt-5 leading-relaxed text-stone">
              Evening formal, in the palette. Black tie is optional for the
              reception — a dark suit worn beautifully is just as welcome as a
              tuxedo.
            </p>
            <dl className="mt-6 space-y-4">
              <div>
                <dt className="font-semibold text-ink">For her</dt>
                <dd className="mt-1 text-sm leading-relaxed text-stone">
                  Floor-length gowns, elegant midi dresses or tailored
                  jumpsuits in champagne, sage, mocha or soft gold. Heels you
                  can dance in — the floor stays open past midnight.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-ink">For him</dt>
                <dd className="mt-1 text-sm leading-relaxed text-stone">
                  A dark suit or tuxedo, white or ivory shirt, and a tie or
                  pocket square pulled from the palette. Polished leather
                  shoes; a boutonnière is a lovely touch.
                </dd>
              </div>
            </dl>
            <p className="mt-6 rounded-md bg-cream p-4 text-sm leading-relaxed text-stone">
              <span className="font-semibold text-ink">Please note: </span>
              the ceremony is indoors and air-conditioned, but the reception
              spills onto the terrace — bring a wrap or jacket for the evening
              air.
            </p>
          </article>

          <article className="rounded-md border border-gold/30 bg-paper p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cream" aria-hidden="true">
                <Sun className="h-5 w-5 text-gold" />
              </span>
              <div>
                <h3 className="font-display text-2xl font-semibold text-ink sm:text-3xl">
                  Traditional
                </h3>
                <p className="font-mono text-[11px] tracking-[0.2em] text-stone uppercase">
                  Mehndi &amp; Welcome Dinner
                </p>
              </div>
            </div>
            <p className="mt-5 leading-relaxed text-stone">
              Traditional dress is warmly welcomed at every event — and at the
              Mehndi it is the dress code of honour. Colour, embroidery and
              gold thread all belong here.
            </p>
            <dl className="mt-6 space-y-4">
              <div>
                <dt className="font-semibold text-ink">For her</dt>
                <dd className="mt-1 text-sm leading-relaxed text-stone">
                  Lehengas, saris, shararas or embroidered kurtas — bright
                  jewel tones are loved at the Mehndi, palette shades at the
                  ceremony. A dupatta in soft gold ties any look together.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-ink">For him</dt>
                <dd className="mt-1 text-sm leading-relaxed text-stone">
                  Sherwanis, kurtas with waistcoats, or a Nehru jacket over a
                  kurta. Mocha and champagne fabrics with gold buttons look
                  exceptional in the ballroom light.
                </dd>
              </div>
            </dl>
            <p className="mt-6 rounded-md bg-cream p-4 text-sm leading-relaxed text-stone">
              <span className="font-semibold text-ink">Please note: </span>
              the Mehndi is on the garden lawns — choose block heels or
              comfortable juttis, and expect henna, marigolds and dancing.
            </p>
          </article>
        </div>

        {/* ——— Per-event notes ——— */}
        <div className="mt-16 sm:mt-20">
          <div className="text-center">
            <p className="eyebrow">Event by event</p>
            <h3 className="mt-3 font-display text-3xl font-medium text-ink sm:text-4xl">
              What to wear, when
            </h3>
            <p className="mx-auto mt-3 max-w-lg leading-relaxed text-stone">
              Each celebration has its own mood — and its own shade of the
              palette.
            </p>
          </div>

          <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {events.map((ev) => (
              <li
                key={ev.id}
                className="overflow-hidden rounded-md border border-gold/30 bg-paper"
              >
                <div className="relative aspect-[16/10] overflow-hidden">
                  <Image
                    src={ev.image}
                    alt={ev.imageAlt}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    loading="lazy"
                    className="object-cover"
                  />
                </div>
                <div className="p-5">
                  <p className="font-mono text-[11px] tracking-[0.2em] text-gold uppercase">
                    {ev.dateLabel}
                  </p>
                  <h4 className="mt-2 font-display text-xl font-semibold text-ink">
                    {ev.title}
                  </h4>
                  <p className="mt-1 text-sm text-stone">{ev.timeLabel}</p>
                  <p className="mt-3 border-t border-gold/20 pt-3 text-sm leading-relaxed text-ink">
                    <Sparkles className="mr-1.5 inline h-3.5 w-3.5 text-gold" aria-hidden="true" />
                    {ev.dressCode}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-stone">
                    {EVENT_NOTES[ev.id] ?? ev.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* ——— Gentle avoids ——— */}
        <p className="mx-auto mt-14 max-w-2xl text-center text-sm leading-relaxed text-stone sm:mt-16">
          <span className="font-semibold text-ink">A few kind requests: </span>
          please leave head-to-toe white to the bride, save bright red for the
          Mehndi only, and wear shoes you can celebrate in — every event ends
          with dancing.
        </p>
      </div>
    </section>
  );
}

/** Per-swatch outfit inspiration + the events each colour suits best. */
const SWATCH_DETAIL: Record<
  string,
  { her: string; him: string; bestFor: string[] }
> = {
  champagne: {
    her: "A champagne silk gown with gold jewellery, or a champagne lehenga with a soft-gold dupatta — the shade photographs beautifully in evening light.",
    him: "A champagne waistcoat over a dark suit, or a champagne kurta with a mocha Nehru jacket. Nude or tan leather shoes.",
    bestFor: ["ceremony", "reception", "welcome-dinner"],
  },
  sage: {
    her: "A sage crepe dress with pearl or silver accents, or a sage embroidered kurta — calm, elegant, and kind in the Lahore December light.",
    him: "A sage linen shirt with a dark suit, or a sage kurta with cream trousers. Silver cufflinks keep it understated.",
    bestFor: ["welcome-dinner", "mehndi", "ceremony"],
  },
  ivory: {
    her: "Ivory works best as a layer, never alone: an ivory blouse under a champagne shawl, or an ivory kurta with a sage or mocha dupatta.",
    him: "An ivory shirt or waistcoat as the light note in a darker look — never a full white sherwani, which belongs to the groom.",
    bestFor: ["welcome-dinner", "ceremony"],
  },
  mocha: {
    her: "A mocha velvet gown with brass or gold details, or a mocha silk sari with a soft-gold border — the richest shade after dark.",
    him: "A mocha velvet jacket or sherwani with gold buttons, dark brown leather shoes. The most striking look at the reception.",
    bestFor: ["reception", "ceremony", "mehndi"],
  },
  "soft-gold": {
    her: "Soft-gold embroidery on a champagne base, or a gold-thread dupatta over sage — our signature shade, worn as an accent or a statement.",
    him: "A soft-gold pocket square, tie or embroidered waistcoat against a dark suit — or gold buttons on a mocha sherwani.",
    bestFor: ["reception", "ceremony", "mehndi"],
  },
};

/** One-line dress note per event, shown under its dress-code label. */
const EVENT_NOTES: Record<string, string> = {
  "welcome-dinner":
    "Relaxed and easy — smart casual in sage and ivory, under the terrace lights.",
  mehndi:
    "Your brightest traditional dress. Henna, marigolds and lawn dancing — block heels, not stilettos.",
  ceremony:
    "Your most formal look, in champagne and gold. Arrive by 5:30 PM — the doors close at six.",
  reception:
    "Black tie optional, soft gold encouraged. The dance floor stays open past midnight.",
};
