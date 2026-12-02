// Složí obrázek prken (12 prken vedle sebe, navazuje nahoře i dole) z fotek modelů prken shora (tools/bl_topview.py,
// p1–p5.png v tools/_temp/planks/). Prkna srovná barvou a jasem k jednomu tónu s malým rozptylem, aby nevznikla šachovnice.
// node tools/plankAtlas.mjs
import sharp from 'sharp';

const DIR = 'tools/_temp/planks/';
const OUT = 'public/assets/nature/textures/planks_meshy.jpg';
const SIZE = 1024;
const SLOTS = 12;
const ALONG_STRETCH = 1.71;
const BAND = 415;
const FADE = 90;
const KEEP_TONE = 0.3;
const TONE = [156, 145, 123];
const MAX_SPREAD = 20;

const SOURCES = {
  p1: { span: [0.5, 0.96] },
  p2: { span: [0.04, 0.96] },
  p3top: { file: 'p3', span: [0.12, 0.9], run: 0 },
  p3bottom: { file: 'p3', span: [0.12, 0.9], run: 1 },
  p4: { span: [0.03, 0.97] },
  p5: { span: [0.03, 0.97] },
};

const COLUMNS = [
  ['p2', 0, 0.1], ['p4', 0.5, 0.05], ['p1', 0, 0.3], ['p3top', 0.5, 0.1], ['p5', 0, 0.6], ['p2', 1, 0.7],
  ['p1', 1, 0.6], ['p4', 0, 0.62], ['p3bottom', 0.5, 0.4], ['p5', 1, 0.2], ['p2', 0.5, 0.45], ['p4', 1, 0.3],
];

async function loadImage(name) {
  const { data, info } = await sharp(`${DIR}${name}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

function cleanRuns(image, x0, x1) {
  const runs = [];
  let start = -1;
  for (let y = 0; y <= image.height; y++) {
    let clean = y < image.height;
    for (let x = x0; clean && x < x1; x++) if (image.data[(y * image.width + x) * 4 + 3] < 255) clean = false;
    if (clean && start < 0) start = y;
    if (!clean && start >= 0) {
      if (y - start > 40) runs.push([start, y]);
      start = -1;
    }
  }
  return runs;
}

async function cropOf(key) {
  const def = SOURCES[key];
  const image = await loadImage(def.file || key);
  const x0 = Math.round(def.span[0] * image.width);
  const x1 = Math.round(def.span[1] * image.width);
  const runs = cleanRuns(image, x0, x1).sort((a, b) => a[0] - b[0]);
  const [r0, r1] = runs[def.run || 0];
  const inset = Math.round((r1 - r0) * 0.06);
  const top = r0 + inset;
  const height = r1 - r0 - inset * 2;
  return { image, x0, x1, top, height };
}

function sample(crop, along, across) {
  const { image } = crop;
  const x = Math.min(crop.x1 - 1, Math.max(crop.x0, Math.round(crop.x0 + along)));
  const y = Math.min(crop.top + crop.height - 1, Math.max(crop.top, Math.round(crop.top + across)));
  const i = (y * image.width + x) * 4;
  return [image.data[i], image.data[i + 1], image.data[i + 2]];
}

function buildColumn(crop, width, bandShift, startShift) {
  const band = Math.min(BAND, crop.height);
  const bandTop = (crop.height - band) * bandShift;
  const scale = width / band;
  const segment = (crop.x1 - crop.x0) * scale * ALONG_STRETCH;
  const long = SIZE + FADE;
  const strip = [];
  const pixelAt = (pos, col) => {
    const index = Math.floor(pos / (segment - FADE));
    const local = pos - index * (segment - FADE);
    const read = (t) => sample(crop, t / (scale * ALONG_STRETCH), bandTop + col / scale);
    const here = read(local);
    if (local < FADE && index > 0) {
      const prev = read(local + segment - FADE);
      const w = local / FADE;
      return here.map((v, k) => prev[k] * (1 - w) + v * w);
    }
    return here;
  };
  const offset = startShift * segment;
  for (let y = 0; y < long; y++) {
    const row = [];
    for (let x = 0; x < width; x++) row.push(pixelAt(y + offset, x));
    strip.push(row);
  }
  const out = [];
  for (let y = 0; y < SIZE; y++) {
    if (y >= FADE) {
      out.push(strip[y]);
      continue;
    }
    const w = y / FADE;
    out.push(strip[y].map((p, x) => p.map((v, k) => strip[y + SIZE][x][k] * (1 - w) + v * w)));
  }
  return out;
}

function settleTone(column) {
  const pixels = column.flat();
  const mean = [0, 1, 2].map((k) => pixels.reduce((sum, p) => sum + p[k], 0) / pixels.length);
  const lum = (p) => p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11;
  const meanLum = lum(mean);
  const spread = Math.sqrt(pixels.reduce((sum, p) => sum + (lum(p) - meanLum) ** 2, 0) / pixels.length);
  const contrast = Math.min(1, MAX_SPREAD / spread);
  const goal = mean.map((v, k) => TONE[k] + (v - TONE[k]) * KEEP_TONE);
  return column.map((row) => row.map((p) => p.map((v, k) => (v - mean[k]) * contrast + goal[k])));
}

const crops = {};
for (const key of Object.keys(SOURCES)) crops[key] = await cropOf(key);
const atlas = Buffer.alloc(SIZE * SIZE * 3);
for (let slot = 0; slot < SLOTS; slot++) {
  const left = Math.round((slot * SIZE) / SLOTS);
  const width = Math.round(((slot + 1) * SIZE) / SLOTS) - left;
  const [key, bandShift, startShift] = COLUMNS[slot];
  const column = settleTone(buildColumn(crops[key], width, bandShift, startShift));
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < width; x++) {
    const edge = Math.min(x, width - 1 - x);
    const shade = edge < 2 ? 0.45 : edge < 5 ? 0.8 : 1;
    const i = (y * SIZE + left + x) * 3;
    for (let k = 0; k < 3; k++) atlas[i + k] = Math.max(0, Math.min(255, Math.round(column[y][x][k] * shade)));
  }
}
await sharp(atlas, { raw: { width: SIZE, height: SIZE, channels: 3 } }).jpeg({ quality: 88 }).toFile(OUT);
console.log(`hotovo: ${OUT}`);
