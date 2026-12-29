// Kusy z okolí rozbořeného majáku: vyšlapaný kamenný stupeň, kameny a kus zdi z věže a zlomený trám.
// Tvar vybírá `form` u kusu v katalogu nábytku, barvy a rozměry má styl `lighthouse`.
import { turnPoint } from './buildingGeometry.js';
import { pushBoard, shaded } from './furnitureParts.js';
import { pushBlock } from './masonry.js';
import { smoothstep, valueNoise } from './noise.js';
import { rngIn } from './rng.js';

function stonePaint(out, style, cover) {
  const shade = 1 + (out.rng() - 0.5) * style.stoneSpread;
  const seed = out.rng() * 40;
  return (x, y, z, up) => {
    const share = cover ? smoothstep(0.5, 0.6, valueNoise(x * 1.7 + seed, (z + y) * 1.7)) * style.limeAmount : 0;
    const base = style.stone.map((value, i) => (value * (1 - share) + (cover ? cover[i] * share : 0)) * shade);
    return out.paint(base, x, y, z, up, 0.1);
  };
}

function pushStone(out, style, center, size, turn, cover = null) {
  const place = { x: center[0], y: center[1], z: center[2], yaw: turn[0], tilt: turn[1] };
  const at = (u, v, w) => {
    const [cos, sin] = [Math.cos(turn[2]), Math.sin(turn[2])];
    const point = turnPoint(place, [u * cos - v * sin, u * sin + v * cos, w]);
    return [point.x, point.y, point.z];
  };
  pushBlock(out.stones, at, size, stonePaint(out, style, cover), { rng: out.rng, bevel: style.bevel, jitter: style.jitter, tile: style.stoneTile });
}

function buildPathStep(out, piece, style) {
  const { width, deep, thick } = style.step;
  const { slabs } = piece;
  let x = -width / 2;
  for (let i = 0; i < slabs.length; i += 1) {
    const span = width * slabs[i];
    pushStone(out, style, [x + span / 2, 0.05 - thick / 2 - out.rng() * 0.03, (out.rng() - 0.5) * 0.12], [span - 0.03, thick, deep * rngIn(out.rng, [0.85, 1.15])], [(out.rng() - 0.5) * 0.12, (out.rng() - 0.5) * 0.05, (out.rng() - 0.5) * 0.05], style.moss);
    x += span;
  }
}

function buildStones(out, piece, style) {
  for (const [x, z, scale, sunk] of piece.stones) {
    const size = [0.78 * scale, 0.36 * scale, 0.46 * scale];
    pushStone(out, style, [x, size[1] * (0.5 - sunk), z], size, [out.rng() * Math.PI, (out.rng() - 0.5) * 0.7, (out.rng() - 0.5) * 0.7], out.rng() < 0.6 ? style.lime : null);
  }
}

function buildWallChunk(out, piece, style) {
  const { courses, block, tall, thick, tilt } = style.chunk;
  const lean = Math.sin(tilt);
  const rise = Math.cos(tilt);
  for (let row = 0; row < courses.length; row += 1) {
    const [from, to] = courses[row];
    for (let i = from; i < to; i += 1) {
      const along = (i + (row % 2) * 0.5) * block;
      const up = (row + 0.5) * tall;
      pushStone(out, style, [along, up * rise - 0.22, up * lean - 0.5], [block - 0.03, tall - 0.02, thick * rngIn(out.rng, [0.92, 1.06])], [0, tilt, 0.09], style.lime);
    }
  }
}

function buildBeam(out, piece, style) {
  const { length, thick } = style.beam;
  const lean = 0.07;
  const char = shaded(out, { tint: style.soot, shadeSpread: 0.2 });
  pushBoard(out, [-length * 0.16, 0.1, 0], [length * 0.68, thick, thick], shaded(out, style), style.tile, 0, lean);
  pushBoard(out, [length * 0.31, 0.135, 0], [length * 0.28, thick * 0.94, thick * 0.94], char, style.tile, 0, lean);
  for (let i = 0; i < 7; i += 1) {
    const reach = rngIn(out.rng, [0.12, 0.45]);
    pushBoard(out, [length * 0.44 + reach / 2, 0.15 + (out.rng() - 0.5) * thick * 0.7, (out.rng() - 0.5) * thick * 0.8], [reach, 0.03, 0.035], char, style.tile, 0, rngIn(out.rng, [-0.05, 0.2]));
  }
  pushBoard(out, [-length * 0.2, 0.04, 0.5], [1.5, 0.045, 0.19], shaded(out, style), style.tile, 0.8);
}

function buildFlatStone(out, piece, style) {
  pushStone(out, style, [0, 0.11, 0], [0.62, 0.34, 0.5], [0.4, 0.02, 0.03], style.moss);
}

const FORMS = { flatStone: buildFlatStone, pathStep: buildPathStep, stones: buildStones, wallChunk: buildWallChunk, beam: buildBeam };

export function buildLighthousePiece(out, piece, style) {
  FORMS[piece.form](out, piece, style);
}
