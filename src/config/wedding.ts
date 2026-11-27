/**
 * THE WEDDING EXPERIENCE — single source of truth.
 *
 * ═══════════════════════════════════════════════════════════════════
 *  EDIT THIS FILE TO CHANGE THE WEDDING. NOTHING ELSE NEEDS EDITING.
 * ═══════════════════════════════════════════════════════════════════
 *
 *  Every section of the site reads its copy from here:
 *
 *    `wedding.couple`   partner names, monogram, tagline
 *    `wedding.date`     countdown target + ceremony date/time
 *    `wedding.venue`    name, address, parking, accommodation, map links
 *    `wedding.rsvp`     reply-by deadline (also the hotel room-hold date)
 *    `events`           the 4 celebrations (times, venues, dress codes)
 *    `storyChapters`    the 4 chapters of "Our Story"
 *    `images.gallery`   the 12 gallery photos (with alt text + captions)
 *    `dressPalette`     the 5 dress-code swatches
 *    `navItems`         the top navigation labels
 *
 *  PHOTOS — the Unsplash URLs below are stand-in couple photos. Replace
 *  any `src` with the couple's real photo URL, or a path under /public
 *  (e.g. "/photos/hero.jpg"). The hero, story, event, dress-code and
 *  gallery sections all read from `images` — swap a URL here and it
 *  changes everywhere at once. Every URL in this file was curl-checked
 *  and returns HTTP 200 (checked 27 Nov 2026); if you swap one in,
 *  re-check it the same way before publishing.
 *
 *  VENUE — "The Pearl Continental — Grand Ballroom" is the couple's
 *  chosen venue: the Pearl Continental Hotel, Shahrah-e-Quaid-e-Azam,
 *  Lahore, is a real hotel. The operational details below (valet from
 *  4:00 PM, shuttle carts, the room hold until 4 December 2026) are
 *  the couple's details to confirm with the hotel before invitations
 *  go out — they are not placeholders, but do verify them.
 */

export const wedding = {
  projectName: "THE WEDDING EXPERIENCE",
  concept: "An Eternal Moment",
  couple: {
    partnerA: "Maher",
    partnerB: "Elara",
    names: "Maher & Elara",
    monogram: "M & E",
    initials: "ME",
    tagline: "Two Souls. One Beautiful Story.",
  },
  // Countdown target + ceremony date (Asia/Karachi). The countdown,
  // the hero, the footer and the ceremony event all read `iso`.
  date: {
    iso: "2026-12-18T18:00:00+05:00",
    display: "18 DECEMBER 2026",
    day: "Friday",
    time: "6:00 PM",
    timezone: "Asia/Karachi",
  },
  celebration: "THE GRAND CELEBRATION",
  venue: {
    name: "The Pearl Continental — Grand Ballroom",
    address: "Shahrah-e-Quaid-e-Azam, Lahore, Pakistan",
    shortAddress: "Lahore, Pakistan",
    // Editorial heading + paragraph for the venue section (rendered
    // by VenueSection — the words live here, not in the component).
    tagline: "A ballroom made for golden light",
    description:
      "The Grand Ballroom opens onto the hotel gardens, so the ceremony catches the last of the December sun through its tall windows — and the reception glows under chandeliers after dark.",
    parking:
      "Complimentary valet parking is available at the main entrance from 4:00 PM. A dedicated guest car park sits behind the ballroom wing, with shuttle carts running every 10 minutes.",
    accommodation:
      "Rooms at The Pearl Continental are held for wedding guests until 4 December 2026 — mention “Maher & Elara” when booking for the wedding rate. Nearby alternatives: Avari Lahore and Nishat Hotel, both under 10 minutes away.",
    // Google Maps search link (no API key needed).
    directionsUrl:
      "https://www.google.com/maps/search/?api=1&query=Pearl+Continental+Hotel+Lahore",
    // OpenStreetMap embed — no API key needed. Lahore, Pearl Continental.
    mapEmbedUrl:
      "https://www.openstreetmap.org/export/embed.html?bbox=74.3150%2C31.5450%2C74.3450%2C31.5650&layer=mapnik&marker=31.5549%2C74.3300",
    mapLink: "https://www.openstreetmap.org/?mlat=31.5549&mlon=74.3300#map=16/31.5549/74.3300",
  },
  // RSVP deadline. Keep this in step with `venue.accommodation` above:
  // the hotel room hold ends on the same day.
  rsvp: {
    deadlineIso: "2026-12-04T23:59:00+05:00",
    deadlineDisplay: "4 December 2026",
    deadlineLabel: "Kindly respond by 4 December 2026",
  },
} as const;

export type GalleryImage = {
  src: string;
  alt: string;
  /** Editorial span hint: "tall" | "wide" | "square" */
  span: "tall" | "wide" | "square";
  caption: string;
};

/** Unsplash stand-in photos — replace with the couple's real photos. */
const u = (id: string, w = 1200) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;

export const images = {
  hero: u("photo-1519741497674-611481863552", 2000),
  heroAlt: "Maher and Elara — the couple, in golden evening light",
  venue: u("photo-1519167758481-83f550bb49b3", 1600),
  story: {
    met: u("photo-1511285560929-80b456fea0bc", 1200),
    adventure: u("photo-1465495976277-4387d4b0b4c6", 1200),
    proposal: u("photo-1522673607200-164d1b6ce486", 1200),
    forever: u("photo-1583939003579-730e3918a45a", 1200),
  },
  events: {
    welcomeDinner: u("photo-1414235077428-338989a2e8c0", 1200),
    mehndi: u("photo-1606216794074-735e91aa2c92", 1200),
    ceremony: u("photo-1520854221256-17451cc331bf", 1200),
    reception: u("photo-1519225421980-715cb0215aed", 1200),
  },
  dressCode: u("photo-1591604466107-ec97de577aff", 1200),
  gallery: [
    { src: u("photo-1519741497674-611481863552"), alt: "The couple at golden hour", span: "tall", caption: "Golden hour" },
    { src: u("photo-1511285560929-80b456fea0bc"), alt: "Wedding ceremony moment", span: "wide", caption: "The vows" },
    { src: u("photo-1465495976277-4387d4b0b4c6"), alt: "Rings and hands", span: "square", caption: "The rings" },
    { src: u("photo-1522673607200-164d1b6ce486"), alt: "The couple walking together", span: "tall", caption: "Just married" },
    { src: u("photo-1583939003579-730e3918a45a"), alt: "Bride and groom portrait", span: "square", caption: "Portraits" },
    { src: u("photo-1606216794074-735e91aa2c92"), alt: "Mehndi celebration", span: "wide", caption: "Mehndi night" },
    { src: u("photo-1520854221256-17451cc331bf"), alt: "Bridal details", span: "square", caption: "The details" },
    { src: u("photo-1591604466107-ec97de577aff"), alt: "Wedding celebration", span: "tall", caption: "The celebration" },
    { src: u("photo-1532712938310-34cb3982ef74"), alt: "Wedding table setting", span: "wide", caption: "The table" },
    { src: u("photo-1523438885200-e635ba2c371e"), alt: "First dance", span: "square", caption: "First dance" },
    { src: u("photo-1469371670807-013ccf25f16a"), alt: "Reception lights", span: "tall", caption: "Reception lights" },
    { src: u("photo-1519225421980-715cb0215aed"), alt: "Wedding reception hall", span: "wide", caption: "The hall" },
  ] as GalleryImage[],
} as const;

export type StoryChapter = {
  id: string;
  number: string;
  title: string;
  date: string;
  text: string;
  image: string;
  imageAlt: string;
};

export const storyChapters: StoryChapter[] = [
  {
    id: "how-we-met",
    number: "01",
    title: "HOW WE MET",
    date: "Spring 2021",
    text: "A crowded Lahore bookshop, one last copy of the same novel, and a disagreement about its ending that lasted three hours. Neither of us bought the book. We both left with something better — a first conversation that never really ended.",
    image: images.story.met,
    imageAlt: "Maher and Elara on the day they met",
  },
  {
    id: "first-adventure",
    number: "02",
    title: "FIRST ADVENTURE",
    date: "Autumn 2022",
    text: "Two backpacks, one unreliable map, and the northern valleys. We got gloriously lost above Hunza, found a tea house that served the best chai either of us had ever tasted, and decided then that every road is better walked together.",
    image: images.story.adventure,
    imageAlt: "The couple travelling in the mountains",
  },
  {
    id: "the-proposal",
    number: "03",
    title: "THE PROPOSAL",
    date: "Winter 2025",
    text: "Under the same string lights where we had our first dinner, Maher went quiet mid-sentence, reached into his coat, and asked the only question that mattered. Elara answered before he had finished asking.",
    image: images.story.proposal,
    imageAlt: "The proposal, under warm lights",
  },
  {
    id: "forever-begins",
    number: "04",
    title: "FOREVER BEGINS",
    date: "18 December 2026",
    text: "And now, surrounded by the people who shaped us, we begin the rest of our story. This is not the end of a love story — it is the first page of the one we will write together, for the rest of our lives.",
    image: images.story.forever,
    imageAlt: "Maher and Elara, ready for forever",
  },
];

export type WeddingEvent = {
  id: string;
  title: string;
  dateLabel: string;
  start: string; // ISO with +05:00 offset
  end: string;
  timeLabel: string;
  venue: string;
  dressCode: string;
  description: string;
  image: string;
  imageAlt: string;
};

export const events: WeddingEvent[] = [
  {
    id: "welcome-dinner",
    title: "Welcome Dinner",
    dateLabel: "Wednesday, 16 December 2026",
    start: "2026-12-16T19:00:00+05:00",
    end: "2026-12-16T22:00:00+05:00",
    timeLabel: "7:00 PM – 10:00 PM",
    venue: "The Pearl Continental — Terrace Restaurant",
    dressCode: "Smart casual · Sage & Ivory",
    description:
      "An easy evening to shake off the journey. Dinner under the terrace lights, old stories, new friends, and the first toast of the week.",
    image: images.events.welcomeDinner,
    imageAlt: "Welcome dinner table setting",
  },
  {
    id: "mehndi",
    title: "Mehndi",
    dateLabel: "Thursday, 17 December 2026",
    start: "2026-12-17T17:00:00+05:00",
    end: "2026-12-17T22:00:00+05:00",
    timeLabel: "5:00 PM – 10:00 PM",
    venue: "The Pearl Continental — Garden Lawns",
    dressCode: "Traditional · Bright colours welcome",
    description:
      "Henna, marigolds, dhol and dancing. Come in your brightest — the lawns will be full of colour, music and far too much mithai.",
    image: images.events.mehndi,
    imageAlt: "Mehndi celebration with henna",
  },
  {
    id: "ceremony",
    title: "Wedding Ceremony",
    dateLabel: "Friday, 18 December 2026",
    start: "2026-12-18T18:00:00+05:00",
    end: "2026-12-18T20:00:00+05:00",
    timeLabel: "6:00 PM – 8:00 PM",
    venue: "The Pearl Continental — Grand Ballroom",
    dressCode: "Formal · Champagne & Gold",
    description:
      "The moment itself. Two souls, one promise, spoken in front of everyone they love. Please arrive by 5:30 PM — the doors close at six.",
    image: images.events.ceremony,
    imageAlt: "The wedding ceremony",
  },
  {
    id: "reception",
    title: "Reception",
    dateLabel: "Friday, 18 December 2026",
    start: "2026-12-18T20:30:00+05:00",
    end: "2026-12-19T00:00:00+05:00",
    timeLabel: "8:30 PM – Midnight",
    venue: "The Pearl Continental — Grand Ballroom",
    dressCode: "Black tie optional · Soft Gold",
    description:
      "Dinner, speeches, the first dance, and a dance floor that does not close early. Stay late — the best stories happen after midnight.",
    image: images.events.reception,
    imageAlt: "Reception hall dressed for the evening",
  },
];

export type DressSwatch = {
  id: string;
  name: string;
  hex: string;
  textOn: string;
  guidance: string;
  wear: string;
};

export const dressPalette: DressSwatch[] = [
  {
    id: "champagne",
    name: "Champagne",
    hex: "#D9C29A",
    textOn: "#24221F",
    guidance:
      "The colour of the evening. Warm, luminous, endlessly flattering — the shade the ceremony itself is dressed in.",
    wear: "Champagne silk, satin or chiffon; gold jewellery; nude or metallic heels.",
  },
  {
    id: "sage",
    name: "Sage",
    hex: "#A5AA95",
    textOn: "#24221F",
    guidance:
      "Soft green-grey, calm against the gold. Perfect for the welcome dinner and for guests who prefer understated elegance.",
    wear: "Sage linen or crepe; silver or pearl accents; block heels for the lawns.",
  },
  {
    id: "ivory",
    name: "Ivory",
    hex: "#FFFEFC",
    textOn: "#24221F",
    guidance:
      "Pure and classic — but please leave head-to-toe white to the bride. Ivory works best paired with a champagne or sage layer.",
    wear: "Ivory with a champagne shawl or sage waistcoat; avoid a full white gown or sherwani.",
  },
  {
    id: "mocha",
    name: "Mocha",
    hex: "#6B4F3A",
    textOn: "#FFFEFC",
    guidance:
      "Deep, warm brown — the grounding note of the palette. Rich on skin tones of every shade, and beautiful after dark.",
    wear: "Mocha velvet or wool; gold or brass details; dark brown leather shoes.",
  },
  {
    id: "soft-gold",
    name: "Soft Gold",
    hex: "#B69A70",
    textOn: "#24221F",
    guidance:
      "Our signature. A muted, antique gold — never brassy, never loud. The colour of the wax seal on your invitation.",
    wear: "Soft-gold embroidery or a gold-thread dupatta; champagne base with gold jewellery.",
  },
];

export const navItems = [
  { id: "home", label: "HOME" },
  { id: "story", label: "OUR STORY" },
  { id: "celebration", label: "CELEBRATION" },
  { id: "gallery", label: "GALLERY" },
  { id: "location", label: "LOCATION" },
  { id: "rsvp", label: "RSVP" },
] as const;
