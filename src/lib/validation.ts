import type { Attendance, RsvpInput } from "@/types/wedding";
import { DIETARY_OPTIONS } from "@/types/wedding";

export { DIETARY_OPTIONS };

/**
 * Server-side RSVP validation (src/lib/validation.ts).
 *
 * This is the authoritative validator for the /api/rsvp route. It is
 * intentionally separate from the shared client validator in
 * src/types/wedding.ts (used by RSVPForm for instant feedback): the client
 * can be bypassed, so the server must re-check every field, reject wrong
 * types, and sanitise free text before anything is stored.
 *
 * Rules (all enforced here, never trusted from the client):
 * - fullName:          2–120 chars after sanitising, must contain a letter
 * - invitationCode:    4–24 chars, letters/digits/hyphen only, uppercased
 * - attendance:        exactly "attending" | "not-attending"
 * - guestCount:        integer 1–8 (number, or a digits-only string)
 * - dietary:           array of known options only, duplicates removed
 * - specialRequests:   free text, max 500 chars
 * - songRequest:       free text, max 200 chars
 * Unknown extra fields are ignored. Nothing is ever echoed back unsanitised.
 */

export type RsvpValidationResult =
  | { ok: true; value: RsvpInput }
  | { ok: false; details: Record<string, string> };

const MAX_NAME = 120;
const MAX_SPECIAL_REQUESTS = 500;
const MAX_SONG_REQUEST = 200;
const MIN_GUEST_COUNT = 1;
const MAX_GUEST_COUNT = 8;
const INVITATION_CODE_PATTERN = /^[A-Z0-9-]{4,24}$/;
/** At least one Unicode letter — a name cannot be only digits/punctuation. */
const HAS_LETTER = /\p{L}/u;

/**
 * Sanitise free text: strip control characters (except tab/newline where
 * allowed), zero-width characters, and collapse runs of whitespace.
 * This neutralises pasted control bytes and keeps stored text clean
 * without altering the visible wording.
 */
function sanitizeText(value: string, allowNewlines: boolean): string {
  let out = value
    // Remove C0/C1 control chars other than tab / LF / CR.
    .replace(/[^\P{Cc}\t\n\r]/gu, "")
    // Remove zero-width / invisible formatting characters.
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, "");
  if (!allowNewlines) {
    out = out.replace(/[\t\n\r]+/g, " ");
  }
  return out.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Parse guestCount strictly: booleans, floats and "2abc" are rejected. */
function parseGuestCount(raw: unknown): number | null {
  if (typeof raw === "number") {
    return Number.isInteger(raw) ? raw : null;
  }
  if (typeof raw === "string" && /^\d+$/.test(raw.trim())) {
    const n = Number(raw.trim());
    return Number.isSafeInteger(n) ? n : null;
  }
  return null;
}

export function validateRsvp(input: unknown): RsvpValidationResult {
  const details: Record<string, string> = {};

  if (!isRecord(input)) {
    return { ok: false, details: { body: "Request body must be a JSON object." } };
  }

  // --- fullName -----------------------------------------------------------
  const rawName = typeof input.fullName === "string" ? input.fullName : "";
  const fullName = sanitizeText(rawName, false);
  if (fullName.length < 2) {
    details.fullName = "Please enter your full name.";
  } else if (fullName.length > MAX_NAME) {
    details.fullName = `Name is too long (max ${MAX_NAME} characters).`;
  } else if (!HAS_LETTER.test(fullName)) {
    details.fullName = "Please enter a valid name.";
  }

  // --- invitationCode -----------------------------------------------------
  const rawCode = typeof input.invitationCode === "string" ? input.invitationCode : "";
  const invitationCode = sanitizeText(rawCode, false).toUpperCase();
  if (!INVITATION_CODE_PATTERN.test(invitationCode)) {
    details.invitationCode =
      "Enter the invitation code from your card (letters and numbers, 4–24 characters).";
  }

  // --- attendance ---------------------------------------------------------
  const attendance = input.attendance;
  if (attendance !== "attending" && attendance !== "not-attending") {
    details.attendance = "Please tell us whether you can attend.";
  }

  // --- guestCount ---------------------------------------------------------
  const guestCount = parseGuestCount(input.guestCount);
  if (guestCount === null || guestCount < MIN_GUEST_COUNT || guestCount > MAX_GUEST_COUNT) {
    details.guestCount = `Guest count must be between ${MIN_GUEST_COUNT} and ${MAX_GUEST_COUNT}.`;
  }

  // --- dietary ------------------------------------------------------------
  let dietary: string[] = [];
  if (input.dietary === undefined) {
    dietary = [];
  } else if (Array.isArray(input.dietary)) {
    const seen = new Set<string>();
    for (const item of input.dietary) {
      if (typeof item !== "string") {
        details.dietary = "Dietary preferences must be text.";
        break;
      }
      const option = item.trim();
      if (!(DIETARY_OPTIONS as readonly string[]).includes(option)) {
        details.dietary = "Unknown dietary option.";
        break;
      }
      if (!seen.has(option)) {
        seen.add(option);
        dietary.push(option);
      }
    }
  } else {
    details.dietary = "Dietary preferences must be a list.";
  }

  // --- specialRequests ----------------------------------------------------
  const specialRequests =
    typeof input.specialRequests === "string"
      ? sanitizeText(input.specialRequests, true)
      : "";
  if (specialRequests.length > MAX_SPECIAL_REQUESTS) {
    details.specialRequests = `Special requests are limited to ${MAX_SPECIAL_REQUESTS} characters.`;
  }

  // --- songRequest --------------------------------------------------------
  const songRequest =
    typeof input.songRequest === "string" ? sanitizeText(input.songRequest, true) : "";
  if (songRequest.length > MAX_SONG_REQUEST) {
    details.songRequest = `Song request is limited to ${MAX_SONG_REQUEST} characters.`;
  }

  if (Object.keys(details).length > 0) return { ok: false, details };

  return {
    ok: true,
    value: {
      fullName,
      invitationCode,
      attendance: attendance as Attendance,
      guestCount: guestCount as number,
      dietary,
      specialRequests,
      songRequest,
    },
  };
}
