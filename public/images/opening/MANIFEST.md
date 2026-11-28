# Opening Images — Manifest

Fresh AI-generated images for the wedding website opening (The Wedding Experience).
All images are photographic, warm champagne / ivory palette matching the reference
(cream envelope, gold trim, pale arches, white roses, warm golden light, pale marble).
**No text, letters, words or monograms appear in any image** — all text is rendered
by code. The reference PNG itself was never copied into the site.

## Files

### 1. `bg-hall.jpg` — 1920×1280, 346 KB
- **Prompt:** "Photorealistic luxury wedding hall interior background, wide landscape orientation. Soft-focus champagne and ivory palace hall with pale classical arches, warm golden sunlight streaming through tall windows, pale marble floor with soft reflections, white roses and gypsophila floral arrangements blurred at the edges, dreamy airy atmosphere, mostly light tones, gentle haze, elegant and serene. No people, no text, no letters, no monograms, no furniture in the center — the center is a clean soft light backdrop."
- **Use:** Full-screen background layer behind the opening (envelope + headings) on desktop / landscape screens. Center is deliberately clean and bright so code-rendered text stays readable.

### 2. `bg-hall-portrait.jpg` — 1152×2048, 350 KB
- **Prompt:** "Photorealistic luxury wedding hall interior background, tall portrait orientation for a mobile phone screen. Soft-focus champagne and ivory palace hall with pale classical arches rising above, warm golden sunlight streaming down, pale marble floor at the bottom, white roses and gypsophila floral arrangements blurred along the left and right edges, dreamy airy atmosphere, mostly light tones, gentle haze, elegant and serene. No people, no text, no letters, no monograms — the center is a clean soft light backdrop."
- **Use:** Full-screen background layer behind the opening on mobile (390px — the primary target). Same scene and palette as `bg-hall.jpg`, reframed portrait.

### 3. `florals-side.jpg` — 1600×1600, 623 KB
- **Prompt:** "Photorealistic dense floral arrangement of white and ivory roses, soft eucalyptus leaves and delicate white gypsophila baby's breath, photographed against a plain very light ivory cream background, soft warm golden light, elegant luxury wedding florals, lush and full, filling the frame edge to edge with flowers. No text, no letters, no vase, no people."
- **Use:** Floral edge layer — place at the bottom / side edges of the opening (e.g. lower corners flanking the envelope), cropped or masked as needed. Saved as JPG (not PNG) because it has no transparency and the ivory background blends with the page.
- **Note:** The arrangement fills the frame; use `object-fit: cover` / cropping or a soft mask so only the desired edge of florals shows.

### 4. `filigree-corner.jpg` — 1920×1280, 210 KB
- **Prompt:** "A single fine delicate gold filigree corner ornament, thin elegant hand-drawn linework, symmetrical scrollwork with tiny leaves and a small flower, in muted antique gold, placed in one corner only on a plain very light ivory cream background, lots of empty space, refined luxury wedding stationery style, clean crisp lines. No text, no letters, no monograms."
- **Use:** Corner ornament — place in a corner of the opening frame (top-left as generated; flip/rotate via CSS for other corners). Saved as JPG (not PNG) because the ornament sits on a plain ivory background and needs no transparency; the ivory blends with the page background.
- **Note:** The ornament occupies only the top-left corner; the rest of the frame is empty ivory — crop to the corner region when placing, or overlay with `mix-blend-mode: multiply` on an ivory surface.

## QC
- All four images visually inspected after generation: no garbled text, no people, no clashing palette. No regeneration was needed.
- Total size of the set: ~1.5 MB.
