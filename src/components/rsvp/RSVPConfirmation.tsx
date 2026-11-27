"use client";

import { useEffect, useRef } from "react";
import { CalendarPlus, Check, Pencil } from "lucide-react";
import { buildIcs } from "@/lib/calendar";
import type { RsvpRecord } from "@/types/wedding";
import { events, wedding } from "@/config/wedding";

/**
 * Confirmation screen — rendered ONLY after the server confirms the write.
 * Summarises exactly what was submitted, offers an edit that pre-fills the
 * form, and (for attending guests) a real .ics download for the ceremony.
 */

export default function RSVPConfirmation({
  rsvp,
  storage,
  onEdit,
  updated = false,
}: {
  rsvp: RsvpRecord;
  storage: string;
  onEdit: () => void;
  /** True when this confirmation follows a PUT (update), not a fresh POST. */
  updated?: boolean;
}) {
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const firstName = rsvp.fullName.trim().split(/\s+/)[0] ?? "friend";
  const attending = rsvp.attendance === "attending";
  const ceremony = events.find((e) => e.id === "ceremony");

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const savedDate = new Date(updated ? rsvp.updatedAt : rsvp.createdAt).toLocaleDateString(
    "en-GB",
    { day: "numeric", month: "long", year: "numeric" },
  );

  const downloadIcs = () => {
    if (!ceremony) return;
    const blob = new Blob([buildIcs(ceremony)], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "maher-and-elara-wedding.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-md border border-gold/40 bg-paper p-8 text-center shadow-[0_14px_40px_rgba(36,34,31,0.09)] sm:p-10">
      <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-sage/25 text-ink">
        <Check className="h-8 w-8" aria-hidden="true" />
      </span>
      <h3
        ref={headingRef}
        tabIndex={-1}
        className="mt-6 font-display text-3xl font-semibold text-ink outline-none sm:text-4xl"
      >
        {updated ? `All updated, ${firstName}.` : `Thank you, ${firstName}.`}
      </h3>
      <p className="mx-auto mt-3 max-w-md leading-relaxed text-stone">
        {attending
          ? `Your seat is saved for ${wedding.date.display}. We cannot wait to celebrate with you${rsvp.guestCount > 1 ? ` — all ${rsvp.guestCount} of you` : ""}.`
          : "We will miss you on the day — thank you for letting us know, and for your love from afar."}
      </p>

      <dl className="mx-auto mt-8 max-w-md space-y-2.5 rounded-md bg-cream/70 p-5 text-left text-sm">
        <div className="flex justify-between gap-4">
          <dt className="shrink-0 font-semibold text-ink">Invitation code</dt>
          <dd className="min-w-0 break-words text-right font-mono text-stone">
            {rsvp.invitationCode}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="shrink-0 font-semibold text-ink">Attending</dt>
          <dd className="text-right text-stone">
            {attending ? "Yes — joyfully" : "Sadly not"}
          </dd>
        </div>
        {attending && (
          <div className="flex justify-between gap-4">
            <dt className="shrink-0 font-semibold text-ink">Guests</dt>
            <dd className="text-right text-stone">{rsvp.guestCount}</dd>
          </div>
        )}
        {attending && rsvp.dietary.length > 0 && (
          <div className="flex justify-between gap-4">
            <dt className="shrink-0 font-semibold text-ink">Dietary</dt>
            <dd className="min-w-0 break-words text-right text-stone">
              {rsvp.dietary.join(", ")}
            </dd>
          </div>
        )}
        {rsvp.specialRequests && (
          <div className="flex justify-between gap-4">
            <dt className="shrink-0 font-semibold text-ink">Special requests</dt>
            <dd className="min-w-0 break-words text-right whitespace-pre-line text-stone">
              {rsvp.specialRequests}
            </dd>
          </div>
        )}
        {rsvp.songRequest && (
          <div className="flex justify-between gap-4">
            <dt className="shrink-0 font-semibold text-ink">Song request</dt>
            <dd className="min-w-0 break-words text-right italic text-stone">
              “{rsvp.songRequest}”
            </dd>
          </div>
        )}
        <div className="flex justify-between gap-4">
          <dt className="shrink-0 font-semibold text-ink">{updated ? "Updated on" : "Saved on"}</dt>
          <dd className="text-right text-stone">{savedDate}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="shrink-0 font-semibold text-ink">Saved to</dt>
          <dd className="text-right text-stone">
            {storage === "supabase" ? "Supabase (cloud)" : "This deployment (local file)"}
          </dd>
        </div>
      </dl>

      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        {attending && ceremony && (
          <button
            type="button"
            onClick={downloadIcs}
            className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-xs font-semibold tracking-wide text-paper transition motion-reduce:transition-none hover:bg-gold"
          >
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            Add ceremony to calendar (.ics)
          </button>
        )}
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-2 rounded-full border border-gold/60 px-5 py-3 text-xs font-semibold tracking-wide text-ink transition motion-reduce:transition-none hover:bg-cream"
        >
          <Pencil className="h-4 w-4" aria-hidden="true" />
          Edit my RSVP
        </button>
      </div>
      <p className="mt-4 text-xs leading-relaxed text-stone">
        To update later, submit again with the same name and invitation code —
        your previous reply will be replaced, not duplicated.
      </p>
    </div>
  );
}
