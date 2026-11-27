import { promises as fs } from "fs";
import path from "path";
import type { RsvpRecord } from "@/types/wedding";

/**
 * On-disk RSVP store (data/rsvps.json) — the honest fallback when Supabase
 * is not configured. The API route writes here ONLY after validation, and
 * only returns success after the write has actually completed.
 *
 * Duplicate rule: one RSVP per (invitationCode, fullName), case-insensitive.
 * An update (PUT) with the same code + name overwrites the existing record.
 *
 * Concurrency (as far as a file store allows):
 * - All read-modify-write cycles go through `updateRsvps`, serialised by an
 *   in-process promise-chain mutex, so two requests in the same server
 *   instance can never interleave a read and a write and lose an RSVP.
 * - Writes are atomic-ish: write to a uniquely-named temp file, fsync it,
 *   then rename over the real file, so a crash never leaves a half file.
 * - A corrupt JSON file is NEVER silently treated as "no RSVPs" (that
 *   would overwrite real data on the next write). It throws RsvpStoreError
 *   with code "corrupt" and the API answers 500 instead.
 *
 * Honest limit: separate server instances / serverless invocations do not
 * share this mutex. The file store is a single-instance fallback; for
 * concurrent production traffic use Supabase.
 */

const FILE_PATH = path.join(process.cwd(), "data", "rsvps.json");

export class RsvpStoreError extends Error {
  code: "not-found" | "corrupt" | "io";
  constructor(code: RsvpStoreError["code"], message: string) {
    super(message);
    this.name = "RsvpStoreError";
    this.code = code;
  }
}

/** In-process write mutex: every update runs strictly after the previous. */
let writeQueue: Promise<void> = Promise.resolve();

function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(fn, fn);
  // Keep the chain alive even if this update fails.
  writeQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

/** Keep only well-formed records; a malformed entry never breaks a read. */
function isRsvpRecord(value: unknown): value is RsvpRecord {
  if (typeof value !== "object" || value === null) return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.id === "string" &&
    typeof r.fullName === "string" &&
    typeof r.invitationCode === "string" &&
    (r.attendance === "attending" || r.attendance === "not-attending") &&
    typeof r.guestCount === "number" &&
    Array.isArray(r.dietary) &&
    typeof r.specialRequests === "string" &&
    typeof r.songRequest === "string" &&
    typeof r.createdAt === "string" &&
    typeof r.updatedAt === "string"
  );
}

export async function readRsvps(): Promise<RsvpRecord[]> {
  let raw: string;
  try {
    raw = await fs.readFile(FILE_PATH, "utf-8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw new RsvpStoreError("io", `Could not read RSVP store: ${(err as Error).message}`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new RsvpStoreError(
      "corrupt",
      "RSVP store file is not valid JSON — refusing to overwrite it.",
    );
  }
  if (!Array.isArray(parsed)) {
    throw new RsvpStoreError("corrupt", "RSVP store file does not contain a list.");
  }
  return parsed.filter(isRsvpRecord);
}

export async function writeRsvps(records: RsvpRecord[]): Promise<void> {
  await fs.mkdir(path.dirname(FILE_PATH), { recursive: true });
  // Unique temp name per write — the old pid-only name could collide
  // between two concurrent writes in the same process.
  const tmp = `${FILE_PATH}.tmp-${process.pid}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
  let handle: fs.FileHandle | null = null;
  try {
    handle = await fs.open(tmp, "w");
    await handle.writeFile(JSON.stringify(records, null, 2), "utf-8");
    await handle.sync(); // flush to disk before the rename
    await handle.close();
    handle = null;
    await fs.rename(tmp, FILE_PATH);
  } catch (err) {
    if (handle) await handle.close().catch(() => undefined);
    await fs.unlink(tmp).catch(() => undefined);
    throw new RsvpStoreError("io", `Could not write RSVP store: ${(err as Error).message}`);
  }
}

/**
 * Read-modify-write under the in-process lock. The mutator receives the
 * current records and returns `{ next, result }`; when `next` is null the
 * file is left untouched (e.g. duplicate found, nothing to save). The
 * returned `result` is passed back to the caller.
 */
export async function updateRsvps<T>(
  fn: (records: RsvpRecord[]) => { next: RsvpRecord[] | null; result: T },
): Promise<T> {
  return withWriteLock(async () => {
    const records = await readRsvps();
    const { next, result } = fn(records);
    if (next !== null) {
      await writeRsvps(next);
    }
    return result;
  });
}

export function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

export function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

export function findDuplicate(
  records: RsvpRecord[],
  code: string,
  name: string,
): RsvpRecord | undefined {
  const c = normalizeCode(code);
  const n = normalizeName(name);
  return records.find(
    (r) => normalizeCode(r.invitationCode) === c && normalizeName(r.fullName) === n,
  );
}
