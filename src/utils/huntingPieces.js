// Lovecké kusy: slaměný terč na trojnožce, stojan s luky a šípy a stopy kance v hlíně.
// Tvar vybírá `form` u kusu v katalogu nábytku, barvy a rozměry má styl `hunting`.
import { flatPaint, pushCylinder, pushPlacedBox } from './buildingGeometry.js';
import { shaded } from './furnitureParts.js';

function buildTarget(out, style, place) {
  const { radius, thick, center, rings, arrows } = style.target;
  const wood = shaded(out, style);
  for (const side of [-1, 1]) pushCylinder(out.planks, place, [side * 0.48, -0.1, 0.12], [side * 0.12, center + radius + 0.12, -0.02], 0.035, wood, { sides: 7, tile: style.tile });
  pushCylinder(out.planks, place, [0, -0.1, -0.62], [0, center + radius + 0.05, -0.08], 0.035, wood, { sides: 7, tile: style.tile });
  pushCylinder(out.painted, place, [0, center, -thick / 2], [0, center, thick / 2], radius, flatPaint(style.straw), { sides: 24, bulge: 0.04, segments: 3 });
  rings.forEach(([size, color], index) => {
    const half = thick / 2 + 0.006 * (index + 1);
    pushCylinder(out.painted, place, [0, center, -half], [0, center, half], radius * size, flatPaint(color), { sides: 24 });
  });
  for (const [x, y, tilt] of arrows) {
    pushCylinder(out.painted, place, [x, center + y, thick / 2 - 0.06], [x + tilt, center + y + 0.05, thick / 2 + 0.5], 0.011, flatPaint(style.shaft), { sides: 5 });
    pushCylinder(out.painted, place, [x + tilt * 0.8, center + y + 0.04, thick / 2 + 0.39], [x + tilt, center + y + 0.05, thick / 2 + 0.51], 0.026, flatPaint(style.feather), { sides: 4 });
  }
}

function pushBow(out, style, place, x, lean) {
  const { height, bend } = style.rack.bow;
  const steps = 10;
  const at = (i) => {
    const t = (i / steps) * 2 - 1;
    return [x + bend * (1 - t * t), 0.06 + (i / steps) * height, lean[0] + (i / steps) * (lean[1] - lean[0])];
  };
  const paint = flatPaint(style.yew);
  for (let i = 0; i < steps; i += 1) pushCylinder(out.painted, place, at(i), at(i + 1), Math.abs(i - 4.5) < 1 ? 0.024 : 0.016, paint, { sides: 6 });
  pushCylinder(out.painted, place, at(0), at(steps), 0.004, flatPaint(style.string), { sides: 4 });
}

function buildRack(out, style, place) {
  const { width, height, arrows } = style.rack;
  const wood = shaded(out, style);
  for (const side of [-1, 1]) {
    pushCylinder(out.planks, place, [side * width / 2, -0.15, 0], [side * width / 2, height + 0.08, 0], 0.045, wood, { sides: 7, tile: style.tile });
    pushCylinder(out.planks, place, [side * width / 2, -0.05, 0.42], [side * width / 2, height * 0.7, 0], 0.03, wood, { sides: 6, tile: style.tile });
  }
  pushCylinder(out.planks, place, [-width / 2 - 0.1, height, 0], [width / 2 + 0.1, height, 0], 0.04, wood, { sides: 7, tile: style.tile });
  for (const x of [-0.5, -0.15]) pushBow(out, style, place, x, [0.3, 0.06]);
  const basket = [0.42, 0.2];
  pushCylinder(out.painted, place, [basket[0], 0, basket[1]], [basket[0], 0.42, basket[1]], 0.13, flatPaint(style.leather), { sides: 12, bulge: 0.08, segments: 4 });
  for (let i = 0; i < arrows; i += 1) {
    const angle = (i / arrows) * Math.PI * 2;
    const spread = 0.04 + out.rng() * 0.05;
    const top = [basket[0] + Math.sin(angle) * (spread + 0.05), 0.78 + out.rng() * 0.08, basket[1] + Math.cos(angle) * (spread + 0.05)];
    const foot = [basket[0] + Math.sin(angle) * spread, 0.3, basket[1] + Math.cos(angle) * spread];
    pushCylinder(out.painted, place, foot, top, 0.009, flatPaint(style.shaft), { sides: 5 });
    pushCylinder(out.painted, place, [top[0], top[1] - 0.12, top[2]], top, 0.024, flatPaint(style.feather), { sides: 4 });
  }
}

function buildTracks(out, style, place) {
  const { soil, print, stride, spread, count } = style.tracks;
  for (let i = 0; i < count; i += 1) {
    const x = (i % 2 ? spread : -spread) + (out.rng() - 0.5) * 0.05;
    const z = (i - (count - 1) / 2) * stride;
    pushCylinder(out.painted, place, [x, -0.05, z], [x, 0.1, z], 0.2, flatPaint(soil), { sides: 12, taper: 0.8 });
    for (const side of [-1, 1]) pushPlacedBox(out.painted, place, [x + side * 0.045, 0.1, z], [0.065, 0.012, 0.19], flatPaint(print));
  }
}

const FORMS = { target: buildTarget, rack: buildRack, tracks: buildTracks };

export function buildHuntingPiece(out, piece, style, place) {
  FORMS[piece.form](out, style, place);
}
