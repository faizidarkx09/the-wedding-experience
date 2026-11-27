"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { GalleryImage } from "@/config/wedding";

export type GalleryLightboxProps = {
  images: GalleryImage[];
  index: number;
  onClose: () => void;
  onNavigate: (next: number) => void;
};

/** How far a swipe must travel (px) before it counts as navigation. */
const SWIPE_THRESHOLD = 60;

/**
 * Fullscreen lightbox: keyboard arrows/Esc/Home/End, touch swipe with
 * drag-follow, counter, caption, focus trap + focus restore, body scroll
 * lock, direction-aware slide/fade transitions.
 *
 * Keyboard ownership note: keyboard handling lives ONLY in this dialog
 * (`onKeyDown` on the dialog element). GalleryGrid has no window-level
 * key handler — its old one was removed because it used to double-fire
 * with this dialog and skip two photos per keypress. This dialog calls
 * `stopPropagation()` for every key it handles, so one keypress navigates
 * exactly one photo.
 */
export default function GalleryLightbox({
  images,
  index,
  onClose,
  onNavigate,
}: GalleryLightboxProps) {
  const reduceMotion = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [dragX, setDragX] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const count = images.length;
  const img = count > 0 ? images[Math.min(Math.max(index, 0), count - 1)] : undefined;

  const goTo = useCallback(
    (raw: number) => {
      if (count <= 1) return;
      // Direction comes from the RAW index so wrap-arounds slide the
      // right way (last -> first slides left, first -> last slides right).
      setDirection(raw > index ? 1 : raw < index ? -1 : 1);
      onNavigate(((raw % count) + count) % count);
    },
    [count, index, onNavigate],
  );
  const prev = useCallback(() => goTo(index - 1), [goTo, index]);
  const next = useCallback(() => goTo(index + 1), [goTo, index]);

  /* Focus the dialog on open; return focus to the thumbnail that opened
     it when the lightbox unmounts. */
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    return () => {
      previouslyFocused?.focus?.();
    };
  }, []);

  /* Body scroll lock while open (GalleryGrid does this too; both save and
     restore the same original value, so the two locks cannot fight). */
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  /* Preload the neighbours so swipes/arrow keys never show a blank frame. */
  useEffect(() => {
    if (count === 0) return;
    for (const d of [1, -1]) {
      const neighbour = images[(index + d + count) % count];
      if (neighbour) {
        const pre = new window.Image();
        pre.src = neighbour.src;
      }
    }
  }, [count, images, index]);

  /* Keep Tab cycling inside the dialog (focus trap). */
  const trapTab = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const focusables = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((el) => el.offsetParent !== null);
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    switch (e.key) {
      case "Escape":
        e.stopPropagation();
        onClose();
        break;
      case "ArrowLeft":
        e.preventDefault();
        e.stopPropagation();
        prev();
        break;
      case "ArrowRight":
        e.preventDefault();
        e.stopPropagation();
        next();
        break;
      case "Home":
        e.preventDefault();
        e.stopPropagation();
        goTo(0);
        break;
      case "End":
        e.preventDefault();
        e.stopPropagation();
        goTo(count - 1);
        break;
      case "Tab":
        trapTab(e);
        break;
      default:
        break;
    }
  };

  /* ---- Touch swipe with live drag-follow ---- */
  const onTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
    setIsDragging(true);
  };

  const onTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    if (!start) return;
    const dx = e.touches[0].clientX - start.x;
    const dy = e.touches[0].clientY - start.y;
    // Only follow horizontal swipes; vertical pans stay with the page.
    if (Math.abs(dx) > Math.abs(dy)) setDragX(dx);
  };

  const endTouch = (clientX: number, clientY: number) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    setIsDragging(false);
    setDragX(null);
    if (!start) return;
    const dx = clientX - start.x;
    const dy = clientY - start.y;
    if (Math.abs(dx) > SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) next();
      else prev();
    }
  };

  const onTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    endTouch(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
  };

  const onTouchCancel = () => {
    touchStartRef.current = null;
    setIsDragging(false);
    setDragX(null);
  };

  if (!img) return null;

  const slide = reduceMotion ? 0 : 56;
  const duration = reduceMotion ? 0 : 0.35;

  const navButton =
    "rounded-full border border-white/30 px-4 py-2.5 font-mono text-[0.65rem] tracking-[0.25em] text-paper transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-gold sm:px-5 sm:text-xs";

  return (
    <motion.div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Photo ${index + 1} of ${count}: ${img.caption}`}
      tabIndex={-1}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration }}
      onKeyDown={onKeyDown}
      className="fixed inset-0 z-[85] flex flex-col overflow-hidden bg-ink/95 text-paper backdrop-blur-sm"
    >
      {/* Header: counter + close. Clicks here must not close the dialog. */}
      <div
        className="flex shrink-0 items-center justify-between gap-3 px-4 pt-4 sm:px-6"
        onClick={(e) => e.stopPropagation()}
      >
        <p
          aria-live="polite"
          className="min-w-0 font-mono text-xs tracking-[0.3em] text-paper/90 tabular-nums"
        >
          {index + 1} <span className="text-gold">/</span> {count}
          <span aria-hidden="true" className="mx-2 text-gold">
            ◆
          </span>
          <span className="text-paper/60">MAHER &amp; ELARA</span>
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close gallery"
          className="shrink-0 rounded-full bg-white/10 p-2.5 text-paper transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-gold"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Stage: swipe area. Tapping the photo does nothing (no accidental
          closes mid-swipe); Esc / the close button dismiss. */}
      <div
        className="relative min-h-0 flex-1 touch-pan-y select-none"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchCancel}
      >
        <div
          className="absolute inset-0"
          style={{
            transform: dragX !== null ? `translateX(${dragX}px)` : undefined,
            transition:
              isDragging || reduceMotion
                ? "none"
                : "transform 0.3s ease-out",
          }}
        >
          <AnimatePresence initial={false} mode="popLayout">
            <motion.div
              key={index}
              className="absolute inset-0"
              initial={{ opacity: 0, x: direction * slide }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -direction * slide }}
              transition={{ duration, ease: "easeOut" }}
            >
              <Image
                src={img.src}
                alt={img.alt}
                fill
                sizes="100vw"
                priority
                draggable={false}
                className="object-contain"
              />
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Side arrows — desktop/tablet only; mobile uses swipe + bottom buttons. */}
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                prev();
              }}
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 z-10 hidden -translate-y-1/2 rounded-full border border-white/25 bg-ink/50 p-3 text-paper backdrop-blur transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-gold sm:block"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                next();
              }}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 z-10 hidden -translate-y-1/2 rounded-full border border-white/25 bg-ink/50 p-3 text-paper backdrop-blur transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-gold sm:block"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {/* Footer: caption + prev/next. */}
      <div
        className="shrink-0 px-4 pb-5 pt-2 sm:px-6"
        onClick={(e) => e.stopPropagation()}
      >
        <p
          title={img.caption}
          className="truncate text-center font-display text-xl italic text-paper sm:text-2xl"
        >
          {img.caption}
        </p>
        <div
          aria-hidden="true"
          className="mx-auto mt-2 h-px w-12 bg-gold/70"
        />
        {count > 1 && (
          <div className="mt-4 flex items-center justify-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                prev();
              }}
              aria-label="Previous photo"
              className={navButton}
            >
              <span className="inline-flex items-center gap-1">
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                PREV
              </span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                next();
              }}
              aria-label="Next photo"
              className={navButton}
            >
              <span className="inline-flex items-center gap-1">
                NEXT
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>
          </div>
        )}
        <p className="mt-3 text-center font-mono text-[0.6rem] tracking-[0.3em] text-paper/50 sm:hidden">
          SWIPE TO EXPLORE
        </p>
      </div>
    </motion.div>
  );
}
