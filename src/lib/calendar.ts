/**
 * Calendar helpers — THE WEDDING EXPERIENCE.
 *
 * Owns everything about turning a {@link WeddingEvent} into a downloadable
 * calendar file:
 *
 * - {@link buildIcs} — pure, DOM-free iCalendar (RFC 5545) string builder.
 *   Safe to call from a client component AND from a Next.js route handler
 *   (e.g. `app/api/calendar/[id]/route.ts` returning it with
 *   `Content-Type: text/calendar`).
 * - {@link downloadIcs} — client-side download via Blob + anchor element.
 * - {@link directionsUrl} — Google Maps directions link for a venue query.
 *
 * TIMEZONE RULE (the one thing that must never drift):
 * every event `start`/`end` in `src/config/wedding.ts` is an ISO 8601 string
 * carrying the Asia/Karachi offset (`+05:00`). `Date` parses that into an
 * absolute instant, and {@link formatIcsUtc} renders the instant with the
 * UTC getters (`getUTCHours()` etc.) plus a `Z` suffix — so 18:00 in Lahore
 * becomes `T130000Z`, and an end time past local midnight (Reception ends
 * `2026-12-19T00:00:00+05:00`) correctly lands on the previous UTC day
 * (`20261218T190000Z`). No local-timezone assumptions anywhere: the output
 * is identical on a server in UTC and in a browser in any timezone.
 *
 * RFC 5545 COMPLIANCE:
 * - CRLF (`\r\n`) line endings throughout; no bare LF.
 * - Lines folded at 75 octets (UTF-8 aware — never splits a multi-byte
 *   character) with a single-space continuation, per §3.1.
 * - TEXT values escaped per §3.3.11: `\` → `\\`, `;` → `\;`, `,` → `\,`,
 *   newline → `\n`.
 * - Stable UID (`<event-id>@the-wedding-experience`) so re-downloading and
 *   re-importing the same event updates it instead of duplicating it.
 */

import type { WeddingEvent } from "@/config/wedding";
import { wedding } from "@/config/wedding";

/** Maximum octets per physical iCalendar line (RFC 5545 §3.1). */
const ICS_MAX_LINE_OCTETS = 75;

/** Domain used for stable, deterministic event UIDs. */
const ICS_UID_DOMAIN = "the-wedding-experience";

/**
 * Escape a value for an iCalendar TEXT property (RFC 5545 §3.3.11):
 * backslash, semicolon, comma and newlines. Backslash goes first so the
 * escapes introduced by later replacements are not double-escaped.
 */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n/g, "\\n")
    .replace(/\r/g, "\\n")
    .replace(/\n/g, "\\n");
}

/**
 * Render an ISO 8601 date-time (with offset, e.g. `+05:00`) as an iCalendar
 * UTC timestamp: `YYYYMMDDTHHMMSSZ`. Throws on an unparseable date so a
 * broken config value fails loudly instead of shipping a bad `.ics`.
 */
export function formatIcsUtc(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`Invalid ISO date for ICS export: ${iso}`);
  }
  const p = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}` +
    `T${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`
  );
}

/**
 * Fold one logical iCalendar line to the 75-octet limit (RFC 5545 §3.1).
 * Continuation lines start with a single space. Folding is counted in
 * UTF-8 octets, not characters, so multi-byte text (e.g. the em dash in
 * venue names) is never split mid-character. Where possible the fold lands
 * just after a space — or, failing that, never inside an escape pair
 * (`\n`, `\,`, …) — so the raw file stays human-readable. Unfolding
 * (removing CRLF + the one following space) restores the logical line
 * exactly either way.
 */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  const byteLen = (ch: string) => encoder.encode(ch).length;
  if (encoder.encode(line).length <= ICS_MAX_LINE_OCTETS) return line;

  const chars = [...line];
  let result = "";
  let i = 0;
  while (i < chars.length) {
    // First physical line gets the full 75 octets; continuations lose one
    // octet to their leading space.
    const budget = result === "" ? ICS_MAX_LINE_OCTETS : ICS_MAX_LINE_OCTETS - 1;
    let octets = 0;
    let j = i;
    let lastSpace = -1;
    while (j < chars.length) {
      const len = byteLen(chars[j]);
      if (octets + len > budget) break;
      octets += len;
      if (chars[j] === " ") lastSpace = j;
      j++;
    }
    if (j === chars.length) {
      result += chars.slice(i).join("");
      break;
    }
    // Fold before chars[j]: prefer just after the last space in this
    // segment (the space stays, the continuation space is consumed on
    // unfold, so the space survives); otherwise never split an escape pair.
    let cut = j;
    if (lastSpace > i) {
      cut = lastSpace + 1;
    } else if (chars[j - 1] === "\\") {
      cut = j - 1;
    }
    result += chars.slice(i, cut).join("") + "\r\n ";
    i = cut;
  }
  return result;
}

/** File name for an event's `.ics` download. Kept stable for all callers. */
export function icsFilename(event: WeddingEvent): string {
  return `${event.id}-maher-elara.ics`;
}

/**
 * Build a complete, valid `.ics` (iCalendar) document for one event.
 *
 * Pure function — no DOM, no network — so a Next.js route handler can call
 * it directly and return the string as `text/calendar`. Every event gets:
 * VEVENT with UID / DTSTAMP / DTSTART / DTEND (UTC, `Z`-suffixed) /
 * SUMMARY / LOCATION / DESCRIPTION, plus STATUS:CONFIRMED.
 *
 * The description carries the event copy plus the dress code and the full
 * venue address, so guests see everything they need inside their calendar
 * app without opening the site.
 */
export function buildIcs(event: WeddingEvent): string {
  const summary = `${event.title} — ${wedding.couple.names}`;
  const location = `${event.venue}, ${wedding.venue.address}`;
  const description = [
    event.description,
    `Dress code: ${event.dressCode}`,
    `Venue: ${event.venue}, ${wedding.venue.address}`,
  ].join("\n");

  const logicalLines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${wedding.projectName}//${wedding.couple.names}//EN`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${event.id}@${ICS_UID_DOMAIN}`,
    `DTSTAMP:${formatIcsUtc(new Date().toISOString())}`,
    `DTSTART:${formatIcsUtc(event.start)}`,
    `DTEND:${formatIcsUtc(event.end)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `LOCATION:${escapeIcsText(location)}`,
    "STATUS:CONFIRMED",
    "TRANSP:OPAQUE",
    "SEQUENCE:0",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return logicalLines.map(foldIcsLine).join("\r\n") + "\r\n";
}

/**
 * Trigger a browser download of a valid `.ics` file for an event.
 * Client-side only (uses Blob + an anchor click). The object URL is revoked
 * on a short delay rather than immediately, so Safari finishes reading the
 * blob before it disappears.
 */
export function downloadIcs(event: WeddingEvent): void {
  const ics = buildIcs(event);
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = icsFilename(event);
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Open Google Maps directions for a venue query. */
export function directionsUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
