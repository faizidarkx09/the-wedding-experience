# THE WEDDING EXPERIENCE — An Eternal Moment

A cinematic luxury wedding website for **Maher & Elara**, wedding **Friday,
18 December 2026, 6:00 PM** at The Pearl Continental — Grand Ballroom,
Lahore, Pakistan.

Next.js 16 (App Router, Turbopack) + React 19 + TypeScript (strict) +
Tailwind CSS 4. Guest flow: a 3D-envelope invitation opening (the card stays
**tucked inside the envelope at rest** and slides out only on tap) → hero
with live countdown → love-story timeline → celebration events (with
Add-to-Calendar `.ics` downloads) → venue → 12-photo gallery with fullscreen
lightbox → dress code → RSVP form → footer.

## Run it

```bash
npm install     # once; node_modules is already installed in this checkout
npm run dev     # dev server, http://localhost:3000
npm run build   # production build (runs tsc; type errors fail the build)
npm run start   # serve the production build (after `npm run build`)
```

> **VM note (2026-11-27 QA):** on this dev VM `npm run dev` returns HTTP 500
> for the homepage because `next/font/google` cannot reach
> `fonts.gstatic.com` from here (egress is proxy-only and the font loader
> does not use it). The production build and `npm run start` work fine and
> are what QA verified against. On a normal network, or on Vercel, `npm run
> dev` should work as usual — if it does not, this font fetch is the first
> suspect.

## Change the wedding — one file

**`src/config/wedding.ts` is the single source of truth.** Edit it and
nothing else needs editing for:

| Change | Where in `wedding.ts` |
| --- | --- |
| Names, monogram, tagline | `wedding.couple` |
| Date / time / countdown target | `wedding.date` (`iso` carries the `+05:00` Asia/Karachi offset — every consumer, including the `.ics` builder, reads it) |
| Venue name, address, parking, accommodation, map links | `wedding.venue` |
| RSVP reply-by deadline | `wedding.rsvp` (`deadlineLabel` / `deadlineDisplay` / `deadlineIso`) |
| The 4 celebration events (times, venues, dress codes) | `events` |
| The 4 story chapters | `storyChapters` |
| Photos (hero, story, events, 12 gallery frames) | `images` |
| Dress-code swatches, nav labels | `dressPalette`, `navItems` |

### Photos are stand-ins — swap in the real ones

Every photo today is a **stand-in Unsplash image** (see the comment at the
top of `src/config/wedding.ts` and `images` in the same file). Replace the
Unsplash URLs in the `images` object with the couple's real photos. Two
options:

1. **Keep remote URLs** — paste any direct image URL. If the host is not
   `images.unsplash.com`, add it to `remotePatterns` in `next.config.ts`.
2. **Self-host (recommended for the real photos)** — put the files in
   `public/images/` and point the `images` entries at them
   (e.g. `"/images/hero.jpg"`). `next.config.ts` currently sets
   `images.unoptimized: true` because the image optimizer's server-side
   fetch is unreliable on this dev VM; re-enable optimization on the deploy
   target only after proving the optimizer fetch works there.

Keep the `alt` text and `caption` for every gallery frame accurate when you
swap — the lightbox announces them, and the alt text is what shows if a
photo ever fails to load.

## RSVP storage

**Active mode right now: local file.** `GET /api/rsvp` returns
`{"storage":"local-file"}` and submissions are appended to
`data/rsvps.json` (gitignored — guest data is never committed).

This is the mode whenever the Supabase env vars below are **absent** (no
`.env` file exists in this checkout — only `.env.example` with empty
values). No Supabase project is connected and nothing has been verified
against Supabase.

To switch to Supabase, set in `.env.local` (never commit it):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon/public key>
# SUPABASE_SERVICE_ROLE_KEY=<service-role key>  # server-side only, only if RLS requires it
```

and create an `rsvps` table in that project. The API contract is stable
(`POST` 201 / 409 duplicate / 400 invalid, `PUT` 200 / 404 not found,
`GET` returns only `{ storage }` — it never lists guest data).

> **Test records in `data/rsvps.json`:** QA left two clearly-marked test
> records in the file (created 2026-11-27): invitation code `QATEST27`
> ("qa test guest") and `QATEST29` ("QA Test Guest", updated once via PUT).
> Delete them before the site goes live to real guests.

## What QA verified working (2026-11-27, this machine)

- `npx tsc --noEmit --incremental false` — exit 0, no errors.
- `npm run build` — exit 0; `/` prerendered, `/api/rsvp` dynamic.
- Production server (`npm run start`, port 3101): homepage HTTP 200.
- Opening envelope at rest, **390px / 320px / 1280px**: closed flap, gold
  "ME" wax seal, invitation card fully tucked inside (never already
  outside), no horizontal overflow, hero names not cropped. Tap-to-open
  ceremony works end-to-end (real tap in headless Chromium).
- After opening, all six section ids present (`home`, `story`,
  `celebration`, `location`, `gallery`, `rsvp`); full-page scroll sweep at
  390px and 320px: `scrollWidth == innerWidth` at every stop — no
  horizontal overflow anywhere.
- RSVP API, all cases live-tested: valid POST → 201 and stored in
  `data/rsvps.json`; duplicate POST (same code + name, different case) →
  409; bad code / missing name → 400; PUT update → 200 with updated record;
  PUT unknown → 404; GET → only `{ storage }`, no guest data leaked.
- `.ics` (Add to Calendar): compile-checked `src/lib/calendar.ts` output
  for the ceremony — `DTSTART:20261218T130000Z` (18:00 PKT = 13:00 UTC),
  `DTEND:20261218T150000Z`, `UID:ceremony@the-wedding-experience`, CRLF-only
  line endings, RFC 5545 75-octet folding (longest line 73 octets).
- Gallery lightbox, live-tested: tile opens photo 1 of 12, one ArrowRight
  advances exactly one photo (2 of 12), Esc closes, Close button closes.
  Backdrop-click-to-close is deliberately absent (by design).
- Nav scroll offset: sections stop 80px short of their tops
  (`NAV_OFFSET = -80` in `src/components/effects/LenisProvider.tsx`), so
  headings clear the floating pill.

## What is NOT verified / still needs doing (NEXT)

- **Real photos** — all images are Unsplash stand-ins (see above).
- **Supabase** — not connected, not tested. Needs the keys above + the
  `rsvps` table, then a re-run of the RSVP API tests in Supabase mode.
- **Phone check** — everything above was verified in headless Chromium on
  this VM. The site has **not** been checked on a real phone. In
  particular the envelope-at-rest tuck, the tap ceremony, and the RSVP form
  need the user's eye on his own phone before this is called done.
- **Headless image rendering** — Unsplash images could not load inside
  headless Chromium on this VM (no direct egress), so gallery/hero photos
  were verified by URL + alt text, not by eye. They return HTTP 200 via
  curl and will load in a real browser.
- **Dev-server font 500 on this VM** — the dev server returns HTTP 500 for
  a font asset on this VM (production build + `next start` serve the page
  fine; homepage returned HTTP 200 in the re-verify pass). Treat as a
  VM/dev-only quirk unless it reproduces on a real browser.
- **Delete the QA test RSVPs** in `data/rsvps.json` before going live.
  (Done in re-verify 2026-11-27: QATEST27, QATEST29 and QAVERIFY01 all
  removed; file now contains `[]`.)

## Known issues found in QA (fix list — see QA report for file + line)

**Re-verify 2026-11-27 ~16:35 PKT: all 5 items below are FIXED and re-verified
(tsc exit 0, `npm run build` exit 0, prod-server RSVP API re-test
201/409/400/200, test records deleted from `data/rsvps.json`).**

1. ~~`VenueSection` hardcodes its tagline/description as literal JSX instead
   of using `wedding.venue.tagline` / `wedding.venue.description` from
   config; the RSVP deadline is likewise hardcoded in `src/app/page.tsx`
   and twice in `RSVPForm.tsx` instead of using
   `wedding.rsvp.deadlineLabel` / `deadlineDisplay`.~~ **FIXED** —
   `VenueSection.tsx:78,81` uses `{v.tagline}` / `{v.description}`;
   `page.tsx:75` uses `{wedding.rsvp.deadlineLabel}`; `RSVPForm.tsx:450,558`
   uses `{wedding.rsvp.deadlineDisplay}` with no hardcoded
   "4 December 2026" remaining.
2. ~~`src/types/wedding.ts` still exports an older `buildIcs`; the RSVP
   confirmation imports that one while the event cards use the newer
   `src/lib/calendar.ts`. The old one works but has no line folding and no
   dress-code/venue enrichment in the description.~~ **FIXED** —
   `RSVPConfirmation.tsx:5` imports `buildIcs` from `@/lib/calendar`;
   `src/types/wedding.ts` no longer exports `buildIcs`; no other importer
   of it remains in `src/`.
3. ~~`GalleryLightbox.tsx` header comment still claims the grid "ALSO
   listens" for keys — the grid's window handler was removed, so the
   comment is stale (code is correct: exactly one handler).~~ **FIXED** —
   header comment now states keyboard handling lives ONLY in this dialog
   and GalleryGrid has no window-level key handler.
4. ~~`scrollToSection`'s no-Lenis fallback branch uses plain
   `scrollIntoView` with no offset — if Lenis ever fails to initialise,
   nav landings would slide under the floating pill.~~ **FIXED** —
   `LenisProvider.tsx:54-59` fallback computes `top` with `NAV_OFFSET`
   (-80) and calls `window.scrollTo`.
5. ~~Countdown `role="timer"` + `aria-live="polite"` re-announces every
   second (label includes seconds). Known a11y trade-off; consider
   announcing once per minute from a separate visually-hidden element.~~
   **FIXED** — `Countdown.tsx:177` timer has `aria-live="off"` and
   `:189` adds a separate `sr-only` element with `aria-live="polite"`.
