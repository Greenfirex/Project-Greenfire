// Složí obrázek kulatiny a kmínku (navazuje po délce i dokola) a k němu obrázek nerovností z fotek modelů shora
// (tools/bl_topview.py → tools/_temp/logs/log.png a pole.png). Dokola se skládají pruhy z různých míst po délce,
// vlákna dřeva tak běží dál a šev nevznikne. node tools/logTexture.mjs
import sharp from 'sharp';
import { createRng } from '../src/utils/rng.js';

const SIZE = 1024;
const FADE = 0.06;
const SEAM = 0.35;
const TONE = 88;
const KEEP_TONE = 0.35;
const BUMP = 2.2;
const GLARE = 1.45;

const LOGS = [
  { source: 'log', out: 'log_meshy', span: [0.03, 0.97], band: 0.55, pxPerMeter: 3000, grow: 2, tile: 1.2, seed: 7 },
  { source: 'pole', out: 'pole_meshy', span: [0.13, 0.86], band: 0.6, pxPerMeter: 3000, grow: 2, tile: 0.8, seed: 11 },
];

async function loadImage(name) {
  const { data, info } = await sharp(`tools/_temp/logs/${name}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

function opaqueRows(image, x0, x1) {
  const rows = [];
  for (let y = 0; y < image.height; y++) {
    let solid = true;
    for (let x = x0; solid && x < x1; x += 5) if (image.data[(y * image.width + x) * 4 + 3] < 255) solid = false;
    if (solid) rows.push(y);
  }
  return [rows[0], rows[rows.length - 1]];
}

function sampler(image) {
  return (x, y) => {
    const px = Math.max(0, Math.min(image.width - 2, x));
    const py = Math.max(0, Math.min(image.height - 2, y));
    const x0 = Math.floor(px);
    const y0 = Math.floor(py);
    const fx = px - x0;
    const fy = py - y0;
    const at = (xx, yy, k) => image.data[(yy * image.width + xx) * 4 + k];
    return [0, 1, 2].map((k) => at(x0, y0, k) * (1 - fx) * (1 - fy) + at(x0 + 1, y0, k) * fx * (1 - fy)
      + at(x0, y0 + 1, k) * (1 - fx) * fy + at(x0 + 1, y0 + 1, k) * fx * fy);
  };
}

const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, w) => a.map((value, k) => value * (1 - w) + b[k] * w);

async function build(cfg) {
  const image = await loadImage(cfg.source);
  const photo = sampler(image);
  const x0 = Math.round(cfg.span[0] * image.width);
  const x1 = Math.round(cfg.span[1] * image.width);
  const [r0, r1] = opaqueRows(image, x0, x1);
  const bandHeight = (r1 - r0) * cfg.band;
  const bandTop = (r0 + r1) / 2 - bandHeight / 2;
  const srcPerTex = (cfg.tile * cfg.pxPerMeter) / cfg.grow / SIZE;
  const stripTex = bandHeight / srcPerTex;
  const strips = Math.max(1, Math.round(SIZE / stripTex));
  const stripSize = SIZE / strips;
  const usable = x1 - x0;
  const along = SIZE * srcPerTex;
  const fade = SIZE * FADE;
  const seam = stripSize * SEAM;

  const loop = usable - fade * srcPerTex;
  const loopFade = fade * srcPerTex;
  const looped = (t, y) => {
    const at = ((t % loop) + loop) % loop;
    if (at >= loopFade) return photo(x0 + at, y);
    return mix(photo(x0 + at + loop, y), photo(x0 + at, y), smooth(at / loopFade));
  };
  const rng = createRng(cfg.seed);
  const picks = Array.from({ length: strips }, () => ({ start: rng() * loop, flip: rng() < 0.5, shift: (rng() - 0.5) * 0.3 }));
  const stripPixel = (index, u, w) => {
    const pick = picks[index % strips];
    const y = bandTop + Math.min(1, Math.max(0, w + pick.shift * (1 - cfg.band))) * bandHeight;
    const read = (t) => looped(pick.start + (pick.flip ? -t : t) * srcPerTex, y);
    if (u >= fade) return read(u);
    return mix(read(u + SIZE), read(u), smooth(u / fade));
  };

  const pixels = new Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    const index = Math.floor(y / stripSize);
    const inStrip = y - index * stripSize;
    const w = inStrip / stripSize;
    for (let x = 0; x < SIZE; x++) {
      let p = stripPixel(index, x, w);
      if (inStrip < seam) {
        const prev = (index - 1 + strips) % strips;
        const before = stripPixel(prev, x, (inStrip + stripSize) / stripSize * (stripSize / (stripSize + seam)));
        p = mix(before, p, smooth(inStrip / seam));
      }
      pixels[y * SIZE + x] = p;
    }
  }

  const lum = (p) => p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11;
  const mean = [0, 1, 2].map((k) => pixels.reduce((sum, p) => sum + p[k], 0) / pixels.length);
  const meanLum = lum(mean);
  const bright = meanLum * GLARE;
  for (let i = 0; i < pixels.length; i++) {
    const over = Math.min(1, Math.max(0, (lum(pixels[i]) - bright) / 25));
    if (over > 0) pixels[i] = mix(pixels[i], mean, over);
  }
  const goal = mean.map((value) => TONE + (value - meanLum) * KEEP_TONE);
  const gain = TONE / meanLum;
  const color = Buffer.alloc(SIZE * SIZE * 3);
  const height = new Float32Array(SIZE * SIZE);
  pixels.forEach((p, i) => {
    for (let k = 0; k < 3; k++) color[i * 3 + k] = Math.max(0, Math.min(255, Math.round((p[k] - mean[k]) * gain + goal[k])));
    height[i] = lum(p) / 255;
  });
  const blurred = await sharp(Buffer.from(height.map((v) => v * 255)), { raw: { width: SIZE, height: SIZE, channels: 1 } })
    .blur(1.2).raw().toBuffer();
  const h = (x, y) => blurred[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)] / 255;
  const normal = Buffer.alloc(SIZE * SIZE * 3);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const dx = (h(x + 1, y) - h(x - 1, y)) * BUMP;
    const dy = (h(x, y + 1) - h(x, y - 1)) * BUMP;
    const n = [-dx, dy, 1];
    const len = Math.hypot(...n);
    const i = (y * SIZE + x) * 3;
    for (let k = 0; k < 3; k++) normal[i + k] = Math.round((n[k] / len * 0.5 + 0.5) * 255);
  }
  const dir = 'public/assets/nature/textures/';
  await sharp(color, { raw: { width: SIZE, height: SIZE, channels: 3 } }).jpeg({ quality: 88 }).toFile(`${dir}${cfg.out}.jpg`);
  await sharp(normal, { raw: { width: SIZE, height: SIZE, channels: 3 } }).jpeg({ quality: 92 }).toFile(`${dir}${cfg.out}_normal.jpg`);
  console.log(`hotovo: ${cfg.out} (${strips} pruhů dokola, obrázek = ${cfg.tile} m kulatiny)`);
}

for (const cfg of LOGS) await build(cfg);
