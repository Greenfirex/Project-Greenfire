// Kusy do hrobky pod svatyní: sloupy (celé i zlomené), kamenné rakve a pohřební stůl na kulatém stupni.
// Tvar vybírá `form` u kusu v katalogu nábytku, barvy a rozměry má styl `crypt`.
import { pushBlock } from './masonry.js';
import { rngIn } from './rng.js';
import { turnPoint } from './buildingGeometry.js';

function stonePaint(out, style, tint = style.stone) {
  const shade = 1 + (out.rng() - 0.5) * style.stoneSpread;
  const base = tint.map((value) => value * shade);
  return (x, y, z, up) => out.paint(base, x, y, z, up, 0.05);
}

function block(out, style, center, size, { yaw = 0, tilt = 0, tint } = {}) {
  const place = { x: center[0], y: center[1], z: center[2], yaw, tilt };
  const at = (u, v, w) => {
    const point = turnPoint(place, [u, v, w]);
    return [point.x, point.y, point.z];
  };
  pushBlock(out.stones, at, size, stonePaint(out, style, tint), { rng: out.rng, bevel: style.bevel, jitter: style.jitter, tile: style.stoneTile });
}

function buildPillar(out, piece, style) {
  const { base, shaft, drum } = style.pillar;
  block(out, style, [0, 0.1, 0], [base, 0.4, base]);
  block(out, style, [0, 0.4, 0], [base * 0.86, 0.22, base * 0.86], { tint: style.dark });
  let y = 0.5;
  while (y < piece.tall - 0.05) {
    const height = Math.min(piece.tall - y, drum * rngIn(out.rng, [0.85, 1.15]));
    const last = piece.broken && y + height >= piece.tall - 0.05;
    block(out, style, [(out.rng() - 0.5) * 0.03, y + height / 2, (out.rng() - 0.5) * 0.03], [shaft, height - 0.015, shaft], { yaw: (out.rng() - 0.5) * 0.05, tilt: last ? 0.12 : 0 });
    y += height;
  }
  if (!piece.broken) {
    block(out, style, [0, piece.tall + 0.1, 0], [base * 0.95, 0.24, base * 0.95], { tint: style.dark });
    return;
  }
  for (const [x, z, size, turn] of style.pillar.rubble) block(out, style, [x, size * 0.3, z], [size, size * 0.75, size * 0.85], { yaw: turn, tilt: 0.25 });
}

function buildCoffin(out, piece, style) {
  const { size: [length, height, width], lid } = style.coffin;
  block(out, style, [0, 0.08, 0], [length + 0.2, 0.2, width + 0.2], { tint: style.dark });
  block(out, style, [0, 0.18 + (height - 0.18) / 2, 0], [length, height - 0.18, width]);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) block(out, style, [(i - 1) * length * 0.31, height * 0.58, side * width / 2], [length * 0.25, height * 0.42, 0.06], { tint: style.dark });
  }
  if (piece.open) {
    block(out, style, [0, height + 0.005, 0], [length - 0.24, 0.02, width - 0.24], { tint: style.hollow });
    block(out, style, [0.12, height + lid / 2 + 0.02, width * 0.42], [length + 0.06, lid, width + 0.08], { yaw: 0.16, tilt: 0.12 });
    return;
  }
  block(out, style, [0, height + lid / 2, 0], [length + 0.1, lid, width + 0.1]);
  block(out, style, [0, height + lid + 0.05, 0], [length - 0.3, 0.12, width - 0.3], { tint: style.dark });
  block(out, style, [0, height + lid + 0.13, 0], [length - 0.7, 0.08, 0.14]);
}

function buildBier(out, piece, style) {
  const { rings, slab } = style.bier;
  for (const [radius, height, bottom] of rings) {
    const count = Math.round(radius * 7);
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      const deep = radius * 0.62;
      const out2 = radius - deep / 2;
      block(out, style, [Math.sin(angle) * out2, bottom + height / 2, Math.cos(angle) * out2], [(Math.PI * 2 * radius) / count - 0.02, height, deep], { yaw: angle, tint: i % 2 ? style.stone : style.dark });
    }
    block(out, style, [0, bottom + height / 2 - 0.01, 0], [radius * 1.1, height, radius * 1.1]);
  }
  const [length, thick, width, top] = slab;
  for (const x of [-length * 0.32, length * 0.32]) block(out, style, [x, (top + 0.4) / 2, 0], [0.4, top - 0.4, width * 0.7], { tint: style.dark });
  block(out, style, [0, top + thick / 2, 0], [length, thick, width]);
}

const FORMS = { pillar: buildPillar, coffin: buildCoffin, bier: buildBier };

export function buildCryptPiece(out, piece, style) {
  FORMS[piece.form](out, piece, style);
}
