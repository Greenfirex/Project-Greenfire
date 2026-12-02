// Složí obrázek lana (navazuje dokola i po délce) z fotky rovného lana shora (tools/bl_topview.py → tools/_temp/rope/rope.png).
// Prameny lana běží šikmo dokola, takže řádky kolem obvodu se berou z pruhu uprostřed fotky posunuté po šikmině pramenů.
// node tools/ropeTexture.mjs
import sharp from 'sharp';

const SOURCE = 'tools/_temp/rope/rope.png';
const OUT = 'public/assets/nature/textures/rope_meshy.jpg';
const SIZE = 256;
const STRAND = 241;
const STRANDS_ALONG = 2;
const STRANDS_AROUND = 5;
const START = 1800;
const FADE = 0.12;
const TONE = 200;
const KEEP_TONE = 0.25;

const { data, info } = await sharp(SOURCE).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const opaque = [];
for (let y = 0; y < info.height; y++) {
  let solid = true;
  for (let x = 300; solid && x < info.width - 300; x += 7) if (data[(y * info.width + x) * 4 + 3] < 255) solid = false;
  if (solid) opaque.push(y);
}
const center = (opaque[0] + opaque[opaque.length - 1]) / 2;
const span = STRAND * STRANDS_ALONG;
const slope = (STRAND * STRANDS_AROUND) / span;
const swing = span / 16;

function photo(x, y) {
  const px = Math.max(0, Math.min(info.width - 2, x));
  const py = Math.max(0, Math.min(info.height - 2, y));
  const x0 = Math.floor(px);
  const y0 = Math.floor(py);
  const fx = px - x0;
  const fy = py - y0;
  const at = (xx, yy, k) => data[(yy * info.width + xx) * 4 + k];
  return [0, 1, 2].map((k) => at(x0, y0, k) * (1 - fx) * (1 - fy) + at(x0 + 1, y0, k) * fx * (1 - fy)
    + at(x0, y0 + 1, k) * (1 - fx) * fy + at(x0 + 1, y0 + 1, k) * fx * fy);
}

function zigzag(v) {
  const t = (((v / swing) % 4) + 4) % 4;
  return (t < 1 ? t : t < 3 ? 2 - t : t - 4) * swing;
}

function raw(u, v) {
  const row = zigzag(v);
  return photo(START + u + slope * (row - v), center + row);
}

const fade = span * FADE;
function tiled(u, v) {
  const wu = u < fade ? u / fade : 1;
  const wv = v < fade ? v / fade : 1;
  const mix = (a, b, w) => a.map((value, k) => b[k] * (1 - w) + value * w);
  const top = mix(raw(u, v), raw(u + span, v), wu);
  const wrap = mix(raw(u, v + span), raw(u + span, v + span), wu);
  return mix(top, wrap, wv);
}

const pixels = [];
for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) pixels.push(tiled((x / SIZE) * span, (y / SIZE) * span));
const lum = (p) => p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11;
const mean = [0, 1, 2].map((k) => pixels.reduce((sum, p) => sum + p[k], 0) / pixels.length);
const meanLum = lum(mean);
const goal = mean.map((value) => TONE + (value - meanLum) * KEEP_TONE);
const gain = TONE / meanLum;
const out = Buffer.alloc(SIZE * SIZE * 3);
pixels.forEach((p, i) => {
  for (let k = 0; k < 3; k++) out[i * 3 + k] = Math.max(0, Math.min(255, Math.round((p[k] - mean[k]) * gain + goal[k])));
});
await sharp(out, { raw: { width: SIZE, height: SIZE, channels: 3 } }).jpeg({ quality: 90 }).toFile(OUT);
console.log(`hotovo: ${OUT} (jeden obrázek = ${span} px fotky po délce i dokola)`);
