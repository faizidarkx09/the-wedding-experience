import { useEffect, useState } from "react";
import { wedding } from "@/config/wedding";

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  passed: boolean;
}

/**
 * Deterministic first-render value: identical on the server and on the
 * client, so hydration never mismatches. The real value is computed in an
 * effect immediately after mount (see below).
 */
const ZERO_PARTS: CountdownParts = {
  days: 0,
  hours: 0,
  minutes: 0,
  seconds: 0,
  passed: false,
};

/**
 * Split an absolute target instant into D / H / M / S. The remaining
 * milliseconds are clamped at 0, so the parts are never negative — once the
 * target has passed they are all zero and `passed` is true.
 */
function computeParts(targetMs: number, nowMs: number): CountdownParts {
  const ms = Math.max(0, targetMs - nowMs);
  return {
    days: Math.floor(ms / 86_400_000),
    hours: Math.floor(ms / 3_600_000) % 24,
    minutes: Math.floor(ms / 60_000) % 60,
    seconds: Math.floor(ms / 1_000) % 60,
    passed: targetMs <= nowMs,
  };
}

/**
 * Live countdown to the ceremony, ticking every second.
 *
 * Target date / timezone: the ISO string carries its own offset —
 * "2026-12-18T18:00:00+05:00" is 18:00 in Asia/Karachi, i.e. 13:00 UTC.
 * `Date` parses that to one absolute UTC instant, so the difference is
 * correct in every viewer timezone. Pakistan has no DST, and even if it
 * did, the +05:00 offset is baked into the instant rather than derived
 * from the viewer's clock. The target is parsed once per `targetIso`,
 * not on every tick.
 *
 * Ticks are aligned to wall-clock second boundaries (delay =
 * `1000 - Date.now() % 1000`) instead of a drifting 1000 ms interval, and
 * the value is recomputed from `Date.now()` on every tick, so timer drift
 * or tab throttling can never accumulate an error. A `visibilitychange`
 * listener resyncs immediately when a background tab becomes visible
 * again. The timer stops itself once the target has passed, and the
 * timeout + listener are always cleared on unmount or target change.
 */
export function useCountdown(targetIso: string = wedding.date.iso): CountdownParts {
  const [parts, setParts] = useState<CountdownParts>(ZERO_PARTS);

  useEffect(() => {
    const targetMs = new Date(targetIso).getTime();
    if (Number.isNaN(targetMs)) {
      if (process.env.NODE_ENV !== "production") {
        console.warn(`[useCountdown] Invalid target date: ${targetIso}`);
      }
      setParts(ZERO_PARTS);
      return;
    }

    /** Recompute from the wall clock. Returns true once the target passed. */
    const update = (): boolean => {
      const now = Date.now();
      setParts(computeParts(targetMs, now));
      return targetMs <= now;
    };

    // First real value immediately after mount (replaces hydration-safe zeros).
    if (update()) return; // Already passed — no timer needed.

    let timer: number | undefined;
    const scheduleNext = (): void => {
      timer = window.setTimeout(
        () => {
          if (update()) return; // Reached the target — stop ticking.
          scheduleNext();
        },
        1000 - (Date.now() % 1000),
      );
    };
    scheduleNext();

    const onVisible = (): void => {
      if (!document.hidden) update();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [targetIso]);

  return parts;
}
