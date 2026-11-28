"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildTextures, disposeTextures, type EnvelopeTextures } from "./textures";
import type { OpenPhase } from "../openingPhase";

/**
 * The envelope as a REAL Three.js object — separate meshes for the back
 * panel, left/right triangular side flaps, front pocket (bottom flap),
 * top opening flap, inner invitation card, and the metallic wax seal.
 *
 * `OpenPhase` is imported from the shared contract in `../openingPhase`
 * (orchestrator lane) — this file never defines ceremony state, it only
 * renders the pose for the phase it is given.
 */

const PHASE_ORDER: OpenPhase[] = [
  "idle",
  "seal-breaking",
  "seal-broken",
  "flap-open",
  "card-rising",
  "expanding",
  "done",
];

const phaseIndex = (p: OpenPhase): number => PHASE_ORDER.indexOf(p);

/** Envelope body, 8/5 aspect — the same proportions as the DOM envelope. */
const ENV_W = 3.2;
const ENV_H = 2.0;
/** Card inset: 5% sides, 4% top, 10% bottom — fully inside at rest. */
const CARD_W = ENV_W * 0.9;
const CARD_H = ENV_H * 0.86;
const CARD_REST_Y = -ENV_H / 2 + ENV_H * 0.1 + CARD_H / 2; // 0.06
const CARD_REST_Z = 0.012;
const SEAL_POS: [number, number, number] = [0, -0.08, 0.075];
const SEAL_R = 0.34;

const IVORY = "#f3ecdd";
const POCKET = "#f3ecdd";
const FLAP = "#f3ecdd";
const GOLD = "#c9a86a";
const GOLD_DARK = "#a98548";
/** Dark antique-gold rim/walls of the seal — darker than the face, so
    the blob reads as poured wax with a real edge, never a flat coin. */
const SEAL_SIDE = "#8a6527";

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

/** Smoothstep easing for wall-clock pose progress. */
function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

function makeCloud(
  count: number,
  spreadX: number,
  spreadY: number,
  spreadZ: number,
): Float32Array {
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
  if (!positions.current) positions.current = makeCloud(count, 9, 6, 3);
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

export function EnvelopeScene({
  phase,
  reduced,
  dustCount,
  onRevealReady,
}: {
  phase: OpenPhase;
  reduced: boolean;
  dustCount: number;
  /**
   * Fired ONCE, from inside useFrame, the first rendered frame in which
   * the card has fully risen out of the envelope AND finished expanding
   * toward the viewer. The orchestrator gates the overlay fade on this —
   * the overlay must not dissolve until a real presented frame shows
   * the whole card (Lane 2 fix for the tap-vanish bug: the old GSAP
   * clock faded the overlay at 2.55s while the damped scene was still
   * ~1.5s behind, so the card never visibly left the envelope).
   */
  onRevealReady?: () => void;
}) {
  const onRevealReadyRef = useRef(onRevealReady);
  onRevealReadyRef.current = onRevealReady;
  const revealFiredRef = useRef(false);
  const { viewport, size, invalidate, gl, scene, camera } = useThree();
  const invalidateRef = useRef(invalidate);
  invalidateRef.current = invalidate;

  // D2 — environment map, generated OFFLINE (no network, no CDN HDR):
  // RoomEnvironment + PMREMGenerator. High-metalness gold renders
  // near-black with no env map; with one it reflects bright champagne.
  // Set once per mount; the texture is disposed on unmount.
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    // 0.6 (was 1): a full-strength env map washed the pale paper flat
    // — the envelope read near-white at 390px. The warm directionals
    // below now do the modelling instead (Lane 2, H3).
    scene.environmentIntensity = 0.6;
    return () => {
      scene.environment = null;
      envTex.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  // Textures are built after mount (document canvas — client only) and
  // disposed on unmount. First frame renders with plain materials.
  const [textures, setTextures] = useState<EnvelopeTextures | null>(null);
  useEffect(() => {
    const t = buildTextures();
    setTextures(t);
    return () => disposeTextures(t);
  }, []);

  // frameloop "demand" (reduced motion) only renders on invalidate, so a
  // phase change must request a frame or the new pose never appears.
  useEffect(() => {
    invalidateRef.current();
  }, [phase, reduced]);

  const idx = phaseIndex(phase);

  // ---- Geometry (pure three math — safe to build during render) ----
  const pocketGeo = useMemo(() => {
    const shape = new THREE.Shape([
      new THREE.Vector2(-ENV_W / 2, ENV_H / 2),
      new THREE.Vector2(0, -0.04),
      new THREE.Vector2(ENV_W / 2, ENV_H / 2),
      new THREE.Vector2(ENV_W / 2, -ENV_H / 2),
      new THREE.Vector2(-ENV_W / 2, -ENV_H / 2),
    ]);
    return new THREE.ShapeGeometry(shape);
  }, []);
  const flapGeo = useMemo(() => {
    const shape = new THREE.Shape([
      new THREE.Vector2(-ENV_W / 2, ENV_H / 2),
      new THREE.Vector2(ENV_W / 2, ENV_H / 2),
      new THREE.Vector2(0, -0.12),
    ]);
    const geo = new THREE.ShapeGeometry(shape);
    // Hinge at the top edge: translate so the top edge is the local origin.
    geo.translate(0, -ENV_H / 2, 0);
    return geo;
  }, []);
  const sideLeftGeo = useMemo(() => {
    const shape = new THREE.Shape([
      new THREE.Vector2(-ENV_W / 2, ENV_H / 2),
      new THREE.Vector2(-ENV_W / 2, -ENV_H / 2),
      new THREE.Vector2(0.1, -0.04),
    ]);
    const geo = new THREE.ShapeGeometry(shape);
    geo.translate(ENV_W / 2, 0, 0); // hinge at the left edge
    return geo;
  }, []);
  const sideRightGeo = useMemo(() => {
    const shape = new THREE.Shape([
      new THREE.Vector2(ENV_W / 2, ENV_H / 2),
      new THREE.Vector2(ENV_W / 2, -ENV_H / 2),
      new THREE.Vector2(-0.1, -0.04),
    ]);
    const geo = new THREE.ShapeGeometry(shape);
    geo.translate(-ENV_W / 2, 0, 0); // hinge at the right edge
    return geo;
  }, []);
  const pocketEdges = useMemo(() => new THREE.EdgesGeometry(pocketGeo, 1), [pocketGeo]);
  const flapEdges = useMemo(() => new THREE.EdgesGeometry(flapGeo, 1), [flapGeo]);

  useEffect(() => {
    return () => {
      pocketGeo.dispose();
      flapGeo.dispose();
      sideLeftGeo.dispose();
      sideRightGeo.dispose();
      pocketEdges.dispose();
      flapEdges.dispose();
    };
  }, [pocketGeo, flapGeo, sideLeftGeo, sideRightGeo, pocketEdges, flapEdges]);

  // ---- Seal half materials (plain gold — the monogram fades first, like
  // the DOM WaxSeal, so letters never hang in mid-air on a half-seal) ----
  const halfMatsL = useMemo(() => {
    const mk = (color: string, roughness: number) =>
      new THREE.MeshStandardMaterial({
        color,
        metalness: 0.85,
        roughness,
        transparent: true,
        opacity: 0,
      });
    return [mk(SEAL_SIDE, 0.38), mk(GOLD, 0.32), mk(SEAL_SIDE, 0.42)];
  }, []);
  const halfMatsR = useMemo(() => {
    const mk = (color: string, roughness: number) =>
      new THREE.MeshStandardMaterial({
        color,
        metalness: 0.85,
        roughness,
        transparent: true,
        opacity: 0,
      });
    return [mk(SEAL_SIDE, 0.38), mk(GOLD, 0.32), mk(SEAL_SIDE, 0.42)];
  }, []);
  const crumbMats = useMemo(
    () =>
      [0, 1, 2].map(
        () =>
          new THREE.MeshStandardMaterial({
            color: GOLD_DARK,
            metalness: 0.85,
            roughness: 0.4,
            transparent: true,
            opacity: 0,
          }),
      ),
    [],
  );
  useEffect(() => {
    return () => {
      [...halfMatsL, ...halfMatsR, ...crumbMats].forEach((m) => m.dispose());
    };
  }, [halfMatsL, halfMatsR, crumbMats]);

  // ---- Responsive fit: the envelope fills the stage WIDTH (the DOM
  // envelope fills its own stage edge-to-edge, and the reference
  // envelope fills ~85% of the viewport). The old 0.52 height cap
  // bound first and shrank the envelope to ~170px at 390px wide.
  // The height cap is now only a 1% safety margin so the idle float
  // never clips the top/bottom edge. No hardcoded pixel sizes.
  // Math at 390px (stage 327.6x204.75, viewport 7.45x4.66 world):
  // width term 2.329, height term 2.306 -> fitScale 2.306 ->
  // envelope 324px wide (83% of viewport, 99% of stage). At 1280px
  // (stage 400x250) fitScale is the same 2.306 -> 396px, 99% of stage.
  const fitScale = useMemo(() => {
    const worldPerPixel = viewport.width / size.width;
    return Math.min(
      (size.width * worldPerPixel) / ENV_W,
      (viewport.height * 0.99) / ENV_H,
    );
  }, [viewport, size]);

  // ---- Refs ----
  const groupRef = useRef<THREE.Group>(null);
  const flapRef = useRef<THREE.Group>(null);
  const sideLRef = useRef<THREE.Group>(null);
  const sideRRef = useRef<THREE.Group>(null);
  const cardRef = useRef<THREE.Group>(null);
  const sealRef = useRef<THREE.Group>(null);
  const crackRef = useRef<THREE.Mesh>(null);
  const crackMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const halfLRef = useRef<THREE.Group>(null);
  const halfRRef = useRef<THREE.Group>(null);
  const crumbRefs = useRef<Array<THREE.Mesh | null>>([]);
  const sealLightRef = useRef<THREE.PointLight>(null);

  // Wall-clock stamps for the first frame each ceremony stage is
  // reached. Poses are pure functions of (clock now − stamp), so a
  // frame that arrives 900ms late lands on the pose for its wall time
  // instead of advancing only the 50ms the old clamped damp allowed —
  // the scene can no longer fall a second behind the GSAP phase clock.
  // Phases only move forward (idle → … → done), so stamps never move.
  const phaseTimes = useRef<{
    sealBroken: number | null;
    flapOpen: number | null;
    cardRising: number | null;
    expanding: number | null;
  }>({ sealBroken: null, flapOpen: null, cardRising: null, expanding: null });

  // The seal photograph: the user's own seal image
  // (public/images/opening/wax-seal.png — white background removed to
  // transparency, "M&E" baked into the centre circle). Loaded as a
  // texture and carried on a plain plane — the PNG itself has the
  // wavy hand-poured edge, and its transparent corners show nothing,
  // so the seal is never a square. Same file the DOM WaxSeal renders,
  // so both paths look identical. Disposed on unmount.
  const [sealTex, setSealTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    const tex = new THREE.TextureLoader().load("/images/opening/wax-seal.png");
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    // No mipmaps: the 1211px texture is minified onto a ~72px plane, so
    // the default LinearMipmapLinear chain reads the letters from a
    // ~76px mip level and blurs the fine "M&E" strokes. Sampling the
    // full-res texture directly (LinearFilter) keeps the engraved
    // monogram as sharp as the DOM <img> downscale. Safe here: the
    // seal is static at rest and gone 0.55s after it starts breaking,
    // so there is no sustained minified motion to shimmer.
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    setSealTex(tex);
    return () => {
      tex.dispose();
      setSealTex(null);
    };
  }, []);

  // WALL-CLOCK POSES (Lane 2 fix): every phase-driven degree of
  // freedom is an eased function of the wall time since its stage
  // began — never a damped crawl. The old THREE.MathUtils.damp with
  // dt clamped to 0.05 advanced at most 50ms of animation per frame,
  // so whenever real frame gaps ran 100–900ms the scene fell ~1–1.5s
  // behind the GSAP phase clock while the overlay still faded at
  // 2.55s — the card never visibly left the envelope. A late frame
  // now lands on the correct pose for its wall time, and the reveal
  // callback below only fires on a frame that actually rendered the
  // finished pose, which is what the overlay fade waits for.
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const times = phaseTimes.current;
    if (idx >= 2 && times.sealBroken === null) times.sealBroken = t;
    if (idx >= 3 && times.flapOpen === null) times.flapOpen = t;
    if (idx >= 4 && times.cardRising === null) times.cardRising = t;
    if (idx >= 5 && times.expanding === null) times.expanding = t;
    // A skip jumps straight to "done": stamp every stage at once so
    // the poses animate from the same instant instead of from zero.
    if (idx >= 6) {
      if (times.sealBroken === null) times.sealBroken = t;
      if (times.flapOpen === null) times.flapOpen = t;
      if (times.cardRising === null) times.cardRising = t;
      if (times.expanding === null) times.expanding = t;
    }

    // Eased progress per stage (durations mirror the old damp
    // convergence: flap 0.9s, card rise 1.0s, expand 0.7s). Reduced
    // motion snaps straight to the end pose of each reached stage.
    const prog = (stamp: number | null, dur: number, reached: boolean): number => {
      if (reduced && reached) return 1;
      if (stamp === null) return 0;
      return easeInOutCubic(clamp01((t - stamp) / dur));
    };
    const flapP = prog(times.flapOpen, 0.9, idx >= 3);
    const riseP = prog(times.cardRising, 1.0, idx >= 4);
    const expandP = prog(times.expanding, 0.7, idx >= 5);

    // Seal pulse while breaking (added on top of the base scale).
    const pulse =
      phase === "seal-breaking" && !reduced ? Math.sin(t * 16) * 0.03 : 0;
    const sealScale = phase === "seal-breaking" ? 1.08 : 1;

    if (groupRef.current) {
      groupRef.current.position.y =
        phase === "idle" && !reduced ? Math.sin(t * 0.8) * 0.05 : 0;
      groupRef.current.rotation.y =
        phase === "idle" && !reduced ? Math.sin(t * 0.3) * 0.02 : 0;
    }
    if (flapRef.current) flapRef.current.rotation.x = -Math.PI * 0.98 * flapP;
    if (sideLRef.current) sideLRef.current.rotation.y = -0.55 * flapP;
    if (sideRRef.current) sideRRef.current.rotation.y = 0.55 * flapP;
    if (cardRef.current) {
      // Seal Round-2 — the card is NEVER visible behind the pocket:
      // while the flap opens (0.6–1.5s) the pocket's V-notch uncovers
      // the card's text while it still sits tucked behind the pocket
      // (z 0.012 < pocket 0.02), slicing "TOGETHER WITH THEIR
      // FAMILIES" / "Maher & Elara" mid-glyph — the exact composition
      // of the user's complaint, caught again in round-1 QA. So the
      // card stays hidden until the rise starts (idx >= 4), and from
      // its first visible frame it sits IN FRONT of the pocket (z 0.05
      // > pocket 0.02 / flap 0.035); the 0.038 jump toward the camera
      // is <1% of apparent size, invisible. The flap gate keeps a
      // skip (all stages stamped at once) from flashing the card over
      // the still-closed flap while the overlay fades.
      //
      // SEAL ROUND-3 — the card NEVER leaves the frame (user verdict
      // 2026-11-28 07:54 PKT, on his phone: "card upar chala jata ha,
      // kuch nazar nahi ata"). Root cause, proven by frustum
      // projection (camera [0, 0.15, 6.4], fov 40, fitScale 2.306):
      // the old rise lifted the card centre to local y 1.56 (world
      // 3.60) while the visible top at the card's depth is ~2.16 —
      // "MAHER & ELARA" sat at NDC y +1.89, the whole card off-screen
      // from rise-end on; the old expand (z 1.05, scale 1.5) then
      // magnified it to 2.1x the viewport, so the only visible patch
      // was blank cream. The envelope already fills 99% of the canvas
      // height, so NO up-rise can ever fit whole: the card still
      // rises +1.5, but the CAMERA follows it — dolly back + tilt up
      // to the card's centre — so the rise stays framed, whole and
      // readable at every step (projection-verified: worst |NDC|
      // <= 0.94, text <= 0.56, across rise 0→1 and expand 0→1). The
      // centre eases back down during the expand so the finished card
      // sits centred in the frame (scale 1.08, z 0.65 — the old 1.5 /
      // 1.05 threw it 2.1x past the frame). At rest (riseP =
      // expandP = 0) the camera is exactly the Canvas default (z 6.4,
      // looking at the origin), so the rest framing is unchanged.
      const cardOut = idx >= 4 && flapP >= 0.85;
      cardRef.current.visible = cardOut;
      cardRef.current.position.y = CARD_REST_Y + 1.5 * riseP - 0.36 * expandP;
      cardRef.current.position.z = cardOut
        ? 0.05 + 0.3 * riseP + 0.3 * expandP
        : CARD_REST_Z;
      cardRef.current.rotation.x = 0.14 * riseP;
      cardRef.current.scale.setScalar(1 + 0.08 * expandP);
    }

    // Camera follows the rising card (same eased progress as the poses
    // above): dolly back + tilt up to the card's centre while it
    // rises, ease back down as it settles centred. Driven by riseP /
    // expandP, so a late frame lands on the correct framing for its
    // wall time, exactly like the poses.
    camera.position.z = 6.4 + 1.2 * riseP + 0.6 * expandP;
    camera.lookAt(0, 3.45 * riseP - 0.68 * expandP, 0);

    // The card is FULLY revealed on this rendered frame: risen out of
    // the envelope and finished expanding toward the viewer. Tell the
    // orchestrator once — it fades the overlay only after this.
    if (
      !revealFiredRef.current &&
      idx >= 5 &&
      riseP >= 1 &&
      expandP >= 1
    ) {
      revealFiredRef.current = true;
      onRevealReadyRef.current?.();
    }

    // Whole seal: visible only while intact / breaking; halves take over.
    const sealWholeVisible = idx < 2;
    if (sealRef.current) {
      sealRef.current.visible = sealWholeVisible;
      sealRef.current.scale.setScalar(Math.max(0.01, sealScale + pulse));
    }
    // Crack line: visible while the seal is breaking, gone once broken.
    if (crackRef.current) {
      const crackVisible = phase === "seal-breaking";
      crackRef.current.visible = crackVisible;
      if (crackMatRef.current) crackMatRef.current.opacity = crackVisible ? 0.9 : 0;
    }

    // Seal halves: tumble away and fade, timed from the break itself
    // (not from the current phase, which advances 0.15s later and
    // used to make them pop out of existence mid-tumble).
    const sinceBroken =
      times.sealBroken === null ? -1 : t - times.sealBroken;
    const halfProgress =
      reduced && idx >= 2 ? 1 : sinceBroken < 0 ? 0 : clamp01(sinceBroken / 0.55);
    const halfOpacity =
      reduced && idx >= 2
        ? 0
        : sinceBroken < 0
          ? 0
          : Math.max(0, 1 - clamp01((sinceBroken - 0.45) / 0.45));
    const halfVisible = halfProgress > 0 && halfOpacity > 0.01;
    for (const [g, mats, dir] of [
      [halfLRef, halfMatsL, -1],
      [halfRRef, halfMatsR, 1],
    ] as const) {
      const grp = g.current;
      if (!grp) continue;
      grp.visible = halfVisible;
      grp.position.set(
        SEAL_POS[0] + dir * 0.5 * halfProgress,
        SEAL_POS[1] - 0.32 * halfProgress,
        SEAL_POS[2] + 0.18 * halfProgress,
      );
      grp.rotation.set(0.5 * halfProgress, 0, dir * -0.85 * halfProgress);
      for (const m of mats) m.opacity = halfOpacity;
    }

    // Wax crumbs: chip off the crack line, drop and fade.
    const crumbProgress =
      reduced && idx >= 2 ? 1 : sinceBroken < 0 ? 0 : clamp01(sinceBroken / 0.6);
    const crumbOpacity =
      reduced && idx >= 2
        ? 0
        : sinceBroken < 0
          ? 0
          : Math.max(0, 0.95 * (1 - clamp01((sinceBroken - 0.3) / 0.6)));
    crumbRefs.current.forEach((crumb, i) => {
      if (!crumb) return;
      const base = CRUMBS[i];
      crumb.visible = crumbProgress > 0 && crumbOpacity > 0.01;
      crumb.position.set(
        base.x + base.dx * crumbProgress,
        base.y - 0.55 * crumbProgress,
        base.z,
      );
      crumb.rotation.z = base.spin * crumbProgress;
      crumbMats[i].opacity = crumbOpacity;
    });

    // Slowly shifting specular highlight on the seal while idle.
    if (sealLightRef.current) {
      if (reduced) {
        sealLightRef.current.position.set(1.2, 1.6, 2.5);
      } else {
        sealLightRef.current.position.set(
          Math.sin(t * 0.5) * 2.2,
          1.4 + Math.sin(t * 0.33) * 0.5,
          2.5,
        );
      }
    }
  });

  return (
    <>
      <ambientLight intensity={0.8} />
      {/* Warm champagne key + a low raking light from the left so the
          embossed relief catches light instead of washing flat. Key
          2.0 (was 1.6): with the env map turned down (H3) the gold
          trim and relief need the directional to read. */}
      <directionalLight position={[3.5, 5, 4]} intensity={2.0} color="#ffe6b3" />
      <directionalLight position={[-5, 0.6, 2.2]} intensity={0.55} color="#ffdf9e" />
      <directionalLight position={[-4, 1.5, 3]} intensity={0.35} color="#ffe9c9" />
      <pointLight
        ref={sealLightRef}
        position={[1.2, 1.6, 2.5]}
        intensity={0.6}
        color="#ffd98a"
        distance={8}
      />

      {/* Warm glow halo + dust behind the envelope. The halo is a soft
          radial-gradient texture whose alpha reaches 0 well inside the
          plane, so it has NO hard rim (the old flat circle's edge read
          as a framing outline). (The ambient gold rings were deleted —
          with no env map they rendered as dark ellipses slashing
          across the envelope and card.) */}
      {textures && (
        <mesh position={[0, 0, -1.5]}>
          <planeGeometry args={[8.4, 8.4]} />
          <meshBasicMaterial map={textures.glow} transparent depthWrite={false} />
        </mesh>
      )}
      <Dust count={dustCount} reduced={reduced} />

      {/* Cheap soft floor shadow (static gradient plane, no per-frame cost). */}
      {textures && (
        <mesh
          position={[0, -1.08 * fitScale - 0.06, -0.4]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[fitScale, fitScale, 1]}
        >
          <planeGeometry args={[4.6, 1.5]} />
          <meshBasicMaterial
            map={textures.shadow}
            transparent
            opacity={0.85}
            depthWrite={false}
          />
        </mesh>
      )}

      <group ref={groupRef} scale={fitScale}>
        {/* Back panel */}
        <mesh position={[0, 0, -0.02]}>
          <planeGeometry args={[ENV_W, ENV_H]} />
          <meshStandardMaterial
            color={IVORY}
            roughness={0.85}
            metalness={0}
            map={textures?.paperColor}
            bumpMap={textures?.paperBump}
            bumpScale={0.015}
          />
        </mesh>

        {/* Side flaps — folded in behind the pocket when closed; they swing
            outward around their outer vertical edge when the flap opens. */}
        <group ref={sideLRef} position={[-ENV_W / 2, 0, 0]}>
          <mesh geometry={sideLeftGeo}>
            <meshStandardMaterial
              color={IVORY}
              roughness={0.85}
              metalness={0}
              map={textures?.paperColor}
              bumpMap={textures?.paperBump}
              bumpScale={0.012}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
        <group ref={sideRRef} position={[ENV_W / 2, 0, 0]}>
          <mesh geometry={sideRightGeo}>
            <meshStandardMaterial
              color={IVORY}
              roughness={0.85}
              metalness={0}
              map={textures?.paperColor}
              bumpMap={textures?.paperBump}
              bumpScale={0.012}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>

        {/* THE CARD — fully tucked inside at rest: top edge (0.92) below the
            envelope top (1.0), covered by the pocket (z 0.02) and the closed
            flap (z 0.035). It only leaves the envelope after the tap. */}
        <group ref={cardRef} position={[0, CARD_REST_Y, CARD_REST_Z]}>
          <mesh>
            <planeGeometry args={[CARD_W, CARD_H]} />
            <meshStandardMaterial
              color="#fffefc"
              roughness={0.8}
              metalness={0}
              map={textures?.cardFace}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Card back — plain ivory so the reverse never shows a mirror. */}
          <mesh position={[0, 0, -0.006]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[CARD_W, CARD_H]} />
            <meshStandardMaterial color="#fffefc" roughness={0.85} metalness={0} />
          </mesh>
        </group>

        {/* Front pocket (bottom flap) + thin gold trim along its V edge.
            The face texture carries the gold trim and fold lines in
            colour, with a high-contrast bump map for real relief
            under the raking light. (SEAL ROUND-3: palmette + corner
            sprigs removed from the face texture — no fern/weed.) */}
        <mesh geometry={pocketGeo} position={[0, 0, 0.02]}>
          <meshStandardMaterial
            color={POCKET}
            roughness={0.85}
            metalness={0}
            map={textures?.faceColorPocket}
            bumpMap={textures?.faceBumpPocket}
            bumpScale={0.08}
          />
        </mesh>
        <lineSegments geometry={pocketEdges} position={[0, 0, 0.021]}>
          <lineBasicMaterial color={GOLD} transparent opacity={0.85} />
        </lineSegments>

        {/* Top opening flap — rotates backward around its top edge. */}
        <group ref={flapRef} position={[0, ENV_H / 2, 0.035]}>
          <mesh geometry={flapGeo}>
            <meshStandardMaterial
              color={FLAP}
              roughness={0.85}
              metalness={0}
              map={textures?.faceColorFlap}
              bumpMap={textures?.faceBumpFlap}
              bumpScale={0.08}
              side={THREE.DoubleSide}
            />
          </mesh>
          <lineSegments geometry={flapEdges}>
            <lineBasicMaterial color={GOLD} transparent opacity={0.9} />
          </lineSegments>
        </group>

        {/* Wax seal — whole while intact/breaking. A plain plane
            carrying the user's seal photograph (transparent PNG, so
            the wavy poured edge is the silhouette — never a square).
            0.74 wide matches the old blob's ~0.74 diameter, i.e.
            ~23% of the 3.2-wide envelope. UNLIT (MeshBasicMaterial,
            toneMapped={false}): the PNG already carries its own baked
            shading and the engraved dark monogram (#4a3410, Noto Serif
            Display Black 185pt + stroke, Seal Round 3 — the Round-2
            #8a6d2f Bold bake measured only 1.65:1 against the gold
            centre and read faint at 390px on both paths; the new face
            is 3.96:1) — a lit
            MeshStandardMaterial under the ambient 0.8 + key 2.0 +
            env map washed the monogram pale champagne-on-gold and
            unreadable at 390px (Seal Round 2). Unlit + untone-mapped
            reproduces the texture exactly as authored, i.e. identical
            to the DOM <img> path, and no scene light can wash it out. */}
        <group ref={sealRef} position={SEAL_POS}>
          {sealTex && (
            <mesh>
              <planeGeometry args={[0.74, 0.745]} />
              <meshBasicMaterial map={sealTex} transparent toneMapped={false} />
            </mesh>
          )}
          {/* Crack line — invisible until the seal starts breaking. */}
          <mesh ref={crackRef} position={[0, 0, 0.052]} rotation={[0, 0, 0.06]}>
            <planeGeometry args={[0.014, 0.6]} />
            <meshBasicMaterial
              ref={crackMatRef}
              color="#6e5222"
              transparent
              opacity={0}
              depthWrite={false}
            />
          </mesh>
        </group>

        {/* Seal halves — plain gold, appear only while the seal splits. */}
        <group ref={halfLRef} position={SEAL_POS} visible={false}>
          <mesh
            rotation={[Math.PI / 2, 0, 0]}
            material={halfMatsL}
          >
            <cylinderGeometry args={[SEAL_R, SEAL_R * 1.06, 0.07, 32, 1, false, Math.PI, Math.PI]} />
          </mesh>
        </group>
        <group ref={halfRRef} position={SEAL_POS} visible={false}>
          <mesh
            rotation={[Math.PI / 2, 0, 0]}
            material={halfMatsR}
          >
            <cylinderGeometry args={[SEAL_R, SEAL_R * 1.06, 0.07, 32, 1, false, 0, Math.PI]} />
          </mesh>
        </group>

        {/* Wax crumbs along the crack line. */}
        {CRUMBS.map((c, i) => (
          <mesh
            key={`${c.x}-${c.y}`}
            ref={(m) => {
              crumbRefs.current[i] = m;
            }}
            position={[c.x, c.y, c.z]}
            material={crumbMats[i]}
            visible={false}
          >
            <icosahedronGeometry args={[0.028, 0]} />
          </mesh>
        ))}
      </group>
    </>
  );
}

/** Wax crumbs: rest position on the crack line + tumble direction. */
const CRUMBS: Array<{ x: number; y: number; z: number; dx: number; spin: number }> = [
  { x: -0.05, y: -0.26, z: 0.1, dx: -0.16, spin: -1.4 },
  { x: 0.05, y: -0.12, z: 0.1, dx: 0.18, spin: 1.2 },
  { x: -0.01, y: -0.38, z: 0.1, dx: -0.1, spin: 0.9 },
];
