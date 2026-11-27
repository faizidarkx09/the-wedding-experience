"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import {
  prefersReducedMotion,
  webglAvailable,
  type OpenPhase,
} from "./openingPhase";
import { EnvelopeScene } from "./three/EnvelopeScene";

/**
 * The 3D invitation envelope — a REAL Three.js / React Three Fiber
 * object (separate meshes: back panel, side flaps, front pocket, top
 * flap, inner card, metallic wax seal), driven by the ceremony `phase`
 * from the orchestrator. This component owns no ceremony state: it only
 * renders the pose for the phase it is given.
 *
 * Visual direction (from the design reference, procedural only): warm
 * champagne/ivory paper, gold trim, metallic champagne-gold "M&E" wax
 * seal, embossed floral details. No image from the reference is used
 * anywhere — every texture is drawn on canvas in code.
 *
 * WebGL unavailable or context lost → renders nothing; the orchestrator
 * falls back to the CSS-3D envelope.
 *
 * Mobile / battery discipline:
 *  - DPR capped at 1.5, `powerPreference: "low-power"`.
 *  - The render loop pauses when the tab is hidden or the scene scrolls
 *    off-screen (IntersectionObserver + visibilitychange), and resumes
 *    automatically.
 *  - prefers-reduced-motion renders one static frame per phase
 *    (frameloop "demand", poses snap to their end state).
 *  - `pointer-events-none` so the canvas can never swallow the tap that
 *    opens the invitation.
 *  - Geometry is minimal: flat ShapeGeometry panels, one 48-segment
 *    seal cylinder, two 32-segment half-cylinders, 3 tiny crumbs.
 */

export default function Envelope3D({ phase = "idle" }: { phase?: OpenPhase }) {
  const [ok, setOk] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [offscreen, setOffscreen] = useState(false);
  const paused = tabHidden || offscreen;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [dustCount] = useState(() =>
    typeof window !== "undefined" && window.innerWidth < 640 ? 56 : 90,
  );

  useEffect(() => {
    setOk(webglAvailable());
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const applyMotion = () => setReduced(mq.matches || prefersReducedMotion());
    applyMotion();
    mq.addEventListener("change", applyMotion);

    // Pause the loop when the tab is hidden, resume when it returns.
    const onVisibility = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);

    // Pause the loop when the scene is off-screen.
    let observer: IntersectionObserver | null = null;
    if (wrapRef.current && "IntersectionObserver" in window) {
      observer = new IntersectionObserver(([entry]) => {
        setOffscreen(!entry?.isIntersecting);
      });
      observer.observe(wrapRef.current);
    }

    return () => {
      mq.removeEventListener("change", applyMotion);
      document.removeEventListener("visibilitychange", onVisibility);
      observer?.disconnect();
    };
  }, []);

  if (!ok) return null;
  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
    >
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.15, 6.4], fov: 40 }}
        gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
        frameloop={reduced ? "demand" : paused ? "never" : "always"}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0);
          // If the GPU context is lost, unmount the scene rather than
          // leaving a frozen or black canvas over the opening.
          gl.domElement.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
            setOk(false);
          });
        }}
      >
        <EnvelopeScene phase={phase} reduced={reduced} dustCount={dustCount} />
      </Canvas>
    </div>
  );
}
