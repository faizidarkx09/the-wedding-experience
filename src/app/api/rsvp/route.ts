import { NextResponse } from "next/server";
import { validateRsvp } from "@/lib/validation";
import type { RsvpInput, RsvpRecord } from "@/types/wedding";
import {
  updateRsvps,
  findDuplicate,
  RsvpStoreError,
} from "@/lib/rsvpStore";
import {
  getSupabaseServer,
  isSupabaseConfigured,
  storageMode,
  escapeIlikePattern,
} from "@/lib/supabase";

/**
 * RSVP API — contract (stable; RSVPForm in Lane 12 depends on it):
 *
 * POST  — create a new RSVP. 201 on success (only AFTER the write lands),
 *         409 when the same (invitation code + name, case-insensitive)
 *         already exists, 400 when validation fails, 500 when the write
 *         itself fails. Success is never faked.
 * PUT   — update an existing RSVP with the same code + name. 200 on success,
 *         404 when no matching RSVP exists, 400 when validation fails.
 * GET   — storage mode only. It NEVER lists guests' data publicly.
 *
 * Request body (JSON): fullName, invitationCode, attendance
 * ("attending" | "not-attending"), guestCount (1–8), dietary (array of
 * known options), specialRequests (≤500 chars), songRequest (≤200 chars).
 * Response on success: { ok: true, storage: "supabase" | "local-file",
 * rsvp: RsvpRecord }. Errors: { error: string, details?: {...} }.
 *
 * Storage: Supabase `rsvps` table when NEXT_PUBLIC_SUPABASE_URL + a key are
 * set (server writes prefer the server-only SUPABASE_SERVICE_ROLE_KEY);
 * otherwise data/rsvps.json on disk.
 */

function newId(): string {
  return `rsvp_${crypto.randomUUID()}`;
}

function serverError(message: string): NextResponse {
  return NextResponse.json({ error: message }, { status: 500 });
}

async function parseJsonBody(req: Request): Promise<unknown | NextResponse> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }
  return body;
}

/** Shared validation step for POST and PUT. */
async function parseAndValidate(
  req: Request,
): Promise<
  | { ok: true; value: RsvpInput }
  | { ok: false; response: NextResponse }
> {
  const body = await parseJsonBody(req);
  if (body instanceof NextResponse) return { ok: false, response: body };
  const parsed = validateRsvp(body);
  if (!parsed.ok) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Validation failed.", details: parsed.details },
        { status: 400 },
      ),
    };
  }
  return { ok: true, value: parsed.value };
}

function duplicateResponse(): NextResponse {
  return NextResponse.json(
    {
      error:
        "An RSVP already exists for this invitation code and name. Use Update to change it.",
    },
    { status: 409 },
  );
}

function notFoundResponse(): NextResponse {
  return NextResponse.json(
    { error: "No RSVP found for this invitation code and name to update." },
    { status: 404 },
  );
}

function storeFailureResponse(err: unknown, action: "save" | "update"): NextResponse {
  console.error(`[rsvp] failed to ${action} RSVP:`, err);
  if (err instanceof RsvpStoreError && err.code === "corrupt") {
    return serverError(
      "RSVP storage is temporarily unavailable. Please try again later.",
    );
  }
  return serverError(`Could not ${action} your RSVP. Please try again later.`);
}

export async function GET() {
  return NextResponse.json(
    { storage: storageMode() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(req: Request) {
  const parsed = await parseAndValidate(req);
  if (!parsed.ok) return parsed.response;
  const value = parsed.value;
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const sb = getSupabaseServer();
    if (!sb) return serverError("Could not save your RSVP. Please try again later.");
    // Duplicate check (name matched case-insensitively; ILIKE pattern
    // escaped so a "%" or "_" in a name cannot act as a wildcard).
    const { data, error: lookupError } = await sb
      .from("rsvps")
      .select("id")
      .eq("invitation_code", value.invitationCode)
      .ilike("full_name", escapeIlikePattern(value.fullName))
      .limit(1);
    if (lookupError) {
      console.error("[rsvp] Supabase duplicate lookup failed:", lookupError);
      return serverError("Could not save your RSVP. Please try again later.");
    }
    if (data && data.length > 0) return duplicateResponse();

    const record: RsvpRecord = { ...value, id: newId(), createdAt: now, updatedAt: now };
    const { error } = await sb.from("rsvps").insert({
      id: record.id,
      full_name: record.fullName,
      invitation_code: record.invitationCode,
      attendance: record.attendance,
      guest_count: record.guestCount,
      dietary: record.dietary,
      special_requests: record.specialRequests,
      song_request: record.songRequest,
      created_at: record.createdAt,
      updated_at: record.updatedAt,
    });
    if (error) {
      // Unique-violation (23505) means a concurrent request won the race:
      // the RSVP exists now, so this is a duplicate, not a server error.
      if ((error as { code?: string }).code === "23505") return duplicateResponse();
      console.error("[rsvp] Supabase insert failed:", error);
      return serverError("Could not save your RSVP. Please try again later.");
    }
    return NextResponse.json({ ok: true, storage: "supabase", rsvp: record }, { status: 201 });
  }

  // Local file store — read-modify-write under the store's write lock, so
  // the duplicate check and the append can never interleave with another
  // request in this process.
  try {
    const result = await updateRsvps((records) => {
      if (findDuplicate(records, value.invitationCode, value.fullName)) {
        return { next: null, result: null as RsvpRecord | null };
      }
      const record: RsvpRecord = { ...value, id: newId(), createdAt: now, updatedAt: now };
      return { next: [...records, record], result: record };
    });
    if (!result) return duplicateResponse();
    return NextResponse.json(
      { ok: true, storage: "local-file", rsvp: result },
      { status: 201 },
    );
  } catch (err) {
    return storeFailureResponse(err, "save");
  }
}

export async function PUT(req: Request) {
  const parsed = await parseAndValidate(req);
  if (!parsed.ok) return parsed.response;
  const value = parsed.value;
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const sb = getSupabaseServer();
    if (!sb) return serverError("Could not update your RSVP. Please try again later.");
    const { data, error: lookupError } = await sb
      .from("rsvps")
      .select("id, created_at")
      .eq("invitation_code", value.invitationCode)
      .ilike("full_name", escapeIlikePattern(value.fullName))
      .limit(1);
    if (lookupError) {
      console.error("[rsvp] Supabase lookup failed:", lookupError);
      return serverError("Could not update your RSVP. Please try again later.");
    }
    if (!data || data.length === 0) return notFoundResponse();

    const record: RsvpRecord = {
      ...value,
      id: data[0].id as string,
      createdAt: data[0].created_at as string,
      updatedAt: now,
    };
    // .select("id") confirms a row was actually updated; 0 rows means the
    // record vanished between lookup and update.
    const { data: updated, error } = await sb
      .from("rsvps")
      .update({
        attendance: record.attendance,
        guest_count: record.guestCount,
        dietary: record.dietary,
        special_requests: record.specialRequests,
        song_request: record.songRequest,
        updated_at: record.updatedAt,
      })
      .eq("invitation_code", record.invitationCode)
      .ilike("full_name", escapeIlikePattern(record.fullName))
      .select("id");
    if (error) {
      console.error("[rsvp] Supabase update failed:", error);
      return serverError("Could not update your RSVP. Please try again later.");
    }
    if (!updated || updated.length === 0) return notFoundResponse();
    return NextResponse.json({ ok: true, storage: "supabase", rsvp: record });
  }

  // Local file store — same locked read-modify-write as POST.
  try {
    const result = await updateRsvps((records) => {
      const existing = findDuplicate(records, value.invitationCode, value.fullName);
      if (!existing) {
        return { next: null, result: null as RsvpRecord | null };
      }
      const record: RsvpRecord = {
        ...value,
        id: existing.id,
        createdAt: existing.createdAt,
        updatedAt: now,
      };
      const next = records.map((r) => (r.id === existing.id ? record : r));
      return { next, result: record };
    });
    if (!result) return notFoundResponse();
    return NextResponse.json({ ok: true, storage: "local-file", rsvp: result });
  } catch (err) {
    return storeFailureResponse(err, "update");
  }
}
