/**
 * Synthesized sounds for the invitation opening ceremony.
 *
 * Web Audio API only — no audio files or assets. Every sound is built from
 * oscillators / filtered noise at call time, so nothing is fetched and
 * nothing plays before the guest interacts.
 *
 * LIFECYCLE
 * - The AudioContext is a module-level singleton created lazily inside the
 *   first call — which always happens inside the user's tap handler — and
 *   never at module load. Nothing here runs before user interaction.
 * - The context is resumed if it starts suspended (browsers may still do
 *   this even inside a tap handler).
 * - The context is closed once, ~2.5s after the LAST call, via a debounced
 *   timeout: every call re-arms the timer, so a context one sound still
 *   needs is never closed mid-flight. The next call after a close simply
 *   creates a fresh context.
 *
 * SAFETY
 * - Every function wraps its whole body in try/catch and no-ops silently
 *   on any error. Sound is decorative; it must never break the ceremony.
 * - Mute is handled by the caller (it checks its muted state before
 *   calling); these functions take no mute argument and read no global
 *   state.
 */

/** Shared context — created lazily on first call, null again after close. */
let ctx: AudioContext | null = null;

/** Debounced close timer (DOM `setTimeout` id); re-armed by every sound call. */
let closeTimer: number | null = null;

/**
 * Return the shared context, creating it on first use. Returns null when
 * the Web Audio API is unavailable or construction throws.
 */
function getContext(): AudioContext | null {
  try {
    if (ctx !== null && ctx.state !== "closed") {
      if (ctx.state === "suspended") void ctx.resume();
      return ctx;
    }
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/**
 * Close the shared context ~2.5s after the last sound call. Each call
 * cancels the previous timer and starts a fresh one, so the context stays
 * alive while sounds are still being triggered.
 */
function scheduleClose(): void {
  if (closeTimer !== null) window.clearTimeout(closeTimer);
  closeTimer = window.setTimeout(() => {
    closeTimer = null;
    const closing = ctx;
    ctx = null;
    if (closing !== null && closing.state !== "closed") {
      void closing.close();
    }
  }, 2500);
}

/**
 * The warm two-note chime from the original opening: C5 (523.25 Hz) then
 * G5 (783.99 Hz), sine, soft attack, ~1.4 s decay, staggered 0.18 s.
 */
export function playChime(): void {
  try {
    const context = getContext();
    if (context === null) return;
    const notes = [523.25, 783.99]; // C5, G5 — soft and warm
    notes.forEach((freq, i) => {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const t0 = context.currentTime + i * 0.18;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(0.12, t0 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.4);
      osc.connect(gain).connect(context.destination);
      osc.start(t0);
      osc.stop(t0 + 1.5);
    });
    scheduleClose();
  } catch {
    // Audio is decorative; never let it break the opening.
  }
}
