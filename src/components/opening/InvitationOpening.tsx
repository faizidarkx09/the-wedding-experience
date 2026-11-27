"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX, X } from "lucide-react";
import { gsap, registerGsap } from "@/animations/gsap";
import { wedding } from "@/config/wedding";
import WaxSeal from "./WaxSeal";

/**
 * The 3D invitation opening.
 *
 * THE CARD-TUCK RULE (learned from past rejections): at rest the invitation
 * card sits fully INSIDE the envelope — its top edge is below the envelope's
 * top edge and it is covered by the closed flap and the front pocket. It
 * slides up out of the envelope ONLY after the guest taps to open.
 *
 * Sequence: monogram fades in → envelope floats in → "TAP TO OPEN" →
 * tap: wax seal breaks → flap rotates open in 3D → card rises out →
 * card expands and the overlay dissolves into the site.
 * GSAP timeline, guarded against double execution, interruptible (Skip /
 * Escape at any point), skip-able.
 * Sound (a soft two-note chime) plays only after the tap, and only if unmuted.
 *
 * COORDINATION NOTE: Envelope3D takes no props and holds no open state —
 * it is purely the ambient WebGL backdrop (gold rings + dust) behind the
 * overlay and unmounts with it. The envelope / flap / card ceremony itself
 * is the CSS-3D DOM in this file, animated by the timeline below, so there
 * is no cross-component open state to sync. WaxSeal is driven by its
 * `state` prop ("intact" | "breaking" | "broken").
 */

// Heavy WebGL scene — dynamic import, never blocks the opening.
const Envelope3D = dynamic(() => import("./Envelope3D"), { ssr: false });

function playChime(): void {
  try {
    const Ctx = window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    // A context can still start suspended even inside a tap handler.
    if (ctx.state === "suspended") void ctx.resume();
    const notes = [523.25, 783.99]; // C5, G5 — soft and warm
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const t0 = ctx.currentTime + i * 0.18;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(0.12, t0 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.4);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 1.5);
    });
    window.setTimeout(() => void ctx.close(), 2200);
  } catch {
    // Audio is decorative; never let it break the opening.
  }
}

export default function InvitationOpening({ onComplete }: { onComplete: () => void }) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const envelopeRef = useRef<HTMLDivElement>(null);
  const flapRef = useRef<HTMLDivElement>(null);
  const letterRef = useRef<HTMLDivElement>(null);
  const sealWrapRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLParagraphElement>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const floatRef = useRef<gsap.core.Tween | null>(null);
  const runningRef = useRef(false);
  const doneRef = useRef(false);
  const [seal, setSeal] = useState<"intact" | "breaking" | "broken">("intact");
  const [opening, setOpening] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  /** The idle float tween also writes `y` on the envelope — it must be dead
   * before the opening timeline (or a skip fade) touches the same element,
   * or the two tweens fight over `y` for the rest of the ceremony. */
  const stopFloat = useCallback(() => {
    floatRef.current?.kill();
    floatRef.current = null;
  }, []);

  // Entrance: monogram + envelope fade/float in.
  useEffect(() => {
    registerGsap();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Keyboard users land straight on the envelope: Enter / Space opens it.
    // preventScroll: the overlay is fixed, so there is nothing to scroll to.
    openButtonRef.current?.focus({ preventScroll: true });
    if (reduced) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        "[data-open-anim]",
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0, duration: 1, stagger: 0.18, ease: "power3.out", delay: 0.15 },
      );
      floatRef.current = gsap.to(envelopeRef.current, {
        y: -8,
        duration: 2.6,
        ease: "sine.inOut",
        yoyo: true,
        repeat: -1,
      });
    }, overlayRef);
    return () => {
      ctx.revert();
      floatRef.current = null;
    };
  }, []);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    stopFloat();
    timelineRef.current?.kill();
    timelineRef.current = null;
    onCompleteRef.current();
  }, [stopFloat]);

  const open = useCallback(() => {
    if (runningRef.current || doneRef.current) return;
    runningRef.current = true;
    setOpening(true);
    setAnnouncement("Opening your invitation.");
    if (!mutedRef.current) playChime();

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return;
    }

    stopFloat();
    setSeal("breaking");
    const tl = gsap.timeline({
      defaults: { ease: "power3.inOut" },
      onComplete: finish,
    });
    timelineRef.current = tl;

    tl.to(ctaRef.current, { opacity: 0, duration: 0.3 }, 0)
      // Seal cracks, then splits and fades.
      .to(sealWrapRef.current, { scale: 1.12, duration: 0.35, ease: "power2.out" }, 0.1)
      .add(() => setSeal("broken"), 0.45)
      .to(sealWrapRef.current, { opacity: 0, duration: 0.4 }, 0.55)
      // Flap rotates open around its top edge in 3D perspective.
      .to(
        flapRef.current,
        { rotationX: 180, duration: 0.9, ease: "power3.inOut", transformPerspective: 1200 },
        0.6,
      )
      // The card rises OUT of the envelope — only now, after the tap.
      .to(letterRef.current, { yPercent: -64, duration: 1.05, ease: "power3.inOut" }, 1.35)
      // Card expands toward the viewer as the overlay dissolves.
      .to(
        letterRef.current,
        { scale: 1.35, duration: 0.7, ease: "power2.in" },
        2.3,
      )
      .to(envelopeRef.current, { opacity: 0, y: 30, scale: 0.94, duration: 0.6 }, 2.35)
      .to(overlayRef.current, { opacity: 0, duration: 0.55, ease: "power2.inOut" }, 2.55);
  }, [finish, stopFloat]);

  const skip = useCallback(() => {
    if (doneRef.current) return;
    runningRef.current = true;
    setOpening(true);
    setAnnouncement("Skipping the invitation.");
    stopFloat();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return;
    }
    const overlay = overlayRef.current;
    if (!overlay) {
      finish();
      return;
    }
    // finish() kills the open timeline if it is mid-flight, so a skip
    // pressed during the ceremony interrupts it instead of racing it.
    gsap.to(overlay, { opacity: 0, duration: 0.4, ease: "power2.out", onComplete: finish });
  }, [finish, stopFloat]);

  // Escape skips — the interrupt path for keyboard users, mid-ceremony too.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") skip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [skip]);

  useEffect(() => {
    return () => {
      timelineRef.current?.kill();
      floatRef.current?.kill();
    };
  }, []);

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label="Wedding invitation — tap to open"
      className="grain fixed inset-0 z-[90] flex flex-col overflow-x-hidden overflow-y-auto bg-ivory px-4"
    >
      <Envelope3D />
      {/* Soft radial glow behind the envelope */}
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-60"
        style={{
          background:
            "radial-gradient(circle, rgba(182,154,112,0.22) 0%, rgba(248,245,239,0) 62%)",
        }}
      />

      {/* Screen-reader status for the open / skip transition. */}
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {/* m-auto centres the ceremony when it fits and lets short viewports
          scroll instead of clipping the top; pb-24 keeps content clear of
          the absolute Skip / Sound controls at the bottom. */}
      <div className="relative z-10 m-auto flex w-full max-w-xl flex-col items-center pb-24 pt-10">
        <p data-open-anim className="eyebrow mb-3 text-center">
          {wedding.projectName}
        </p>
        <h1
          data-open-anim
          className="text-center font-display text-4xl font-medium tracking-wide text-ink sm:text-5xl"
        >
          {wedding.couple.monogram}
        </h1>
        <p data-open-anim className="mt-2 text-center font-display text-lg italic text-stone">
          {wedding.concept}
        </p>

        {/* Envelope scene — the card is tucked INSIDE at rest. */}
        <button
          type="button"
          ref={openButtonRef}
          onClick={open}
          aria-label="Tap to open the invitation"
          aria-disabled={opening}
          className="group mt-10 block cursor-pointer touch-manipulation bg-transparent p-2 outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-4 focus-visible:ring-offset-ivory"
          data-open-anim
        >
          <span className="block [perspective:1200px]">
            <span
              ref={envelopeRef}
              className="relative block aspect-[8/5] w-[min(400px,84vw)] rounded-md shadow-[0_24px_50px_rgba(36,34,31,0.22)]"
              style={{ background: "#EFE9DE" }}
            >
              {/* Envelope back */}
              <span className="absolute inset-0 rounded-md border border-gold/40 bg-cream" />

              {/* THE CARD — fully inside the envelope at rest:
                  top 4% / bottom 10% keep it within the envelope bounds,
                  and the flap + pocket cover it completely. */}
              <span
                ref={letterRef}
                className="absolute inset-x-[5%] bottom-[10%] top-[4%] z-10 flex flex-col items-center justify-center gap-1 rounded-[3px] bg-paper px-4 py-3 text-center shadow-[0_2px_12px_rgba(36,34,31,0.14)] will-change-transform"
              >
                <span className="font-mono text-[0.6rem] tracking-[0.35em] text-gold">
                  TOGETHER WITH THEIR FAMILIES
                </span>
                <span className="font-display text-[clamp(1.4rem,6vw,2rem)] font-semibold leading-tight text-ink">
                  {wedding.couple.names}
                </span>
                <span className="h-px w-16 bg-gold/70" />
                <span className="font-mono text-[0.7rem] tracking-[0.25em] text-stone">
                  {wedding.date.display}
                </span>
              </span>

              {/* Front pocket — the V-cut panel the card slides out from behind */}
              <span
                aria-hidden="true"
                className="absolute inset-0 z-20 rounded-md bg-[#E7DECB]"
                style={{
                  clipPath: "polygon(0 0, 50% 52%, 100% 0, 100% 100%, 0 100%)",
                }}
              />
              <span
                aria-hidden="true"
                className="absolute inset-0 z-20 rounded-md border border-gold/25"
                style={{
                  clipPath: "polygon(0 0, 50% 52%, 100% 0, 100% 100%, 0 100%)",
                }}
              />

              {/* Flap — rotates open around its top edge */}
              <span
                ref={flapRef}
                aria-hidden="true"
                className="absolute inset-x-0 top-0 z-30 h-[56%] will-change-transform"
                style={{
                  clipPath: "polygon(0 0, 100% 0, 50% 100%)",
                  background: "#F3ECDD",
                  transformOrigin: "top center",
                  backfaceVisibility: "hidden",
                }}
              />

              {/* Wax seal at the flap tip */}
              <span
                ref={sealWrapRef}
                className="absolute left-1/2 top-[52%] z-40 -translate-x-1/2 -translate-y-1/2"
              >
                <WaxSeal state={seal} size={72} />
              </span>
            </span>
          </span>
        </button>

        <p
          ref={ctaRef}
          data-open-anim
          className="mt-8 motion-safe:animate-pulse font-mono text-[0.75rem] tracking-[0.4em] text-stone"
        >
          TAP TO OPEN
        </p>
      </div>

      {/* Skip + mute controls — stay usable (and focusable) while the
          ceremony runs, so Skip / Escape can interrupt it at any point. */}
      <div className="absolute inset-x-0 bottom-5 z-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
        <button
          type="button"
          onClick={skip}
          className="flex items-center gap-1.5 rounded-md bg-transparent px-3 py-2 text-sm font-medium text-stone underline underline-offset-4 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-gold"
        >
          <X className="h-4 w-4" aria-hidden="true" />
          Skip invitation
        </button>
        <button
          type="button"
          onClick={() => {
            setMuted((m) => {
              mutedRef.current = !m;
              return !m;
            });
          }}
          aria-pressed={muted}
          aria-label={muted ? "Unmute opening sound" : "Mute opening sound"}
          className="flex items-center gap-1.5 rounded-full border border-gold/50 bg-paper/70 px-3 py-2 text-sm font-medium text-stone outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-gold"
        >
          {muted ? (
            <VolumeX className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4" aria-hidden="true" />
          )}
          {muted ? "Muted" : "Sound on"}
        </button>
      </div>
    </div>
  );
}
