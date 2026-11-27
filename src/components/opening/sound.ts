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

/**
 * A soft paper rustle for the flap / envelope moving: a short (~0.5 s)
 * burst of white noise through a bandpass filter centred ~1800 Hz
 * (inside the 1200–2500 Hz paper band), with a quick attack/decay
 * envelope at low gain. Filtered noise — not raw static — is what makes
 * it read as paper rather than hiss.
 */
export function playRustle(): void {
  try {
    const context = getContext();
    if (context === null) return;
    const duration = 0.5;
    const t0 = context.currentTime;

    // White-noise buffer, regenerated per call.
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;

    // Bandpass keeps only the papery mid-band; Q ~0.9 is wide enough to
    // sound like rustling paper, narrow enough to cut the static hiss.
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1800;
    filter.Q.value = 0.9;

    // Quick attack (~20 ms) to a low peak, then a smooth decay to
    // silence by the end of the burst.
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(0.08, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    source.connect(filter).connect(gain).connect(context.destination);
    source.start(t0);
    source.stop(t0 + duration);
    scheduleClose();
  } catch {
    // Audio is decorative; never let it break the opening.
  }
}

/**
 * A warm swell for the card rising: a soft C-major triad pad — C5
 * (523.25 Hz), E5 (659.25 Hz), G5 (783.99 Hz) — triangle oscillators for
 * a slightly richer, warmer tone than pure sine, slow ~0.4 s attack,
 * gentle decay over ~1.8 s, quiet (~0.06 gain each, ~0.18 summed).
 */
export function playSwell(): void {
  try {
    const context = getContext();
    if (context === null) return;
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5 — C-major triad
    const t0 = context.currentTime;
    notes.forEach((freq) => {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(0.06, t0 + 0.4);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.2);
      osc.connect(gain).connect(context.destination);
      osc.start(t0);
      osc.stop(t0 + 2.3);
    });
    scheduleClose();
  } catch {
    // Audio is decorative; never let it break the opening.
  }
}
