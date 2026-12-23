// Voodoo věci složené v kódu: lebky, zavěšené amulety, kůly s lebkou, křivé lucerny s lektvarem, záhon bylin, hořící svíčky,
// hrnce, koš s bylinami, klec s ropuchou, knihy a sušené věci na šňůru (byliny, ryby, hadí kůže).
// Lebky a amulety používá dům čarodějnice, celé kusy staví továrna na nábytek.
import { pushBox, pushCylinder, pushHoop, pushLimb, pushPlacedBox, flatPaint } from './buildingGeometry.js';
import { pushBottle } from './pirateTrinkets.js';
import { FURNITURE_STYLES, VOODOO_COLORS } from '../data/catalogs/furniture.js';

const ORIGIN = { x: 0, y: 0, z: 0 };
const TAU = Math.PI * 2;
const shaded = (color, amount) => color.map((value) => value * amount);

function pushLump(buffer, from, to, radius, color) {
  pushCylinder(buffer, ORIGIN, from, to, radius * 0.25, flatPaint(color), { bulge: 3, segments: 8, sides: 10 });
}

export function pushSkull(buffer, x, y, z, size, colors, horns = 0) {
  const bone = colors.bone;
  pushLump(buffer, [x, y + size * 0.12, z - size * 0.62], [x, y + size * 0.05, z + size * 0.55], size * 0.5, bone);
  const box = (dx, dy, dz, w, h, d, color) => pushBox(buffer, { center: [x + dx * size, y + dy * size, z + dz * size], size: [w * size, h * size, d * size] }, flatPaint(color), 1);
  box(0, -0.3, 0.22, 0.52, 0.34, 0.36, bone);
  box(0, -0.52, 0.2, 0.42, 0.16, 0.34, shaded(bone, 0.85));
  for (const side of [-1, 1]) box(side * 0.2, 0.02, 0.4, 0.2, 0.2, 0.16, colors.dark);
  box(0, -0.2, 0.41, 0.1, 0.14, 0.02, colors.dark);
  box(0, -0.43, 0.38, 0.4, 0.025, 0.02, colors.dark);
  if (!horns) return;
  for (const side of [-1, 1]) {
    let from = [x + side * size * 0.35, y + size * 0.25, z];
    for (let k = 1; k <= 5; k += 1) {
      const t = k / 5;
      const to = [x + side * (size * 0.35 + horns * Math.sin(t * 1.7)), y + size * 0.25 + horns * 0.9 * t * t, z + horns * 0.15 * t];
      pushCylinder(buffer, ORIGIN, from, to, size * 0.17 * (1.15 - t), flatPaint(shaded(bone, 0.95 - t * 0.5)), { sides: 7, taper: 0.15 });
      from = to;
    }
  }
}

const DRIED = {
  herbs(buffer, rng, x, top, z, { color }) {
    pushCylinder(buffer, ORIGIN, [x, top + 0.02, z], [x, top - 0.05, z], 0.035, flatPaint(VOODOO_COLORS.string), { sides: 7 });
    for (let k = 0; k < 13; k += 1) {
      const turn = k * 2.4;
      const reach = 0.03 + 0.085 * Math.sqrt(k / 13);
      const length = 0.3 + rng() * 0.12;
      const to = [x + Math.sin(turn) * reach, top - length, z + Math.cos(turn) * reach];
      pushCylinder(buffer, ORIGIN, [x + Math.sin(turn) * 0.015, top - 0.03, z + Math.cos(turn) * 0.015], to, 0.012, flatPaint(shaded(color, 0.6 + rng() * 0.6)), { sides: 5, taper: -1.6, segments: 3 });
    }
  },
  fish(buffer, rng, x, top, z) {
    const color = [0.5, 0.42, 0.3];
    pushCylinder(buffer, ORIGIN, [x, top - 0.08, z], [x, top - 0.4, z], 0.022, flatPaint(color), { sides: 8, segments: 8, bulge: 1.6 });
    pushBox(buffer, { center: [x, top - 0.04, z], size: [0.012, 0.09, 0.13] }, flatPaint(shaded(color, 0.7)), 1);
    pushBox(buffer, { center: [x, top - 0.23, z + 0.055], size: [0.008, 0.09, 0.05] }, flatPaint(shaded(color, 0.7)), 1);
    for (const side of [-1, 1]) pushLump(buffer, [x + side * 0.024, top - 0.37, z], [x + side * 0.024, top - 0.35, z], 0.01, VOODOO_COLORS.dark);
  },
  snake(buffer, rng, x, top, z) {
    const path = Array.from({ length: 26 }, (_, i) => [x + Math.sin(i * 0.55) * 0.035, top - i * 0.042, z + Math.cos(i * 0.4) * 0.02]);
    const radii = path.map((_, i) => 0.012 + 0.03 * Math.sin((Math.PI * (i + 2)) / 29));
    pushLimb(buffer, path, radii, (px, y) => (Math.sin((top - y) * 42) > 0.2 ? [0.2, 0.16, 0.09] : [0.55, 0.49, 0.27]), { sides: 7 });
  },
};

export function pushCharm(plan, charm, x, top, z, colors) {
  const { rng } = plan;
  const end = top - charm.drop;
  const buffer = plan.painted;
  pushCylinder(buffer, ORIGIN, [x, top + 0.15, z], [x, end, z], 0.007, flatPaint(colors.string), { sides: 4, caps: false });
  const dried = DRIED[charm.kind];
  if (dried) {
    dried(buffer, rng, x, end, z, charm);
    return;
  }
  for (let i = 0; i < 3; i += 1) {
    const y = end + charm.drop * (0.2 + i * 0.16);
    pushLump(buffer, [x, y - 0.022, z], [x, y + 0.022, z], 0.024, colors.beads[Math.floor(rng() * colors.beads.length)]);
  }
  if (charm.kind === 'skull') pushSkull(buffer, x, end - 0.09, z, 0.22, colors);
  else if (charm.kind === 'bones') {
    for (const [lift, tilt] of [[0.02, 0.35], [0.08, -0.4]]) {
      const [dx, dy] = [Math.cos(tilt) * 0.14, Math.sin(tilt) * 0.14];
      const y = end - lift;
      pushCylinder(buffer, ORIGIN, [x - dx, y - dy, z], [x + dx, y + dy, z], 0.014, flatPaint(colors.bone), { sides: 6 });
      for (const s of [-1, 1]) pushLump(buffer, [x + s * dx, y + s * dy - 0.03, z], [x + s * dx, y + s * dy + 0.03, z], 0.028, colors.bone);
    }
  } else if (charm.kind === 'feathers') {
    for (const lean of [-0.3, 0, 0.3]) {
      const color = colors.feathers[Math.floor(rng() * colors.feathers.length)];
      pushBox(buffer, { center: [x + lean * 0.14, end - 0.1, z], size: [0.04, 0.24, 0.006], tiltZ: lean }, flatPaint(color), 1);
    }
  } else if (charm.kind === 'bottle') {
    pushBottle(buffer, FURNITURE_STYLES.bottle, { ...ORIGIN, x, y: end - 0.3, z }, charm.color);
  }
}

const bark = (out, tint) => (x, y, z, up) => out.paint(tint, x, y, z, up);

function candle(out, x, y, z, height, radius) {
  const { wax, flame } = FURNITURE_STYLES.candles;
  pushCylinder(out.painted, ORIGIN, [x, y, z], [x, y + height, z], radius, flatPaint(wax), { sides: 8, bulge: 0.08 });
  pushCylinder(out.glow, ORIGIN, [x, y + height, z], [x, y + height + 0.06, z], 0.012, flatPaint(flame), { sides: 6, bulge: 0.5, taper: 0.8, segments: 4 });
}

export function buildCandles(out, style) {
  for (const [x, z, height, radius] of style.items) candle(out, x, 0, z, height, radius);
}

export function buildSkullPost(out, style, piece) {
  const paint = bark(out, style.tint);
  const top = piece.height - style.skull;
  const lean = (out.rng() - 0.5) * 0.12;
  pushLimb(out.logs, [[0, -style.sink, 0], [lean, top * 0.5, 0.02], [0, top, 0]], [style.pole * 1.2, style.pole, style.pole * 0.8], paint, { sides: 7, tile: 1.2 });
  pushCylinder(out.logs, ORIGIN, [-style.arm, top - 0.34, 0.03], [style.arm, top - 0.26, 0.03], style.pole * 0.7, paint, { sides: 6, tile: 1.2 });
  pushSkull(out.painted, 0, top + style.skull * 0.45, 0, style.skull, VOODOO_COLORS, piece.horns || 0);
  pushCharm(out, { kind: 'feathers', drop: 0.25 }, -style.arm * 0.85, top - 0.45, 0.03, VOODOO_COLORS);
  pushCharm(out, { kind: 'bones', drop: 0.25 }, style.arm * 0.85, top - 0.42, 0.03, VOODOO_COLORS);
}

export function buildGhostLamp(out, style, piece) {
  const paint = bark(out, style.tint);
  const h = piece.height;
  const path = [[0, -style.sink, 0], [0.06, h * 0.3, 0.03], [-0.05, h * 0.62, 0], [0.04, h * 0.88, 0], [0.22, h * 0.99, 0], [0.45, h * 0.97, 0], [0.6, h * 0.88, 0]];
  pushLimb(out.logs, path, path.map((_, i) => style.pole * (1.15 - i * 0.13)), paint, { sides: 7, tile: 1.2 });
  pushLimb(out.logs, [[-0.04, h * 0.66, 0], [-0.25, h * 0.78, 0.08], [-0.34, h * 0.95, 0.05]], [style.pole * 0.6, style.pole * 0.4, 0.008], paint, { sides: 6, tile: 1.2 });
  pushCharm(out, { kind: 'bones', drop: 0.3 }, -0.24, h * 0.66, 0.08, VOODOO_COLORS);
  const [x, y] = [0.58, h * 0.88 - style.drop];
  pushCylinder(out.painted, ORIGIN, [x, h * 0.9, 0], [x, y + 0.16, 0], 0.008, flatPaint(VOODOO_COLORS.string), { sides: 4, caps: false });
  pushCylinder(out.glow, ORIGIN, [x, y - 0.13, 0], [x, y + 0.1, 0], style.glass, flatPaint(style.brew), { sides: 10, segments: 5, bulge: 0.5 });
  pushCylinder(out.painted, ORIGIN, [x, y + 0.09, 0], [x, y + 0.18, 0], style.glass * 0.5, flatPaint(style.cork), { sides: 8 });
  for (let k = 0; k < 4; k += 1) {
    const [cx, cz] = [Math.sin(k * TAU / 4) * style.glass * 1.45, Math.cos(k * TAU / 4) * style.glass * 1.45];
    pushCylinder(out.painted, ORIGIN, [x + cx, y - 0.13, cz], [x + cx * 0.5, y + 0.14, cz * 0.5], 0.008, flatPaint(VOODOO_COLORS.string), { sides: 4 });
  }
}

export function buildHerbBed(out, style) {
  const { rng } = out;
  const [halfX, halfZ] = style.half;
  pushCylinder(out.painted, ORIGIN, [-halfX, -style.soilRadius * 0.62, 0], [halfX, -style.soilRadius * 0.62, 0], style.soilRadius, bark(out, style.soil), { sides: 20, segments: 6 });
  for (const side of [-1, 1]) {
    pushCylinder(out.logs, ORIGIN, [-halfX - 0.1, 0.06, side * halfZ], [halfX + 0.12, 0.07, side * (halfZ + 0.03)], style.log, bark(out, style.tint), { sides: 8, tile: 1.2, bulge: 0.12 });
    pushCylinder(out.logs, ORIGIN, [side * halfX, 0.08, -halfZ], [side * halfX, 0.07, halfZ], style.log * 0.9, bark(out, style.tint), { sides: 8, tile: 1.2, bulge: 0.1 });
  }
  for (let i = 0; i < style.sprouts; i += 1) {
    const x = -halfX + 0.2 + ((halfX * 2 - 0.4) * i) / (style.sprouts - 1);
    const z = (i % 2 ? 1 : -1) * halfZ * 0.42;
    for (let k = 0; k < 6; k += 1) {
      const turn = (k / 6) * TAU + rng();
      const reach = 0.09 + rng() * 0.06;
      pushPlacedBox(out.painted, ORIGIN, [x + Math.sin(turn) * reach * 0.6, 0.2 + rng() * 0.05, z + Math.cos(turn) * reach * 0.6], [0.05, 0.012, reach * 1.7], flatPaint(shaded(style.leaf, 0.75 + rng() * 0.5)), { yaw: turn, tiltX: -0.7 });
    }
  }
  pushCylinder(out.logs, ORIGIN, [halfX, -0.2, halfZ], [halfX, 0.75, halfZ], 0.03, bark(out, style.tint), { sides: 6, tile: 1.2 });
  pushSkull(out.painted, halfX, 0.83, halfZ, 0.18, VOODOO_COLORS);
}

export function buildClayPots(out, style) {
  for (const [x, z, radius, height] of style.pots) {
    const clay = bark(out, shaded(style.clay, 0.85 + out.rng() * 0.3));
    pushCylinder(out.painted, ORIGIN, [x, 0, z], [x, height * 0.82, z], radius * 0.66, clay, { sides: 14, segments: 7, bulge: 0.5 });
    pushCylinder(out.painted, ORIGIN, [x, height * 0.82, z], [x, height, z], radius * 0.56, clay, { sides: 14, taper: -0.25 });
    pushCylinder(out.painted, ORIGIN, [x, height - 0.004, z], [x, height + 0.002, z], radius * 0.55, flatPaint(VOODOO_COLORS.dark), { sides: 14 });
    pushHoop(out.painted, ORIGIN, [x, height * 0.8, z], radius * 0.66, 0.01, 'xz', flatPaint(style.band), 14);
  }
}

export function buildHerbBasket(out, style) {
  const { rng } = out;
  pushCylinder(out.painted, ORIGIN, [0, 0, 0], [0, style.height, 0], style.radius * 0.78, bark(out, shaded(style.weave, 0.7)), { sides: 16, taper: -0.25 });
  for (let i = 0; i <= 5; i += 1) {
    const t = i / 5;
    pushHoop(out.painted, ORIGIN, [0, 0.02 + (style.height - 0.02) * t, 0], style.radius * (0.8 + 0.22 * t), 0.018, 'xz', bark(out, shaded(style.weave, 0.85 + (i % 2) * 0.25)), 16);
  }
  for (let k = 0; k < 20; k += 1) {
    const turn = k * 2.4;
    const reach = style.radius * Math.sqrt(k / 20) * 1.05;
    pushPlacedBox(out.painted, ORIGIN, [Math.sin(turn) * reach, style.height + 0.04 + rng() * 0.06, Math.cos(turn) * reach], [0.045, 0.01, 0.15], flatPaint(shaded(style.leaf, 0.65 + rng() * 0.6)), { yaw: turn, tiltX: -0.5 - rng() * 0.5 });
  }
}

export function buildToadCage(out, style) {
  const { radius, height } = style;
  const iron = flatPaint(style.iron);
  pushCylinder(out.painted, ORIGIN, [0, 0, 0], [0, 0.04, 0], radius + 0.02, bark(out, style.wood), { sides: 16 });
  for (let k = 0; k < style.bars; k += 1) {
    const angle = (k / style.bars) * TAU;
    const [x, z] = [Math.sin(angle) * radius, Math.cos(angle) * radius];
    pushLimb(out.painted, [[x, 0.03, z], [x, height * 0.68, z], [x * 0.75, height * 0.88, z * 0.75], [0, height, 0]], [0.007, 0.007, 0.007, 0.007], iron, { sides: 5 });
  }
  for (const y of [0.05, height * 0.38, height * 0.68]) pushHoop(out.painted, ORIGIN, [0, y, 0], radius, 0.01, 'xz', iron, 16);
  pushHoop(out.painted, ORIGIN, [0, height + 0.05, 0], 0.05, 0.009, 'xy', iron, 10);
  pushLump(out.painted, [0, 0.12, -0.12], [0, 0.14, 0.11], 0.09, style.toad);
  pushLump(out.painted, [0, 0.09, -0.06], [0, 0.1, 0.1], 0.075, style.belly);
  for (const side of [-1, 1]) {
    pushLump(out.painted, [side * 0.05, 0.175, 0.05], [side * 0.05, 0.215, 0.055], 0.024, shaded(style.toad, 1.2));
    pushLump(out.painted, [side * 0.056, 0.192, 0.07], [side * 0.056, 0.206, 0.074], 0.012, VOODOO_COLORS.dark);
    pushLump(out.painted, [side * 0.085, 0.06, -0.1], [side * 0.1, 0.09, 0], 0.04, shaded(style.toad, 0.8));
    pushLump(out.painted, [side * 0.07, 0.05, 0.05], [side * 0.08, 0.06, 0.12], 0.02, shaded(style.toad, 0.8));
  }
}

export function buildBooks(out, style) {
  const { rng } = out;
  let y = 0;
  for (let i = 0; i < style.count; i += 1) {
    const thick = 0.04 + rng() * 0.03;
    const [w, d] = [0.3 - i * 0.02 + rng() * 0.03, 0.22 - i * 0.012 + rng() * 0.02];
    const turn = { yaw: (rng() - 0.5) * 0.7 };
    const cover = flatPaint(style.covers[i % style.covers.length]);
    pushPlacedBox(out.painted, ORIGIN, [0, y + thick / 2, 0], [w - 0.02, thick - 0.012, d - 0.02], flatPaint(style.paper), turn);
    for (const lift of [0.004, thick - 0.004]) pushPlacedBox(out.painted, ORIGIN, [0, y + lift, 0], [w, 0.008, d], cover, turn);
    pushPlacedBox(out.painted, { x: 0, y: 0, z: 0, yaw: turn.yaw }, [-w / 2 + 0.004, y + thick / 2, 0], [0.01, thick, d], cover);
    y += thick;
  }
}
