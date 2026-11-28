import * as THREE from "three";
import { wedding } from "@/config/wedding";

/**
 * Procedural canvas textures for the 3D envelope — everything is drawn
 * in code (noise, fibres, serif type, gold gradients). No image files,
 * and the design reference is never used as a texture.
 *
 * All textures are built client-side (document.createElement("canvas"))
 * and must be disposed on unmount via disposeTextures().
 */

export type EnvelopeTextures = {
  /** Ivory paper colour map (noise + fibres), sRGB. */
  paperColor: THREE.CanvasTexture;
  /** Paper grain bump map, linear. */
  paperBump: THREE.CanvasTexture;
  /** Bump map fitted to the top-flap triangle UVs (shape coords). */
  paperBumpFlap: THREE.CanvasTexture;
  /** Bump map fitted to the front-pocket UVs (shape coords). */
  paperBumpPocket: THREE.CanvasTexture;
  /** Envelope face colour map: warm champagne + gold trim, palmette,
      corner sprigs and gold fold lines, sRGB. */
  faceColor: THREE.CanvasTexture;
  /** Envelope face bump map: high-contrast ridges/grooves, linear. */
  faceBump: THREE.CanvasTexture;
  /** Face colour/bump fitted to the top-flap triangle UVs. */
  faceColorFlap: THREE.CanvasTexture;
  faceBumpFlap: THREE.CanvasTexture;
  /** Face colour/bump fitted to the front-pocket UVs. */
  faceColorPocket: THREE.CanvasTexture;
  faceBumpPocket: THREE.CanvasTexture;
  /** Invitation card face: gold border + names + date, sRGB. */
  cardFace: THREE.CanvasTexture;
  /** Wax-seal face: champagne-gold radial + "M&E" monogram, sRGB. */
  sealFace: THREE.CanvasTexture;
  /** Seal face fitted to the extruded blob's shape-coord UVs. */
  sealFaceFitted: THREE.CanvasTexture;
  /** Soft elliptical floor shadow, sRGB. */
  shadow: THREE.CanvasTexture;
  /** Soft radial gold halo behind the envelope — alpha fades to 0 at
      the edge, so it has no visible rim, sRGB. */
  glow: THREE.CanvasTexture;
};

function makeCanvas(
  w: number,
  h: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return { canvas, ctx };
}

function toTexture(canvas: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** Speckle noise + short paper fibres. */
function grain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  count: number,
  alpha: number,
): void {
  for (let i = 0; i < count; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const light = Math.random() > 0.5;
    ctx.fillStyle = light
      ? `rgba(255,255,255,${alpha})`
      : `rgba(120,100,60,${alpha})`;
    ctx.fillRect(x, y, 1.4, 1.4);
  }
  // A few longer fibres for a laid-paper feel.
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 42; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const len = 6 + Math.random() * 18;
    const ang = Math.random() * Math.PI;
    ctx.strokeStyle = `rgba(170,150,110,${alpha * 0.9})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
}

/**
 * A thin-line floral sprig: curved stem, small leaves, tiny berries.
 * Drawn in `stroke`/`fill` greys so it reads as an embossed (raised)
 * motif on a bump map, or as a gold line on a colour map.
 */
function drawSprig(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  mirror: boolean,
  stroke: string,
  fill: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(mirror ? -scale : scale, scale);
  ctx.strokeStyle = stroke;
  ctx.fillStyle = fill;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  // Stem — a gentle S-curve rising upward.
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(16, -34, 6, -76);
  ctx.quadraticCurveTo(0, -104, 12, -128);
  ctx.stroke();
  // Leaves along the stem — larger, pointed bezier leaflets in pairs,
  // so the sprig reads clearly even at 390px.
  const leaves: Array<[number, number, number, number]> = [
    [-2, -16, -30, -36],
    [8, -32, 34, -50],
    [4, -56, -28, -76],
    [8, -78, 32, -98],
    [8, -100, -16, -118],
    [10, -116, 26, -132],
  ];
  for (const [lx, ly, tx, ty] of leaves) {
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.quadraticCurveTo((lx + tx) / 2 + 8, (ly + ty) / 2 - 10, tx, ty);
    ctx.quadraticCurveTo((lx + tx) / 2 - 6, (ly + ty) / 2 + 6, lx, ly);
    ctx.fill();
  }
  // Berries — tiny dots near the tip.
  for (const [bx, by, br] of [
    [12, -128, 4],
    [21, -118, 3.2],
    [2, -138, 3],
    [26, -104, 2.6],
  ] as Array<[number, number, number]>) {
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** One pointed leaf, base at the origin, tip pointing up (-y). */
function drawLeaf(
  ctx: CanvasRenderingContext2D,
  len: number,
  wid: number,
  fill: string,
  stroke: string,
): void {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(wid, -len * 0.35, wid * 0.7, -len * 0.75, 0, -len);
  ctx.bezierCurveTo(-wid * 0.7, -len * 0.75, -wid, -len * 0.35, 0, 0);
  ctx.fillStyle = fill;
  ctx.fill();
  // Centre vein.
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -3);
  ctx.lineTo(0, -len + 3);
  ctx.stroke();
}

/**
 * One feathery frond: a curved stem with paired leaflets shrinking
 * toward the tip, plus a terminal leaf. `angle` is the lean from
 * vertical (radians, + = right); the stem bends outward as it rises.
 */
function drawFrond(
  ctx: CanvasRenderingContext2D,
  angle: number,
  len: number,
  leaflets: number,
  fill: string,
  stroke: string,
): void {
  ctx.save();
  ctx.rotate(angle);
  // Curved stem: control point bows outward (+x) as it rises.
  const cx = len * 0.22;
  const cy = -len * 0.55;
  const tipX = len * 0.14;
  const tipY = -len;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(cx, cy, tipX, tipY);
  ctx.stroke();
  // Leaflet pairs sampled along the quadratic stem.
  for (let i = 0; i < leaflets; i++) {
    const t = 0.22 + (0.68 * i) / Math.max(1, leaflets - 1);
    const mt = 1 - t;
    const px = mt * mt * 0 + 2 * mt * t * cx + t * t * tipX;
    const py = mt * mt * 0 + 2 * mt * t * cy + t * t * tipY;
    // Tangent angle of the stem at t.
    const dx = 2 * mt * (cx - 0) + 2 * t * (tipX - cx);
    const dy = 2 * mt * (cy - 0) + 2 * t * (tipY - cy);
    const tang = Math.atan2(dy, dx) + Math.PI / 2; // stem "up" direction
    const size = len * 0.24 * (1 - t * 0.45);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(tang + side * 0.95);
      drawLeaf(ctx, size, size * 0.42, fill, stroke);
      ctx.restore();
    }
  }
  // Terminal leaf at the tip, pointing along the stem.
  const tdx = 2 * (tipX - cx);
  const tdy = 2 * (tipY - cy);
  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.rotate(Math.atan2(tdy, tdx) + Math.PI / 2);
  drawLeaf(ctx, len * 0.22, len * 0.09, fill, stroke);
  ctx.restore();
  ctx.restore();
}

/**
 * Central palmette motif (like the reference's flap emboss): an ORNATE
 * symmetric fan — a central stem with five layered, feathery fronds
 * (curved bezier stems, paired leaflets each), mirrored left/right,
 * small scroll curls at the base and a bud at the top. No straight rays.
 * The fan is WIDE rather than tall (outer fronds lean out at 1.3 rad)
 * and `squashY` (< 1) shortens it vertically, so a large motif fits
 * the flap above the seal instead of hiding behind it.
 */
function drawPalmette(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  stroke: string,
  fill: string,
  squashY = 1,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale * squashY);
  ctx.strokeStyle = stroke;
  ctx.fillStyle = fill;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  // Base scroll curls (volutes) left + right, spread wide.
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(s * 36, -10, 13, 0, Math.PI * 1.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s * 36, -10, 6, 0, Math.PI * 1.4);
    ctx.stroke();
  }
  // Central stem.
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.quadraticCurveTo(2, -52, 0, -108);
  ctx.stroke();
  // Five fronds: centre + two mirrored pairs, wide-leaning outward.
  drawFrond(ctx, 0, 108, 7, fill, stroke);
  drawFrond(ctx, 0.7, 100, 6, fill, stroke);
  drawFrond(ctx, -0.7, 100, 6, fill, stroke);
  drawFrond(ctx, 1.3, 80, 5, fill, stroke);
  drawFrond(ctx, -1.3, 80, 5, fill, stroke);
  // Top bud.
  ctx.save();
  ctx.translate(0, -112);
  drawLeaf(ctx, 20, 8, fill, stroke);
  ctx.restore();
  // Berries tucked between the fronds at the base.
  for (const [bx, by] of [
    [-20, -24],
    [20, -24],
    [-32, -42],
    [32, -42],
  ] as Array<[number, number]>) {
    ctx.beginPath();
    ctx.arc(bx, by, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function buildPaperColor(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  // #eee1c6 (was #f3ecdd): a touch deeper/warmer, so the 3D envelope
  // reads as rich champagne like the DOM envelope instead of
  // near-white at 390px (Lane 2, H3). The card face stays #fffefc,
  // so the rising card still reads brighter than its envelope.
  ctx.fillStyle = "#eee1c6";
  ctx.fillRect(0, 0, 256, 256);
  grain(ctx, 256, 256, 2400, 0.05);
  return toTexture(canvas, true);
}

function buildPaperBump(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 320);
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, 512, 320);
  // Fine grain — lighter and darker specks around mid-grey.
  for (let i = 0; i < 5200; i++) {
    const v = 118 + Math.floor(Math.random() * 22);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 320, 1.5, 1.5);
  }
  // Thin double border, slightly raised (matches the gold-trim look).
  ctx.strokeStyle = "#9a9a9a";
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 512 - 28, 320 - 28);
  ctx.strokeStyle = "#8e8e8e";
  ctx.lineWidth = 1;
  ctx.strokeRect(22, 22, 512 - 44, 320 - 44);
  // Corner sprigs (raised, light grey) + central palmette.
  drawSprig(ctx, 64, 296, 0.85, false, "#c2c2c2", "#d8d8d8");
  drawSprig(ctx, 448, 296, 0.85, true, "#c2c2c2", "#d8d8d8");
  drawPalmette(ctx, 256, 132, 0.8, "#b0b0b0", "#d8d8d8");
  return toTexture(canvas, false);
}

/**
 * The envelope face: gold edge trim, gold fold lines along the pocket V,
 * a central palmette and corner sprigs — drawn once in colour (gold line
 * art on warm champagne, so the motifs read even in flat frontal light)
 * and once as a high-contrast bump map (near-white ridges + dark grooves
 * on mid-grey, so raking light catches real relief). Canvas 1024×640
 * matches the 3.2×2.0 envelope aspect; `fitted()` maps it onto the
 * flap/pocket shape UVs. Layout in canvas px (y down): palmette origin
 * (512, 250), drawn wide (scale 2.3, squashY 0.72) so the fan clears
 * the seal and spans ~38% of the envelope width; sprigs at (118/906,
 * 584), scale 2.0, land on the pocket's lower corners; the V apex
 * (512, 333) is the pocket fold.
 */
function drawEnvelopeFace(
  ctx: CanvasRenderingContext2D,
  mode: "color" | "bump",
): void {
  const W = 1024;
  const H = 640;
  const trim = mode === "color" ? "#a98548" : "#e8e8e8";
  const trimSoft = mode === "color" ? "#c9a86a" : "#d8d8d8";
  // D3: deeper gold line-work so motifs stay legible on the lighter
  // ivory paper; bump keeps near-white ridges on mid-grey.
  const motifStroke = mode === "color" ? "#a07c3e" : "#4d4d4d";
  const motifFill = mode === "color" ? "#c9a86a" : "#f0f0f0";

  if (mode === "bump") {
    // Dark grooves first, light ridges on top — the offset pair is what
    // makes a bump map read as relief instead of a flat tint.
    ctx.strokeStyle = "#565656";
    ctx.lineWidth = 7;
    ctx.strokeRect(22, 22, W - 44, H - 44);
    ctx.lineWidth = 3;
    ctx.strokeRect(37, 37, W - 74, H - 74);
  }
  // Double gold border.
  ctx.strokeStyle = trim;
  ctx.lineWidth = 5;
  ctx.strokeRect(20, 20, W - 40, H - 40);
  ctx.strokeStyle = trimSoft;
  ctx.lineWidth = 2;
  ctx.strokeRect(34, 34, W - 68, H - 68);
  // Gold fold lines along the pocket V (top corners → centre apex).
  ctx.strokeStyle = mode === "color" ? "#c9a86a" : "#e2e2e2";
  ctx.lineWidth = mode === "color" ? 4 : 6;
  ctx.beginPath();
  ctx.moveTo(26, 26);
  ctx.lineTo(512, 333);
  ctx.moveTo(998, 26);
  ctx.lineTo(512, 333);
  ctx.stroke();
  // Central palmette (sits on the flap, fully clear of the seal) +
  // corner sprigs (on the pocket, larger so they read at 390px).
  drawPalmette(ctx, 512, 250, 2.3, motifStroke, motifFill, 0.72);
  drawSprig(ctx, 118, 584, 2.0, false, motifStroke, motifFill);
  drawSprig(ctx, 906, 584, 2.0, true, motifStroke, motifFill);
}

function buildEnvelopeFaceColor(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(1024, 640);
  // D3: ivory #eee1c6 like the paper (was #f3ecdd — read washed-out
  // against the DOM envelope; Lane 2, H3), not a tan wash.
  ctx.fillStyle = "#eee1c6";
  ctx.fillRect(0, 0, 1024, 640);
  grain(ctx, 1024, 640, 2600, 0.04);
  drawEnvelopeFace(ctx, "color");
  return toTexture(canvas, true);
}

function buildEnvelopeFaceBump(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(1024, 640);
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, 1024, 640);
  for (let i = 0; i < 6000; i++) {
    const v = 118 + Math.floor(Math.random() * 22);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 1024, Math.random() * 640, 1.5, 1.5);
  }
  drawEnvelopeFace(ctx, "bump");
  return toTexture(canvas, false);
}

/** A clone of `tex` fitted to shape-geometry UVs (raw x/y coords). */
function fitted(
  tex: THREE.CanvasTexture,
  w: number,
  h: number,
): THREE.CanvasTexture {
  const clone = tex.clone();
  clone.repeat.set(1 / w, 1 / h);
  clone.offset.set(0.5, 0.5);
  clone.needsUpdate = true;
  return clone;
}

function buildCardFace(): THREE.CanvasTexture {
  const W = 1024;
  const H = 640;
  const { canvas, ctx } = makeCanvas(W, H);
  ctx.fillStyle = "#fffefc";
  ctx.fillRect(0, 0, W, H);
  grain(ctx, W, H, 2600, 0.04);
  // Double gold border.
  ctx.strokeStyle = "#c9a86a";
  ctx.lineWidth = 4;
  ctx.strokeRect(26, 26, W - 52, H - 52);
  ctx.strokeStyle = "rgba(201,168,106,0.65)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(42, 42, W - 84, H - 84);
  // Corner sprigs, faint gold.
  drawSprig(ctx, 92, 560, 0.55, false, "#c9a86a", "#d9c29a");
  drawSprig(ctx, W - 92, 560, 0.55, true, "#c9a86a", "#d9c29a");
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#6b5a3a";
  const setSpacing = (px: number) => {
    (ctx as unknown as { letterSpacing: string }).letterSpacing = `${px}px`;
  };
  // Eyebrow.
  ctx.font = "500 30px Georgia, 'Times New Roman', serif";
  setSpacing(9);
  ctx.fillText("TOGETHER WITH THEIR FAMILIES", W / 2, 150);
  // Names.
  ctx.fillStyle = "#24221f";
  ctx.font = "600 96px Georgia, 'Times New Roman', serif";
  setSpacing(2);
  ctx.fillText(wedding.couple.names.toUpperCase(), W / 2, 288);
  // Gold rule with a diamond.
  ctx.strokeStyle = "#c9a86a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 150, 392);
  ctx.lineTo(W / 2 - 22, 392);
  ctx.moveTo(W / 2 + 22, 392);
  ctx.lineTo(W / 2 + 150, 392);
  ctx.stroke();
  ctx.fillStyle = "#c9a86a";
  ctx.save();
  ctx.translate(W / 2, 392);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-7, -7, 14, 14);
  ctx.restore();
  // Date.
  ctx.fillStyle = "#6b5a3a";
  ctx.font = "500 34px Georgia, 'Times New Roman', serif";
  setSpacing(8);
  ctx.fillText(wedding.date.display, W / 2, 468);
  setSpacing(0);
  return toTexture(canvas, true);
}

function buildSealFace(): THREE.CanvasTexture {
  const S = 256;
  const { canvas, ctx } = makeCanvas(S, S);
  // Monogram from the config monogram ("M & E") with spaces removed —
  // never `initials` ("ME"): the ampersand must survive on the seal.
  const sealText = wedding.couple.monogram.replace(/\s+/g, "");
  // Champagne-gold radial, light at upper-left like poured wax.
  // Brightened throughout (D2): the old stops sank to dark bronze
  // once lit; the monogram must read bright gold-on-gold.
  const g = ctx.createRadialGradient(96, 78, 8, 128, 128, 128);
  g.addColorStop(0, "#f8eec9");
  g.addColorStop(0.35, "#eed9a0");
  g.addColorStop(0.62, "#ddc184");
  g.addColorStop(0.85, "#c9a86a");
  g.addColorStop(1, "#a98548");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  // Embossed inner rings.
  ctx.strokeStyle = "rgba(242,227,188,0.85)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(128, 128, 102, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(122,90,30,0.4)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.stroke();
  // Monogram — deep shadow copy (emboss depth) then lit copy.
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "600 76px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = "rgba(122,90,30,0.55)";
  ctx.fillText(sealText, 131, 134);
  ctx.fillStyle = "#fffbe8";
  ctx.fillText(sealText, 128, 130);
  // Tiny sprig beside the monogram.
  drawSprig(ctx, 198, 170, 0.26, false, "#8a6a2a", "#a98548");
  return toTexture(canvas, true);
}

/** Soft radial gold halo: warm at the centre, alpha 0 at the edge, so
    the glow has no hard rim at all (a flat disc's edge read as a
    framing outline). Canvas is transparent outside the gradient. */
function buildGlow(): THREE.CanvasTexture {
  const S = 256;
  const { canvas, ctx } = makeCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
  g.addColorStop(0, "rgba(201,168,106,0.20)");
  g.addColorStop(0.45, "rgba(201,168,106,0.10)");
  g.addColorStop(0.75, "rgba(201,168,106,0.03)");
  g.addColorStop(1, "rgba(201,168,106,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return toTexture(canvas, true);
}

function buildShadow(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 128);
  const g = ctx.createRadialGradient(128, 64, 4, 128, 64, 120);
  g.addColorStop(0, "rgba(58,44,20,0.55)");
  g.addColorStop(0.55, "rgba(58,44,20,0.22)");
  g.addColorStop(1, "rgba(58,44,20,0)");
  ctx.fillStyle = g;
  // Ellipse: scale the radial gradient by drawing it squashed.
  ctx.save();
  ctx.translate(128, 64);
  ctx.scale(1, 0.5);
  ctx.translate(-128, -128);
  ctx.fillRect(0, 0, 256, 256);
  ctx.restore();
  return toTexture(canvas, true);
}

export function buildTextures(): EnvelopeTextures {
  const paperColor = buildPaperColor();
  const paperBump = buildPaperBump();
  const faceColor = buildEnvelopeFaceColor();
  const faceBump = buildEnvelopeFaceBump();
  const sealFace = buildSealFace();
  return {
    paperColor,
    paperBump,
    paperBumpFlap: fitted(paperBump, 3.2, 2.0),
    paperBumpPocket: fitted(paperBump, 3.2, 2.0),
    faceColor,
    faceBump,
    faceColorFlap: fitted(faceColor, 3.2, 2.0),
    faceBumpFlap: fitted(faceBump, 3.2, 2.0),
    faceColorPocket: fitted(faceColor, 3.2, 2.0),
    faceBumpPocket: fitted(faceBump, 3.2, 2.0),
    cardFace: buildCardFace(),
    sealFace,
    sealFaceFitted: fitted(sealFace, 0.86, 0.86),
    shadow: buildShadow(),
    glow: buildGlow(),
  };
}

export function disposeTextures(t: EnvelopeTextures): void {
  (Object.values(t) as THREE.CanvasTexture[]).forEach((tex) => tex.dispose());
}
