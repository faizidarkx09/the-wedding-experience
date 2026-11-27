"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Loader2, RefreshCw, Send } from "lucide-react";
import { wedding } from "@/config/wedding";
import { DIETARY_OPTIONS, validateRsvp, type RsvpInput, type RsvpRecord } from "@/types/wedding";
import RSVPConfirmation from "./RSVPConfirmation";

/**
 * Smart RSVP: client + server validation, duplicate protection
 * (409 → offers an update via PUT), confirmation only after the server
 * confirms the write. Storage mode is fetched from the API and shown
 * honestly in the footnote — never claimed as Supabase when it is not.
 *
 * Accessibility: every field error has a stable id wired via
 * aria-describedby, failed submits move focus to the first invalid field,
 * and declining hides the (now meaningless) guest-count / dietary
 * sections while still submitting a valid record (1 guest, no dietary).
 */

const emptyForm: RsvpInput = {
  fullName: "",
  invitationCode: "",
  attendance: "attending",
  guestCount: 2,
  dietary: [],
  specialRequests: "",
  songRequest: "",
};

const FIELD_ORDER = [
  "fullName",
  "invitationCode",
  "attendance",
  "guestCount",
  "dietary",
  "specialRequests",
  "songRequest",
] as const;

type FieldKey = (typeof FIELD_ORDER)[number];

const MAX_REQUESTS = 500;
const MAX_SONG = 200;

export default function RSVPForm() {
  const [form, setForm] = useState<RsvpInput>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "saving" | "error">("idle");
  const [message, setMessage] = useState("");
  const [duplicate, setDuplicate] = useState(false);
  const [saved, setSaved] = useState<{
    rsvp: RsvpRecord;
    storage: string;
    updated: boolean;
  } | null>(null);
  const [storage, setStorage] = useState<string | null>(null);

  /** Focus targets for each field, used to move focus to the first error. */
  const fieldRefs = useRef<Partial<Record<FieldKey, HTMLElement | null>>>({});
  const alertRef = useRef<HTMLDivElement | null>(null);
  const nameRef = useRef<HTMLInputElement | null>(null);
  /** Guest count to restore if the guest switches back to attending. */
  const prevGuests = useRef(2);
  /** Focus the name field after returning from the confirmation screen. */
  const returnFocus = useRef(false);

  const saving = status === "saving";

  useEffect(() => {
    fetch("/api/rsvp")
      .then((r) => r.json())
      .then((d) => setStorage(typeof d.storage === "string" ? d.storage : null))
      .catch(() => setStorage(null));
  }, []);

  useEffect(() => {
    if (!saved && returnFocus.current) {
      returnFocus.current = false;
      nameRef.current?.focus();
    }
  }, [saved]);

  const focusFirstError = (details: Record<string, string>) => {
    for (const key of FIELD_ORDER) {
      if (details[key]) {
        fieldRefs.current[key]?.focus();
        return;
      }
    }
  };

  const set = <K extends keyof RsvpInput>(key: K, value: RsvpInput[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => {
      if (!(key in e)) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
    setDuplicate(false);
    setMessage("");
  };

  /** Validate one field against the shared rules (used on blur). */
  const validateField = (key: FieldKey) => {
    const parsed = validateRsvp(form);
    const msg = parsed.ok ? undefined : parsed.details[key];
    setErrors((e) => {
      const next = { ...e };
      if (msg) next[key] = msg;
      else delete next[key];
      return next;
    });
  };

  const chooseAttendance = (value: "attending" | "not-attending") => {
    if (value === "not-attending") {
      prevGuests.current = form.guestCount;
      setForm((f) => ({ ...f, attendance: value, guestCount: 1, dietary: [] }));
    } else {
      setForm((f) => ({ ...f, attendance: value, guestCount: prevGuests.current }));
    }
    setErrors((e) => {
      const next = { ...e };
      delete next.attendance;
      delete next.guestCount;
      delete next.dietary;
      return next;
    });
    setDuplicate(false);
    setMessage("");
  };

  const toggleDietary = (option: string) => {
    set(
      "dietary",
      form.dietary.includes(option)
        ? form.dietary.filter((d) => d !== option)
        : [...form.dietary, option],
    );
  };

  const submit = async (method: "POST" | "PUT") => {
    const parsed = validateRsvp(form);
    if (!parsed.ok) {
      setErrors(parsed.details);
      setStatus("error");
      setMessage("Please fix the highlighted fields below.");
      focusFirstError(parsed.details);
      return;
    }
    setStatus("saving");
    setMessage("");
    setDuplicate(false);
    try {
      const res = await fetch("/api/rsvp", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.value),
      });
      const data: unknown = await res.json().catch(() => null);
      const body =
        data && typeof data === "object" ? (data as Record<string, unknown>) : null;
      const apiError =
        body && typeof body.error === "string" ? body.error : null;

      if (res.status === 409) {
        setStatus("error");
        setDuplicate(true);
        setMessage(
          apiError ??
            "An RSVP already exists for this invitation code and name.",
        );
        alertRef.current?.focus();
        return;
      }
      if (res.status === 400) {
        const details =
          body && body.details && typeof body.details === "object"
            ? (body.details as Record<string, string>)
            : null;
        setStatus("error");
        if (details && Object.keys(details).length > 0) {
          setErrors(details);
          setMessage("The server found a problem with these fields — please fix them below.");
          focusFirstError(details);
        } else {
          setMessage(apiError ?? "Something went wrong saving your RSVP. Please try again.");
          alertRef.current?.focus();
        }
        return;
      }
      if (res.status === 404) {
        // PUT with no matching RSVP: fall back to creating a new one.
        setStatus("error");
        setDuplicate(false);
        setMessage(
          apiError ??
            "No RSVP was found for this invitation code and name to update. Use “Send RSVP” to create one.",
        );
        alertRef.current?.focus();
        return;
      }
      if (!res.ok || !body || typeof body.rsvp !== "object" || body.rsvp === null) {
        setStatus("error");
        setMessage(
          apiError ?? "Something went wrong saving your RSVP. Please try again.",
        );
        alertRef.current?.focus();
        return;
      }
      // Success is only shown after the server confirmed the write
      // AND returned the saved record.
      setSaved({
        rsvp: body.rsvp as RsvpRecord,
        storage: typeof body.storage === "string" ? body.storage : "local-file",
        updated: method === "PUT",
      });
      setStatus("idle");
    } catch {
      setStatus("error");
      setMessage("Could not reach the server. Please check your connection and try again.");
      alertRef.current?.focus();
    }
  };

  if (saved) {
    return (
      <RSVPConfirmation
        rsvp={saved.rsvp}
        storage={saved.storage}
        updated={saved.updated}
        onEdit={() => {
          setForm({
            fullName: saved.rsvp.fullName,
            invitationCode: saved.rsvp.invitationCode,
            attendance: saved.rsvp.attendance,
            guestCount: saved.rsvp.guestCount,
            dietary: saved.rsvp.dietary,
            specialRequests: saved.rsvp.specialRequests,
            songRequest: saved.rsvp.songRequest,
          });
          setErrors({});
          setMessage("");
          setDuplicate(false);
          returnFocus.current = true;
          setSaved(null);
        }}
      />
    );
  }

  const attending = form.attendance === "attending";

  const describedBy = (key: FieldKey, hintId?: string) => {
    const ids = [hintId, errors[key] ? `rsvp-err-${key}` : undefined].filter(
      (v): v is string => Boolean(v),
    );
    return ids.length > 0 ? ids.join(" ") : undefined;
  };

  const fieldErr = (key: FieldKey) =>
    errors[key] ? (
      <p id={`rsvp-err-${key}`} className="mt-1.5 text-sm text-red-700">
        {errors[key]}
      </p>
    ) : null;

  const inputClass =
    "w-full rounded-md border bg-paper px-3.5 py-3 text-ink placeholder:text-stone/60 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/40 disabled:opacity-60";
  const inputBorder = (key: FieldKey) =>
    errors[key] ? "border-red-700" : "border-stone/30";

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit("POST");
      }}
      className="rounded-md border border-gold/30 bg-paper p-6 shadow-[0_14px_40px_rgba(36,34,31,0.09)] sm:p-9"
      aria-label="RSVP form"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor="rsvp-name" className="mb-1.5 block text-sm font-semibold text-ink">
            Full name *
          </label>
          <input
            ref={(el) => {
              fieldRefs.current.fullName = el;
              nameRef.current = el;
            }}
            id="rsvp-name"
            type="text"
            autoComplete="name"
            maxLength={120}
            disabled={saving}
            value={form.fullName}
            onChange={(e) => set("fullName", e.target.value)}
            onBlur={() => validateField("fullName")}
            aria-invalid={Boolean(errors.fullName)}
            aria-describedby={describedBy("fullName")}
            placeholder="e.g. Ayesha Khan"
            className={`${inputClass} ${inputBorder("fullName")}`}
          />
          {fieldErr("fullName")}
        </div>

        <div className="min-w-0">
          <label htmlFor="rsvp-code" className="mb-1.5 block text-sm font-semibold text-ink">
            Invitation code *
          </label>
          <input
            ref={(el) => {
              fieldRefs.current.invitationCode = el;
            }}
            id="rsvp-code"
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            maxLength={24}
            disabled={saving}
            value={form.invitationCode}
            onChange={(e) => set("invitationCode", e.target.value.toUpperCase())}
            onBlur={() => validateField("invitationCode")}
            aria-invalid={Boolean(errors.invitationCode)}
            aria-describedby={describedBy("invitationCode", "rsvp-hint-code")}
            placeholder="From your invitation card"
            className={`${inputClass} ${inputBorder("invitationCode")} font-mono uppercase tracking-widest placeholder:font-sans placeholder:normal-case placeholder:tracking-normal`}
          />
          <p id="rsvp-hint-code" className="mt-1.5 text-xs text-stone">
            4–24 letters and numbers, as printed on your card.
          </p>
          {fieldErr("invitationCode")}
        </div>
      </div>

      <fieldset className="mt-6">
        <legend className="mb-2 text-sm font-semibold text-ink">Will you be joining us? *</legend>
        <div
          className="grid gap-3 sm:grid-cols-2"
          role="radiogroup"
          aria-label="Attendance"
          aria-describedby={errors.attendance ? "rsvp-err-attendance" : undefined}
        >
          {(
            [
              ["attending", "Joyfully accepts", "We will save you a seat."],
              ["not-attending", "Regretfully declines", "You will be missed."],
            ] as const
          ).map(([value, label, hint], i) => (
            <button
              key={value}
              ref={
                i === 0
                  ? (el) => {
                      fieldRefs.current.attendance = el;
                    }
                  : undefined
              }
              type="button"
              role="radio"
              aria-checked={form.attendance === value}
              disabled={saving}
              onClick={() => chooseAttendance(value)}
              className={`rounded-md border-2 px-4 py-3.5 text-left transition motion-reduce:transition-none disabled:opacity-60 ${
                form.attendance === value
                  ? "border-gold bg-cream"
                  : "border-stone/25 bg-paper hover:border-gold/60"
              }`}
            >
              <span className="block font-semibold text-ink">{label}</span>
              <span className="mt-0.5 block text-sm text-stone">{hint}</span>
            </button>
          ))}
        </div>
        {fieldErr("attendance")}
      </fieldset>

      {attending ? (
        <>
          <div className="mt-6">
            <label htmlFor="rsvp-guests" className="mb-1.5 block text-sm font-semibold text-ink">
              Number of guests (including you) *
            </label>
            <select
              ref={(el) => {
                fieldRefs.current.guestCount = el;
              }}
              id="rsvp-guests"
              value={form.guestCount}
              disabled={saving}
              onChange={(e) => set("guestCount", Number(e.target.value))}
              aria-invalid={Boolean(errors.guestCount)}
              aria-describedby={describedBy("guestCount")}
              className={`${inputClass} ${inputBorder("guestCount")}`}
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? "guest" : "guests"}
                </option>
              ))}
            </select>
            {fieldErr("guestCount")}
          </div>

          <fieldset className="mt-6">
            <legend className="mb-2 text-sm font-semibold text-ink">Dietary preferences</legend>
            <div
              className="flex flex-wrap gap-2"
              aria-describedby={errors.dietary ? "rsvp-err-dietary" : undefined}
            >
              {DIETARY_OPTIONS.map((option, i) => {
                const on = form.dietary.includes(option);
                return (
                  <button
                    key={option}
                    ref={
                      i === 0
                        ? (el) => {
                            fieldRefs.current.dietary = el;
                          }
                        : undefined
                    }
                    type="button"
                    aria-pressed={on}
                    disabled={saving}
                    onClick={() => toggleDietary(option)}
                    className={`rounded-full border px-4 py-2 text-sm transition motion-reduce:transition-none disabled:opacity-60 ${
                      on
                        ? "border-gold bg-gold text-paper"
                        : "border-stone/30 bg-paper text-ink hover:border-gold/60"
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
            {fieldErr("dietary")}
          </fieldset>
        </>
      ) : (
        <p className="mt-6 rounded-md bg-cream/70 px-4 py-3 text-sm leading-relaxed text-stone">
          No guest count or meal choices needed — thank you for letting us know.
          You can change your mind any time before {wedding.rsvp.deadlineDisplay} by submitting
          again with the same name and invitation code.
        </p>
      )}

      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor="rsvp-requests" className="mb-1.5 block text-sm font-semibold text-ink">
            Special requests
          </label>
          <textarea
            ref={(el) => {
              fieldRefs.current.specialRequests = el;
            }}
            id="rsvp-requests"
            rows={3}
            maxLength={MAX_REQUESTS}
            disabled={saving}
            value={form.specialRequests}
            onChange={(e) => set("specialRequests", e.target.value)}
            onBlur={() => validateField("specialRequests")}
            aria-invalid={Boolean(errors.specialRequests)}
            aria-describedby={describedBy("specialRequests", "rsvp-count-requests")}
            placeholder="Allergies, access needs, little ones…"
            className={`${inputClass} ${inputBorder("specialRequests")} resize-none`}
          />
          <p id="rsvp-count-requests" className="mt-1.5 text-right text-xs text-stone">
            {form.specialRequests.length} / {MAX_REQUESTS}
          </p>
          {fieldErr("specialRequests")}
        </div>
        <div className="min-w-0">
          <label htmlFor="rsvp-song" className="mb-1.5 block text-sm font-semibold text-ink">
            Song request
          </label>
          <textarea
            ref={(el) => {
              fieldRefs.current.songRequest = el;
            }}
            id="rsvp-song"
            rows={3}
            maxLength={MAX_SONG}
            disabled={saving}
            value={form.songRequest}
            onChange={(e) => set("songRequest", e.target.value)}
            onBlur={() => validateField("songRequest")}
            aria-invalid={Boolean(errors.songRequest)}
            aria-describedby={describedBy("songRequest", "rsvp-count-song")}
            placeholder="One song that will get you dancing"
            className={`${inputClass} ${inputBorder("songRequest")} resize-none`}
          />
          <p id="rsvp-count-song" className="mt-1.5 text-right text-xs text-stone">
            {form.songRequest.length} / {MAX_SONG}
          </p>
          {fieldErr("songRequest")}
        </div>
      </div>

      {message && (
        <div
          ref={alertRef}
          role="alert"
          tabIndex={-1}
          className={`mt-6 rounded-md px-4 py-3 text-sm leading-relaxed outline-none ${
            duplicate ? "bg-gold/15 text-ink" : "bg-red-50 text-red-800"
          }`}
        >
          <p className="flex items-start gap-2 font-semibold">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{message}</span>
          </p>
          {duplicate && (
            <p className="mt-2 pl-6">
              Your reply is already saved under this name and code. Use
              “Update my existing RSVP” below to change it — nothing will be
              duplicated.
            </p>
          )}
        </div>
      )}

      <div className="mt-7 flex flex-col gap-3 sm:flex-row">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-ink px-6 py-3.5 text-sm font-semibold tracking-wide text-paper transition motion-reduce:transition-none hover:bg-gold disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <Send className="h-4 w-4" aria-hidden="true" />
          )}
          {saving ? "Saving your RSVP…" : "Send RSVP"}
        </button>
        {duplicate && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void submit("PUT")}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-gold bg-paper px-6 py-3.5 text-sm font-semibold tracking-wide text-ink transition motion-reduce:transition-none hover:bg-cream disabled:opacity-60"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Update my existing RSVP instead
          </button>
        )}
      </div>

      <p className="mt-5 text-center text-xs leading-relaxed text-stone">
        Please reply by {wedding.rsvp.deadlineDisplay}.{" "}
        {storage === "supabase"
          ? "RSVPs sync to Supabase (cloud)."
          : storage === "local-file"
            ? "RSVPs are saved locally on this deployment — connect Supabase to sync them to the cloud."
            : "RSVP storage is being checked…"}
      </p>
    </form>
  );
}
