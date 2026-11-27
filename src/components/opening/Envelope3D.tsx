"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Ambient 3D scene behind the envelope: slowly rotating champagne-gold
 * rings, a field of drifting gold dust, soft bokeh and a warm glow disc.
 * Purely decorative — the opening works fully without it (CSS-3D envelope
 * + SVG wax seal), and this component renders nothing when WebGL is
 * unavailable or its context is lost.
 *
 * Mobile / battery discipline:
 *  - DPR capped at 1.5, `powerPreference: "low-power"`, fewer dust points
 *    on narrow screens.
 *  - The render loop pauses when the tab is hidden or the scene scrolls
 *    off-screen (IntersectionObserver + visibilitychange), and resumes
 *    automatically.
 *  - prefers-reduced-motion renders one static frame (frameloop "demand",
 *    no rotation) instead of continuous motion.
 *  - `pointer-events-none` so the canvas can never swallow the tap that
 *    opens the invitation.
 */

function Rings({ reduced }: { reduced: boolean }) {
  const g1 = useRef<THREE.Group>(null);
  const g2 = useRef<THREE.Group>(null);
  const g3 = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (reduced) return;
    const t = state.clock.elapsedTime;
    if (g1.current) {
      g1.current.rotation.x = Math.sin(t * 0.18) * 0.35;
      g1.current.rotation.y = t * 0.12;
    }
    if (g2.current) {
      g2.current.rotation.x = Math.cos(t * 0.14) * 0.3;
      g2.current.rotation.y = -t * 0.09;
    }
    if (g3.current) {
      g3.current.rotation.z = t * 0.05;
      g3.current.rotation.x = 0.5 + Math.sin(t * 0.1) * 0.12;
    }
  });
  return (
    <>
      <group ref={g1}>
        <mesh>
          <torusGeometry args={[2.4, 0.012, 16, 120]} />
          <meshStandardMaterial color="#b69a70" metalness={0.9} roughness={0.25} />
        </mesh>
      </group>
      <group ref={g2}>
        <mesh>
          <torusGeometry args={[3.1, 0.008, 16, 120]} />
          <meshStandardMaterial color="#c9a86a" metalness={0.85} roughness={0.3} />
        </mesh>
      </group>
      <group ref={g3} rotation={[0.5, 0.4, 0]}>
        <mesh>
          <torusGeometry args={[1.7, 0.006, 12, 100]} />
          <meshStandardMaterial color="#d9c29a" metalness={0.9} roughness={0.2} />
        </mesh>
      </group>
    </>
  );
}

function makeCloud(count: number, spreadX: number, spreadY: number, spreadZ: number): Float32Array {
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = (Math.random() - 0.5) * spreadX;
    arr[i * 3 + 1] = (Math.random() - 0.5) * spreadY;
    arr[i * 3 + 2] = (Math.random() - 0.5) * spreadZ;
  }
  return arr;
}

function Dust({ count, reduced }: { count: number; reduced: boolean }) {
  const ref = useRef<THREE.Points>(null);
  const positions = useRef<Float32Array | null>(null);
  if (!positions.current) {
    positions.current = makeCloud(count, 9, 6, 3);
  }
  const positionArray = positions.current;
  useFrame((state) => {
    if (reduced || !ref.current) return;
    ref.current.rotation.y = state.clock.elapsedTime * 0.02;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positionArray, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.035} color="#b69a70" transparent opacity={0.7} sizeAttenuation />
    </points>
  );
}

/** A few larger, softer gold specks for depth — slow counter-drift. */
function Bokeh({ reduced }: { reduced: boolean }) {
  const ref = useRef<THREE.Points>(null);
  const positions = useRef<Float32Array | null>(null);
  if (!positions.current) {
    positions.current = makeCloud(24, 8, 5, 2.5);
  }
  const positionArray = positions.current;
  useFrame((state) => {
    if (reduced || !ref.current) return;
    ref.current.rotation.y = -state.clock.elapsedTime * 0.012;
    ref.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.05) * 0.06;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positionArray, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.14}
        color="#d9c29a"
        transparent
        opacity={0.22}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  );
}

function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export default function Envelope3D() {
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
    const applyMotion = () => setReduced(mq.matches);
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
      className="pointer-events-none absolute inset-0 opacity-70"
    >
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 7], fov: 45 }}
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
        <ambientLight intensity={0.7} />
        <directionalLight position={[4, 6, 4]} intensity={1.4} />
        {/* Warm glow disc behind the rings. */}
        <mesh position={[0, 0, -1.5]}>
          <circleGeometry args={[4.2, 48]} />
          <meshBasicMaterial color="#c9a86a" transparent opacity={0.08} depthWrite={false} />
        </mesh>
        <Rings reduced={reduced} />
        <Dust count={dustCount} reduced={reduced} />
        <Bokeh reduced={reduced} />
      </Canvas>
    </div>
  );
}
