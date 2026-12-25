// Zdivo z jednotlivých kamenů — omšelý kvádr se sraženými hranami a kulatá zeď poskládaná z řad kvádrů,
// která umí otvory a ulámaný okraj. Používá ho věž majáku i její trosky.
import { rngIn } from './rng.js';

const TAU = Math.PI * 2;
const CORNERS = [];
for (const u of [-1, 1]) for (const v of [-1, 1]) for (const w of [-1, 1]) CORNERS.push([u, v, w]);
const cornerIndex = (signs) => (signs[0] > 0 ? 4 : 0) + (signs[1] > 0 ? 2 : 0) + (signs[2] > 0 ? 1 : 0);

const FACES = [];
for (const axis of [0, 1, 2]) {
  const [p, q] = [0, 1, 2].filter((other) => other !== axis);
  for (const side of [-1, 1]) {
    const corner = (a, b) => {
      const signs = [0, 0, 0];
      signs[axis] = side;
      signs[p] = a;
      signs[q] = b;
      return cornerIndex(signs) * 3 + axis;
    };
    FACES.push([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)]);
  }
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      const corner = (along, face) => {
        const signs = [0, 0, 0];
        signs[axis] = along;
        signs[p] = a;
        signs[q] = b;
        return cornerIndex(signs) * 3 + face;
      };
      FACES.push([corner(-1, p), corner(1, p), corner(1, q), corner(-1, q)]);
    }
  }
}
for (let i = 0; i < 8; i += 1) FACES.push([i * 3, i * 3 + 1, i * 3 + 2]);

export function pushBlock(buffer, at, size, paint, { rng, bevel, jitter, tile }) {
  const half = size.map((value) => value / 2);
  const cut = Math.min(bevel, half[0] * 0.5, half[1] * 0.5, half[2] * 0.5);
  const center = at(0, 0, 0);
  const rise = [0, 1, 2].map((axis) => {
    const tip = at(...[0, 1, 2].map((other) => (other === axis ? half[axis] : 0)));
    const dir = tip.map((value, i) => value - center[i]);
    return dir[1] / (Math.hypot(...dir) || 1);
  });
  const shift = [rng(), rng()];
  const first = buffer.positions.length / 3;
  const points = [];
  for (const signs of CORNERS) {
    const nudge = [0, 1, 2].map(() => (rng() - 0.5) * 2 * jitter);
    for (const axis of [0, 1, 2]) {
      const local = signs.map((sign, i) => sign * (half[i] - (i === axis ? 0 : cut)) + nudge[i]);
      const point = at(...local);
      points.push(point);
      const [s, t] = axis === 0 ? [local[2], local[1]] : axis === 1 ? [local[0], local[2]] : [local[0], local[1]];
      const color = paint(point[0], point[1], point[2], rise[axis] * signs[axis], local, axis === 2 ? signs[2] : 0);
      buffer.positions.push(...point);
      buffer.uvs.push(s / tile + shift[0], t / tile + shift[1]);
      buffer.colors.push(color[0], color[1], color[2], 1);
    }
  }
  const triangle = (i, j, k) => {
    const [a, b, c] = [points[i], points[j], points[k]];
    const e = b.map((value, n) => value - a[n]);
    const f = c.map((value, n) => value - a[n]);
    const normal = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const outward = normal.reduce((sum, value, n) => sum + value * ((a[n] + b[n] + c[n]) / 3 - center[n]), 0) >= 0;
    if (outward) buffer.indices.push(first + i, first + k, first + j);
    else buffer.indices.push(first + i, first + j, first + k);
  };
  for (const face of FACES) {
    triangle(face[0], face[1], face[2]);
    if (face.length === 4) triangle(face[0], face[2], face[3]);
  }
}

export function profileAt(points, degrees) {
  const a = ((degrees % 360) + 360) % 360;
  for (let i = 1; i < points.length; i += 1) {
    const [a1, v1] = points[i];
    const [a0, v0] = points[i - 1];
    if (a <= a1) return v0 + ((v1 - v0) * (a - a0)) / (a1 - a0);
  }
  return points[points.length - 1][1];
}

export function openingHalf(opening, y) {
  if (y < opening.bottom || y > opening.spring + opening.half) return 0;
  if (y <= opening.spring) return opening.half;
  return Math.sqrt(Math.max(0, opening.half ** 2 - (y - opening.spring) ** 2));
}

function withoutOpenings(from, to, openings, y, radius) {
  let pieces = [[from, to]];
  for (const opening of openings) {
    const half = openingHalf(opening, y) / radius;
    if (!half) continue;
    for (const turn of [-TAU, 0, TAU]) {
      const [low, high] = [opening.angle + turn - half, opening.angle + turn + half];
      pieces = pieces.flatMap(([a, b]) => (b <= low || a >= high ? [[a, b]] : [[a, low], [high, b]].filter(([p, q]) => q - p > 0)));
    }
  }
  return pieces.filter(([a, b]) => (b - a) * radius > 0.09);
}

export function pushRoundWall(wall) {
  const { rng, stone, from, to, outer, inner, place, paintFor, bufferFor } = wall;
  const openings = wall.openings || [];
  const top = wall.top || (() => Infinity);
  const bottom = wall.bottom || (() => -Infinity);
  const ragged = wall.ragged ?? 0.3;
  let y = from;
  for (let course = 0; y < to - 1e-3; course += 1) {
    let height = stone.course * (1 + (rng() - 0.5) * stone.courseSpread);
    if (to - y - height < stone.course * 0.5) height = to - y;
    const mid = y + height / 2;
    const [far, near] = [outer(mid), inner(mid)];
    const count = Math.max(6, Math.round((TAU * far) / stone.block));
    const span = TAU / count;
    const phase = (course % 2) * 0.5 + rng() * 0.2;
    const seams = Array.from({ length: count }, (_, j) => (j + phase + (rng() - 0.5) * stone.blockSpread) * span);
    seams.push(seams[0] + TAU);
    for (let j = 0; j < count; j += 1) {
      for (const [a0, a1] of withoutOpenings(seams[j], seams[j + 1], openings, mid, far)) {
        const a = (a0 + a1) / 2;
        const above = top(a) - mid + (rng() - 0.5) * ragged;
        const below = mid - bottom(a) + (rng() - 0.5) * ragged;
        const edge = Math.min(above, below);
        if (edge < 0) continue;
        const split = edge < stone.raggedDepth ? near + (far - near) * rngIn(rng, [0.4, 0.6]) : null;
        const layers = split === null ? [[near, far]] : [[near, split], [split, far]].filter(() => rng() > stone.raggedMissing);
        for (const [r0, r1] of layers) {
          const r = (r0 + r1) / 2;
          const jut = (rng() - 0.5) * 2 * stone.jut;
          const at = (u, v, w) => {
            const angle = a + u / r;
            const reach = r + w + jut;
            return place(Math.cos(angle) * reach, mid + v, Math.sin(angle) * reach);
          };
          const size = [(a1 - a0) * r, height, r1 - r0];
          const center = at(0, 0, 0);
          pushBlock(bufferFor(a, mid), at, size, paintFor({ center, angle: a, y: mid, radius: r, outer: r1 === far }), { rng, bevel: stone.bevel, jitter: stone.jitter, tile: stone.tile });
          if (wall.onBlock) wall.onBlock(center, size);
        }
      }
    }
    y += height;
  }
}
