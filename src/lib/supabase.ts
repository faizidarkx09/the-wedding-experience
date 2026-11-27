import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase client — server side only (this file is imported by API routes,
 * never by client components).
 *
 * Configuration (env):
 * - NEXT_PUBLIC_SUPABASE_URL            — project URL (public, safe to expose)
 * - NEXT_PUBLIC_SUPABASE_ANON_KEY       — anon/public key (public, RLS applies)
 * - SUPABASE_SERVICE_ROLE_KEY           — server-only key, bypasses RLS.
 *   NEVER put the service-role key in a NEXT_PUBLIC_* variable or in any
 *   frontend code: anyone holding it has full database access. This file
 *   deliberately never reads a NEXT_PUBLIC_* service key.
 *
 * Which key writes use:
 * - If SUPABASE_SERVICE_ROLE_KEY is set, server writes use it (reliable
 *   even when RLS policies would block the anon key).
 * - Otherwise writes use the anon key and depend on RLS policies on the
 *   `rsvps` table allowing inserts/updates (a warning is logged once).
 *
 * When the URL + at least one key are not set, Supabase is not configured
 * and the RSVP API falls back to the on-disk store (data/rsvps.json) and
 * says so honestly — it never pretends Supabase is live.
 */

let anonClient: SupabaseClient | null = null;
let serverClient: SupabaseClient | null = null;
let warnedNoServiceKey = false;

function supabaseUrl(): string | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!url) return null;
  if (!/^https?:\/\//.test(url)) return null;
  return url;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    supabaseUrl() &&
      (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY),
  );
}

/** Public (anon) client — RLS applies. Kept for reads / compatibility. */
export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  const url = supabaseUrl();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  if (!anonClient) {
    anonClient = createClient(url, anonKey);
  }
  return anonClient;
}

/**
 * Server client for API-route writes. Prefers the server-only service-role
 * key; falls back to the anon key (RLS must then allow the write).
 */
export function getSupabaseServer(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  const url = supabaseUrl();
  if (!url) return null;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (serviceKey) {
    if (!serverClient) {
      serverClient = createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
    }
    return serverClient;
  }
  if (!warnedNoServiceKey) {
    warnedNoServiceKey = true;
    console.warn(
      "[rsvp] SUPABASE_SERVICE_ROLE_KEY is not set — Supabase writes use the anon key " +
        "and require RLS policies on the rsvps table that allow inserts/updates.",
    );
  }
  return getSupabase();
}

/** Storage mode reported to the UI / API so nothing is ever faked. */
export function storageMode(): "supabase" | "local-file" {
  return isSupabaseConfigured() ? "supabase" : "local-file";
}

/**
 * Escape `%`, `_` and `\` so a guest's name/code is matched literally in
 * an ILIKE pattern instead of acting as a wildcard.
 */
export function escapeIlikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (m) => `\\${m}`);
}
