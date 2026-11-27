"use client";

import { useEffect, useRef } from "react";

/**
 * Thin gold scroll-progress bar pinned to the top of the viewport.
 *
 * Written straight to the element's transform (scaleX) instead of React
 * state, so scrolling never triggers a re-render. The bar is a static
 * position indicator, not an animation, so it stays visible under
 * reduced motion — it simply follows the scroll position with no
 * transition or easing.
 */
export default function ScrollProgress() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = document.documentElement;
      const max = el.scrollHeight - el.clientHeight;
      const progress = max > 0 ? el.scrollTop / max : 0;
      bar.style.transform = `scaleX(${progress})`;
    };
    const requestUpdate = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    return () => {
      window.removeEventListener("scroll", requestUpdate);
      window.removeEventListener("resize", requestUpdate);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-0 top-0 z-[80] h-[3px] bg-transparent"
    >
      <div
        ref={barRef}
        style={{ transform: "scaleX(0)" }}
        className="h-full w-full origin-left bg-gold will-change-transform"
      />
    </div>
  );
}
