import type { images, wedding } from "@/config/wedding";

/**
 * Re-exported config types — one import point for lanes that need
 * both the config shapes and the RSVP types:
 *   import type { WeddingEvent, RsvpInput } from "@/types/wedding";
 * The canonical definitions still live in `@/config/wedding`.
 */
export type {
  DressSwatch,
  GalleryImage,
  StoryChapter,
  WeddingEvent,
} from "@/config/wedding";

/** The whole `wedding` config object, as a type. */
export type WeddingConfig = typeof wedding;
/** The whole `images` object, as a type. */
export type WeddingImages = typeof images;

export type Attendance = "attending" | "not-attending";

export interface RsvpInput {
  fullName: string;
  invitationCode: string;
  attendance: Attendance;
  guestCount: number;
  dietary: string[];
  specialRequests: string;
  songRequest: string;
}

export interface RsvpRecord extends RsvpInput {
  id: string;
  createdAt: string;
  updatedAt: string;
}

/** Shape of an error response from the RSVP API route. */
export interface RsvpError {
  error: string;
  details?: Record<string, string>;
}

export const DIETARY_OPTIONS = [
  "Vegetarian",
  "Vegan",
  "Halal",
  "Gluten-free",
  "Dairy-free",
  "No preference",
] as const;

export type DietaryOption = (typeof DIETARY_OPTIONS)[number];

/** Shared validation — used by the client form AND the API route. */
export function validateRsvp(
  input: Partial<RsvpInput>,
): { ok: true; value: RsvpInput } | { ok: false; details: Record<string, string> } {
  const details: Record<string, string> = {};

  const fullName = typeof input.fullName === "string" ? input.fullName.trim() : "";
  if (fullName.length < 2) details.fullName = "Please enter your full name.";
  if (fullName.length > 120) details.fullName = "Name is too long (max 120 characters).";

  const invitationCode =
    typeof input.invitationCode === "string" ? input.invitationCode.trim().toUpperCase() : "";
  if (!/^[A-Z0-9-]{4,24}$/.test(invitationCode)) {
    details.invitationCode =
      "Enter the invitation code from your card (letters and numbers, 4–24 characters).";
  }

  if (input.attendance !== "attending" && input.attendance !== "not-attending") {
    details.attendance = "Please tell us whether you can attend.";
  }

  const guestCount = Number(input.guestCount);
  if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 8) {
    details.guestCount = "Guest count must be between 1 and 8.";
  }

  const dietary = Array.isArray(input.dietary)
    ? input.dietary.filter((d): d is string => typeof d === "string")
    : [];
  if (dietary.some((d) => !(DIETARY_OPTIONS as readonly string[]).includes(d))) {
    details.dietary = "Unknown dietary option.";
  }

  const specialRequests =
    typeof input.specialRequests === "string" ? input.specialRequests.trim() : "";
  if (specialRequests.length > 500) {
    details.specialRequests = "Special requests are limited to 500 characters.";
  }

  const songRequest = typeof input.songRequest === "string" ? input.songRequest.trim() : "";
  if (songRequest.length > 200) {
    details.songRequest = "Song request is limited to 200 characters.";
  }

  if (Object.keys(details).length > 0) return { ok: false, details };

  return {
    ok: true,
    value: {
      fullName,
      invitationCode,
      attendance: input.attendance as Attendance,
      guestCount,
      dietary,
      specialRequests,
      songRequest,
    },
  };
}

