// Dřevařské kusy opuštěné pily: rozdělaný stěžeň na kozách, koza s pilou v kládě, hranice prken, hromada klád, čerstvý pařez, špalek se sekerou a hromádka trosek z majáku.
// Tvar vybírá `form` u kusu v katalogu nábytku, barvy a rozměry má styl `timber`.
import { flatPaint, placeAlongX, placeUpright, pushBox, pushCylinder, pushLog, pushLogEnd, pushPlacedBox } from './buildingGeometry.js';
import { addLog, logShade, shaded } from './furnitureParts.js';
import { PLANKS_TEXTURE_PLANKS } from '../data/catalogs/assetPaths.js';

function lying(from, to, radius, lift, rng) {
  return {
    from, to, radius, startLift: lift, endLift: lift, sag: 0, bow: 0.02, taper: 0.06, bulge: 0.03, bulgeWaves: 3,
    bulgePhase: rng() * 6, segments: 8, sides: 12, shiftU: rng(), shiftV: rng(),
  };
}

function fresh(out, style, spread = 0.2) {
  return shaded(out, { tint: style.fresh, shadeSpread: spread });
}

function pushBoard(out, center, size, paint, tile, yaw = 0) {
  const pick = Math.floor(out.rng() * PLANKS_TEXTURE_PLANKS);
  const shift = out.rng();
  const grain = (across, wide, along) => [(pick + 0.08 + 0.84 * (across / wide)) / PLANKS_TEXTURE_PLANKS, along / tile + shift];
  pushBox(out.planks, { center, size, yaw, uvMap: (a, b, spanA, spanB) => (spanA >= spanB ? grain(b, spanB, a) : grain(a, spanA, b)) }, paint, tile);
}

function pushTrestle(out, style, place, x, top, width) {
  const paint = shaded(out, style);
  pushBoard(out, [x, top - 0.05, 0], [0.13, 0.1, width], paint, style.tile);
  for (const z of [-width / 2 + 0.08, width / 2 - 0.08]) {
    for (const side of [-1, 1]) {
      pushCylinder(out.planks, place, [x + side * 0.24, -0.08, z * 1.25], [x + side * 0.03, top - 0.06, z], 0.04, paint, { sides: 6, tile: style.tile });
    }
  }
}

function scatterChips(out, style, place, count, halfX, halfZ) {
  for (let i = 0; i < count; i += 1) {
    const at = [(out.rng() * 2 - 1) * halfX, 0.012, (out.rng() * 2 - 1) * halfZ];
    pushPlacedBox(out.planks, place, at, [0.06 + out.rng() * 0.1, 0.018, 0.035 + out.rng() * 0.05], fresh(out, style, 0.5), { yaw: out.rng() * 3, tiltZ: (out.rng() - 0.5) * 0.5 }, style.tile);
  }
}

function buildMast(out, style, place) {
  const { length, radius, bark, tip, lift, trestles, width } = style.mast;
  const half = length / 2;
  const axis = lift + radius;
  const seam = -half + bark;
  addLog(out, lying(-half, seam, radius, axis, out.rng), placeAlongX(0), logShade(out, style), style);
  const hewn = radius * 0.9;
const hewnLog = { ...lying(seam - 0.02, half, hewn, axis, out.rng), bow: 0, bulge: 0, taper: 1 - tip / hewn, sides: 8, staves: 8 / PLANKS_TEXTURE_PLANKS, shiftU: 0 };
  const hewnPaint = fresh(out, style, 0);
  const rings = pushLog(out.planks, hewnLog, placeAlongX(0), hewnPaint, style.tile);
  pushLogEnd(out.ends, rings[rings.length - 1], hewnLog.sides, 0, 1, placeAlongX(0), hewnPaint);
  for (const x of trestles) {
    const t = Math.max(0, (x - seam) / (half - seam));
    const under = x < seam ? radius : hewn + (tip - hewn) * t;
    pushTrestle(out, style, place, x, axis - under * 0.95, width);
  }
  scatterChips(out, style, place, 70, half * 0.95, 0.85);
}

function buildSawhorse(out, style, place) {
  const { length, radius, lift, saw } = style.sawhorse;
  for (const x of [-length * 0.3, length * 0.3]) pushTrestle(out, style, place, x, lift, 0.6);
  const axis = lift + radius;
  addLog(out, lying(-length / 2, length / 2, radius, axis, out.rng), placeAlongX(0), logShade(out, style), style);
  const y = axis + radius * 0.35;
  const cut = length * 0.12;
  const iron = flatPaint(style.iron);
  pushPlacedBox(out.painted, place, [cut, y, 0.1], [0.014, 0.16, saw], iron);
  for (let i = 0; i < 26; i += 1) pushPlacedBox(out.painted, place, [cut, y - 0.085, 0.1 - saw / 2 + ((i + 0.5) / 26) * saw], [0.014, 0.035, 0.03], iron, { tiltX: Math.PI / 4 });
  for (const side of [-1, 1]) pushCylinder(out.planks, place, [cut, y - 0.08, 0.1 + side * (saw / 2 - 0.03)], [cut, y + 0.24, 0.1 + side * (saw / 2 - 0.03)], 0.022, shaded(out, style), { sides: 7 });
  pushCylinder(out.planks, place, [cut, -0.01, 0], [cut, 0.1, 0], 0.24, fresh(out, style, 0), { sides: 12, taper: 0.75, tile: style.tile });
  scatterChips(out, style, place, 14, 0.7, 0.5);
}

function buildPlankStack(out, style) {
  const { length, layers, boards, board, thick } = style.stack;
  const step = thick + 0.035;
  for (let layer = 0; layer < layers; layer += 1) {
    const y = 0.07 + layer * step;
    for (const x of [-length * 0.36, length * 0.36]) pushBoard(out, [x, y - thick / 2 - 0.018, 0], [0.06, 0.035, boards * (board + 0.015)], shaded(out, style), style.tile);
    const count = layer === layers - 1 ? boards - 2 : boards;
    for (let i = 0; i < count; i += 1) {
      const z = (i - (boards - 1) / 2) * (board + 0.015);
      const slip = (out.rng() - 0.5) * 0.14;
      pushBoard(out, [slip, y, z], [length, thick, board], fresh(out, style, 0.35), style.tile, (out.rng() - 0.5) * 0.02);
    }
  }
}

function buildLogPile(out, style, place) {
  const { length, radius, rows } = style.pile;
  for (let row = 0; row < rows; row += 1) {
    const count = rows - row;
    for (let i = 0; i < count; i += 1) {
      const slip = (out.rng() - 0.5) * 0.3;
      const thick = radius * (0.92 + out.rng() * 0.1);
      addLog(out, lying(-length / 2 + slip, length / 2 + slip, thick, radius + row * radius * 1.72, out.rng), placeAlongX((i - (count - 1) / 2) * radius * 2), logShade(out, style), style);
    }
  }
  for (const x of [-length * 0.32, length * 0.32]) {
    for (const side of [-1, 1]) {
      const z = side * (radius * rows + 0.06);
      pushCylinder(out.planks, place, [x, -0.2, z], [x, radius * 2.6, z + side * 0.05], 0.04, shaded(out, style), { sides: 6, tile: style.tile });
    }
  }
}

function buildStump(out, piece, style, place) {
  const { radius, height } = style.stump;
  const trunk = {
    from: -0.35, to: height, radius: radius * 1.3, startLift: 0, endLift: 0, sag: 0, bow: 0, taper: 0.24, bulge: 0.03, bulgeWaves: 2,
    bulgePhase: out.rng() * 6, segments: 5, sides: 14, shiftU: out.rng(), shiftV: out.rng(),
  };
  addLog(out, trunk, placeUpright(0, 0), logShade(out, style), style, false, true);
  scatterChips(out, style, place, 16, 0.75, 0.75);
  if (!piece.axe) return;
  const iron = flatPaint(style.iron);
  pushPlacedBox(out.painted, place, [0.02, height + 0.03, 0], [0.2, 0.13, 0.035], iron, { tiltZ: -0.5 });
  pushCylinder(out.planks, place, [-0.06, height + 0.07, 0], [-0.5, height + 0.42, 0], 0.02, shaded(out, style), { sides: 7 });
}

function buildWreckage(out, style, place) {
  const { boards, spread, soot, ladder } = style.wreckage;
  const { rng } = out;
  for (let i = 0; i < boards; i += 1) {
    const at = [(rng() * 2 - 1) * spread[0], 0.05 + i * 0.03, (rng() * 2 - 1) * spread[1]];
    const size = [0.7 + rng() * 0.9, 0.045, 0.16 + rng() * 0.06];
    const paint = shaded(out, i % 3 ? style : { tint: soot, shadeSpread: 0.3 });
    pushPlacedBox(out.planks, place, at, size, paint, { yaw: rng() * Math.PI, tiltZ: (rng() - 0.5) * 0.3 }, style.tile);
  }
  const { length, half, rungs, lost } = ladder;
  const lift = (x) => 0.36 + x * 0.16;
  const paint = shaded(out, { tint: soot.map((value) => value * 1.7), shadeSpread: 0.1 });
  const bar = (from, to, radius) => pushCylinder(out.planks, place, from, to, radius, paint, { sides: 7, tile: style.tile });
  for (const side of [-1, 1]) {
    const end = length / 2 - (side > 0 ? 0.35 : 0);
    bar([-length / 2, lift(-length / 2), side * half], [end, lift(end), side * half], 0.045);
  }
  for (let i = 0; i < rungs; i += 1) {
    const x = -length / 2 + ((i + 0.5) / rungs) * length;
    const reach = lost.includes(i) ? -half * 0.3 : half + 0.05;
    bar([x, lift(x), -half - 0.05], [x, lift(x) - (reach < 0 ? 0.05 : 0), reach], 0.028);
  }
}

const FORMS = { mast: buildMast, sawhorse: buildSawhorse, stack: buildPlankStack, pile: buildLogPile, wreckage: buildWreckage };

export function buildTimber(out, piece, style, place) {
  if (piece.form === 'stump') buildStump(out, piece, style, place);
  else FORMS[piece.form](out, style, place);
}
