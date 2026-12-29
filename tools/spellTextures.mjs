// Vyrobí malované obrázky útočných kouzel do public/assets/effects: snímky blesku, jiskření, ožehlou stopu, povrch ledu a jinovatku.
// Spuštění z kořene projektu: node tools/spellTextures.mjs. Stejné číslo SEED dá vždy stejné obrázky.
import sharp from 'sharp';

const OUT = 'public/assets/effects/';
const SEED = 41;

let state = SEED;
const rnd = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const spread = (size) => (rnd() - 0.5) * 2 * size;
const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

function jagged(from, to, sway, rounds, rough = 0.52) {
  let points = [from, to];
  let shift = sway;
  for (let round = 0; round < rounds; round += 1) {
    points = points.flatMap((a, i) => {
      const b = points[i + 1];
      if (!b) return [a];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const off = spread(shift);
      const t = 0.5 + spread(0.16);
      return [a, [a[0] + (b[0] - a[0]) * t - ((b[1] - a[1]) / length) * off, a[1] + (b[1] - a[1]) * t + ((b[0] - a[0]) / length) * off]];
    });
    shift *= rough;
  }
  return points;
}

function field(width, height) {
  return { width, height, core: new Float32Array(width * height), glow: new Float32Array(width * height) };
}

function strike(canvas, points, { thick, bright, glow, taper = false }) {
  const { width, height, core, glow: haze } = canvas;
  const reach = Math.ceil(glow * 3.2);
  const near = new Float32Array(width * height).fill(1e9);
  const fade = new Float32Array(width * height);
  for (let i = 0; i < points.length - 1; i += 1) {
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1];
    const share = taper ? 1 - i / (points.length - 1) : 1;
    const dx = bx - ax;
    const dy = by - ay;
    const long = dx * dx + dy * dy || 1;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by) - reach)); y < Math.min(height, Math.max(ay, by) + reach); y += 1) {
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - reach)); x < Math.min(width, Math.max(ax, bx) + reach); x += 1) {
        const t = clamp(((x - ax) * dx + (y - ay) * dy) / long);
        const d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
        const at = y * width + x;
        if (d < near[at]) { near[at] = d; fade[at] = share; }
      }
    }
  }
  for (let at = 0; at < near.length; at += 1) {
    const d = near[at];
    if (d > reach) continue;
    const share = fade[at];
    core[at] = Math.max(core[at], bright * Math.sqrt(share) * Math.exp(-((d / (thick * (0.35 + 0.65 * share))) ** 2)));
    haze[at] += bright * share * (0.6 * Math.exp(-((d / glow) ** 2)) + 0.4 * Math.exp(-((d / (glow * 0.35)) ** 2)));
  }
}

function electric({ width, height, core, glow }, mask = () => 1) {
  const out = Buffer.alloc(width * height * 4);
  for (let at = 0; at < core.length; at += 1) {
    const x = at % width;
    const y = Math.floor(at / width);
    const hold = mask(x, y);
    const c = clamp(core[at] * 1.25);
    const g = clamp(glow[at] * 0.8);
    const alpha = clamp(c + (1 - c) * g * 0.72) * hold;
    const warm = smooth(0.15, 0.85, g);
    const tint = [40 + 60 * warm, 70 + 125 * warm, 255];
    for (let k = 0; k < 3; k += 1) out[at * 4 + k] = tint[k] + (255 - tint[k]) * c;
    out[at * 4 + 3] = 255 * alpha;
  }
  return sharp(out, { raw: { width, height, channels: 4 } });
}

async function boltFrames() {
  const [width, height, frames] = [1024, 128, 8];
  const layers = [];
  for (let frame = 0; frame < frames; frame += 1) {
    const canvas = field(width, height);
    const mid = height / 2;
    const trunk = jagged([0, mid], [width, mid], 14, 7, 0.6);
    strike(canvas, trunk, { thick: 2.6, bright: 1, glow: 13 });
    for (let extra = 0; extra < 2; extra += 1) {
      const a = Math.floor(trunk.length * (0.08 + rnd() * 0.5));
      const b = Math.min(trunk.length - 2, a + Math.floor(trunk.length * (0.15 + rnd() * 0.25)));
      strike(canvas, jagged(trunk[a], trunk[b], 13, 5), { thick: 1.3, bright: 0.6, glow: 6 });
    }
    for (let twig = 0; twig < 5; twig += 1) {
      const root = trunk[Math.floor(trunk.length * (0.06 + rnd() * 0.8))];
      const side = rnd() < 0.5 ? -1 : 1;
      const tip = [root[0] + 35 + rnd() * 75, clampTo(root[1] + side * (14 + rnd() * 26), 10, height - 10)];
      strike(canvas, jagged(root, tip, 7, 4), { thick: 1.4, bright: 0.65, glow: 6, taper: true });
    }
    const edge = (x, y) => smooth(0, 10, y) * smooth(0, 10, height - 1 - y);
    layers.push({ input: await electric(canvas, edge).png().toBuffer(), left: 0, top: frame * height });
  }
  await sharp({ create: { width, height: height * frames, channels: 4, background: { r: 60, g: 110, b: 255, alpha: 0 } } })
    .composite(layers).png({ compressionLevel: 9 }).toFile(`${OUT}lightning_bolt.png`);
}

function clampTo(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

async function sparkFrames() {
  const [size, frames] = [256, 4];
  const layers = [];
  for (let frame = 0; frame < frames; frame += 1) {
    const canvas = field(size, size);
    const mid = size / 2;
    const arms = 9;
    for (let arm = 0; arm < arms; arm += 1) {
      const turn = ((arm + spread(0.4)) / arms) * Math.PI * 2;
      const reach = 45 + rnd() * 62;
      const tip = [mid + Math.cos(turn) * reach, mid + Math.sin(turn) * reach];
      const path = jagged([mid, mid], tip, 15, 5);
      strike(canvas, path, { thick: 2.3, bright: 0.9, glow: 8, taper: true });
      const root = path[Math.floor(path.length * 0.45)];
      const bend = turn + (rnd() < 0.5 ? -0.8 : 0.8);
      strike(canvas, jagged(root, [root[0] + Math.cos(bend) * 28, root[1] + Math.sin(bend) * 28], 6, 4), { thick: 1.4, bright: 0.6, glow: 5, taper: true });
    }
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const d = Math.hypot(x - mid, y - mid);
        canvas.core[y * size + x] += 1.1 * Math.exp(-((d / 11) ** 2));
        canvas.glow[y * size + x] += 0.75 * Math.exp(-((d / 38) ** 2));
      }
    }
    const edge = (x, y) => 1 - smooth(mid * 0.86, mid * 0.99, Math.hypot(x - mid, y - mid));
    layers.push({ input: await electric(canvas, edge).png().toBuffer(), left: frame * size, top: 0 });
  }
  await sharp({ create: { width: size * frames, height: size, channels: 4, background: { r: 60, g: 110, b: 255, alpha: 0 } } })
    .composite(layers).png({ compressionLevel: 9 }).toFile(`${OUT}lightning_spark.png`);
}

function noiseMap(cells) {
  const grid = Float32Array.from({ length: cells * cells }, rnd);
  return (u, v) => {
    const x = ((u % 1) + 1) % 1 * cells;
    const y = ((v % 1) + 1) % 1 * cells;
    const [x0, y0] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [smooth(0, 1, x - x0), smooth(0, 1, y - y0)];
    const g = (a, b) => grid[(b % cells) * cells + (a % cells)];
    return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy;
  };
}

async function scorch() {
  const size = 256;
  const canvas = field(size, size);
  const mid = size / 2;
  for (let arm = 0; arm < 13; arm += 1) {
    const turn = ((arm + spread(0.45)) / 13) * Math.PI * 2;
    const reach = 60 + rnd() * 58;
    strike(canvas, jagged([mid, mid], [mid + Math.cos(turn) * reach, mid + Math.sin(turn) * reach], 14, 5), { thick: 3.4, bright: 0.8, glow: 8, taper: true });
  }
  const noise = noiseMap(24);
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const at = y * size + x;
      const d = Math.hypot(x - mid, y - mid) / mid;
      const soot = Math.exp(-((d / 0.36) ** 2)) * (0.65 + 0.5 * noise(x / size, y / size));
      const alpha = clamp(soot + canvas.core[at] * 0.7 + canvas.glow[at] * 0.22) * (1 - smooth(0.82, 0.98, d));
      out.set([24, 18, 15, 215 * alpha], at * 4);
    }
  }
  await sharp(out, { raw: { width: size, height: size, channels: 4 } }).png({ compressionLevel: 9 }).toFile(`${OUT}scorch.png`);
}

async function iceSurface() {
  const size = 256;
  const seeds = Array.from({ length: 15 }, () => [rnd() * size, rnd() * size, rnd()]);
  const wide = noiseMap(5);
  const fine = noiseMap(40);
  const out = Buffer.alloc(size * size * 3);
  const deep = [38, 112, 186];
  const pale = [188, 232, 250];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const v = y / size;
      const px = x + (wide(u + 0.3, v) - 0.5) * 34;
      const py = (y + (wide(u, v + 0.6) - 0.5) * 34) * 0.55;
      const near = seeds.map(([sx, sy, tone]) => {
        const dx = Math.abs(px - sx);
        const dy = Math.abs(py - sy * 0.55);
        return [Math.hypot(Math.min(dx, size - dx), Math.min(dy, size * 0.55 - dy)), tone];
      }).sort((a, b) => a[0] - b[0]);
      const gap = near[1][0] - near[0][0];
      const crack = Math.exp(-((gap / 1.5) ** 2)) * 0.95 + Math.exp(-((gap / 7) ** 2)) * 0.3;
      const body = clamp(0.2 + near[0][1] * 0.38 + (wide(u, v) - 0.5) * 0.5);
      const frost = (fine(u, v) - 0.5) * 0.12;
      const light = clamp(crack + frost);
      for (let k = 0; k < 3; k += 1) {
        const base = deep[k] + (pale[k] - deep[k]) * body;
        out[(y * size + x) * 3 + k] = base + (255 - base) * light;
      }
    }
  }
  await sharp(out, { raw: { width: size, height: size, channels: 3 } }).jpeg({ quality: 90 }).toFile(`${OUT}ice_surface.jpg`);
}

async function frost() {
  const size = 512;
  const canvas = field(size, size);
  const mid = size / 2;
  const fern = (from, turn, length, depth) => {
    const tip = [from[0] + Math.cos(turn) * length, from[1] + Math.sin(turn) * length];
    const path = jagged(from, tip, length * 0.05, 4);
    strike(canvas, path, { thick: depth ? 1.5 : 2.6, bright: depth ? 0.6 : 0.85, glow: depth ? 4 : 8, taper: true });
    if (depth >= 2) return;
    for (let step = 2; step < path.length - 1; step += depth ? 3 : 1) {
      const share = 1 - step / path.length;
      for (const side of [-1, 1]) fern(path[step], turn + side * (0.85 + spread(0.15)), length * 0.36 * share + 5, depth + 1);
    }
  };
  for (let arm = 0; arm < 11; arm += 1) fern([mid, mid], ((arm + spread(0.3)) / 11) * Math.PI * 2, 130 + rnd() * 95, 0);
  const noise = noiseMap(20);
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const at = y * size + x;
      const d = Math.hypot(x - mid, y - mid) / mid;
      const sheet = (1 - smooth(0.25, 0.8, d + (noise(x / size, y / size) - 0.5) * 0.35)) * 0.55;
      const vein = clamp(canvas.core[at] + canvas.glow[at] * 0.16);
      const alpha = clamp(sheet + vein * 0.8) * (1 - smooth(0.85, 0.99, d));
      out.set([165 + 85 * vein, 214 + 38 * vein, 244 + 11 * vein, 150 * alpha], at * 4);
    }
  }
  await sharp(out, { raw: { width: size, height: size, channels: 4 } }).png({ compressionLevel: 9 }).toFile(`${OUT}frost.png`);
}

await boltFrames();
await sparkFrames();
await scorch();
await iceSurface();
await frost();
