// Kruhová obydlí nad lávkami. Po vstupu mizí listová střecha a horní část stěn, vybavení zůstává.
import { pushBox, pushCylinder, pushHoop, pushSheet, flatPaint } from '../../utils/buildingGeometry.js';

const TAU = Math.PI * 2;
const ORIGIN = { x: 0, y: 0, z: 0 };
const CANE = [0.59, 0.46, 0.32];
const BARK = [0.34, 0.24, 0.17];
const BONE = [0.77, 0.7, 0.56];
const shade = (color, amount) => color.map((v) => v * amount);
const radial = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];

function box(plan, center, size, color, yaw = 0, tiltZ = 0) {
  pushBox(plan.painted, { center, size, yaw, tiltZ }, flatPaint(color), 1);
}

function pole(plan, a, b, radius, color = CANE) {
  pushCylinder(plan.logs, ORIGIN, a, b, radius, flatPaint(color), { sides: 7 });
}

function thatch(plan, radius, eave, rise, leaves) {
  const rows = Math.ceil(radius / 0.68);
  const point = (angle, t, lift) => radial(angle, radius * t, eave + rise * (1 - t) + lift);
  pushSheet(plan.painted, 40, 1, (u, v) => point(TAU * u, 0.01 + v * 0.91, -0.07), flatPaint(shade(leaves, 0.52)));
  for (let row = rows; row > 0; row--) {
    const edge = row / rows;
    const start = Math.max(0.005, edge - 1.35 / rows);
    const count = Math.ceil(TAU * edge * radius / 0.32);
    for (let i = 0; i < count; i++) {
      const angle = TAU * (i + row * 0.43) / count;
      const end = edge + (plan.rng() - 0.45) * 0.35 / radius;
      const drift = (plan.rng() - 0.5) * 0.25;
      const tint = shade(leaves, 0.74 + plan.rng() * 0.46);
      pushSheet(plan.painted, 4, 3, (u, v) => {
        const fold = 1 - Math.abs(2 * u - 1);
        const t = start + (end - start) * v - (1 - fold) * v ** 4 * 0.13 / radius;
        const a = angle + TAU / count * ((u - 0.5) * (1.7 - 0.55 * v) + drift * v);
        return point(a, t, fold * 0.064 + (rows - row) * 0.065 - 0.19 * v ** 3);
      }, flatPaint(tint));
    }
  }
}

function basket(plan, x, z, size, full) {
  const y = size * 1.55;
  pushCylinder(plan.painted, ORIGIN, [x, 0, z], [x, y, z], size, flatPaint(CANE), { taper: 0.12 });
  for (const t of [0.25, 0.7, 1]) pushHoop(plan.painted, ORIGIN, [x, y * t, z], size * (1.11 - t * 0.12), 0.024, 'xz', flatPaint(BARK), 10);
  if (full) for (let i = 0; i < 7; i++) {
    const [dx, , dz] = radial(i * TAU / 7, size * 0.54, 0);
    pushCylinder(plan.painted, ORIGIN, [x + dx, y, z + dz], [x + dx * 1.3, y + size * (0.4 + plan.rng()), z + dz * 1.3], size * 0.21, flatPaint(i % 2 ? BONE : [0.4, 0.54, 0.16]), { sides: 6 });
  }
}

export function furnishVillageHome(plan, r, role, trim = BARK) {
  const back = -r * 0.68;
  const matWidth = Math.min(2.2, r * 0.94);
  box(plan, [0, 0.042, -0.12], [matWidth, 0.05, 1.4], CANE);
  for (const side of [-1, 1]) {
    for (const offset of [0.48, 0.59]) box(plan, [0, 0.072, -0.12 + side * offset], [matWidth, 0.015, 0.05], trim);
    for (let i = -2; i <= 2; i++) box(plan, [i * 0.28, 0.075, -0.12 + side * 0.31], [0.15, 0.016, 0.15], trim, Math.PI / 4);
  }
  basket(plan, -r * 0.72, 0.15, 0.29, role !== 'fishing');
  basket(plan, -r * 0.67, -0.48, 0.21, false);
  if (role === 'chief') {
    box(plan, [0, 0.28, back], [1.32, 0.56, 0.84], BARK);
    box(plan, [0, 0.59, back], [1.16, 0.08, 0.78], trim);
    for (let i = -4; i <= 4; i++) pole(plan, [i * 0.15, 0, back - 0.36], [i * 0.21, 2.1 - Math.abs(i) * 0.21, back - 0.5], 0.086);
    box(plan, [0, 1.37, back - 0.3], [0.65, 0.65, 0.1], trim, 0, Math.PI / 4);
    box(plan, [0, 1.37, back - 0.23], [0.35, 0.35, 0.07], BONE, 0, Math.PI / 4);
  } else if (role === 'stores') {
    for (let i = -1; i <= 1; i++) basket(plan, i * 0.72, back + Math.abs(i) * 0.22, 0.34, true);
  } else if (role === 'healer' || role === 'weaving') {
    for (const x of [-0.71, 0.71]) pole(plan, [x, 0, back], [x, 1.65, back], 0.065);
    pole(plan, [-0.86, 1.58, back], [0.86, 1.58, back], 0.055);
    box(plan, [0, 0.68, back], [1.65, 0.12, 0.54], CANE);
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.18;
      if (role === 'weaving') box(plan, [x, 1.15, back], [0.18, 0.81, 0.045], i % 2 ? trim : BONE);
      else {
        pole(plan, [x, 1.58, back], [x, 1.27, back], 0.014);
        for (const side of [-1, 0, 1]) pole(plan, [x, 1.33, back], [x + 0.08 * side, 1.02 + plan.rng() * 0.14, back + plan.rng() * 0.09], 0.045, shade(trim, 0.7 + plan.rng()));
      }
    }
  } else if (role === 'fishing') {
    for (let i = -5; i <= 5; i++) {
      pole(plan, [i * 0.19, 0.18, back], [i * 0.19, 1.5, back], 0.013);
      pole(plan, [-0.95, 0.84 + i * 0.13, back], [0.95, 0.84 + i * 0.13, back], 0.013);
    }
    for (const x of [-1, 1]) pole(plan, [x, 0, back], [x, 1.65, back], 0.06);
  } else {
    box(plan, [0, 0.14, back], [1.95, 0.26, 0.83], CANE);
    box(plan, [-0.68, 0.33, back], [0.43, 0.15, 0.66], BONE);
    box(plan, [0.42, 0.29, back], [0.94, 0.06, 0.85], trim);
  }
  plan.blocks.push({ alongX: true, at: back, from: -0.92, to: 0.92, half: 0.36, bottom: 0, top: 1.5 });
  plan.blocks.push({ alongX: false, at: -r * 0.7, from: -0.48, to: 0.15, half: 0.25, bottom: 0, top: 0.45 });
}

export function buildVillageHome(system, plan, deck) {
  const { role } = deck.home;
  const [x0, z0, x1, z1] = deck.area;
  const r = Math.min(x1 - x0, z1 - z0) / 2 - 0.41;
  const chief = role === 'chief';
  const open = role === 'stores';
  const trim = chief ? BONE : BARK;
  const h = chief ? 2.95 : open ? 2.15 : 2.45;
  const gap = Math.asin((open ? 1.48 : 0.91) / r);
  const panels = 14;
  const angle = (i) => gap + (TAU - 2 * gap) * i / panels;
  plan.lowerTop = h;
  plan.wallRoom = { x0: -r, x1: r, z0: -r, z1: r };
  plan.outline = Array.from({ length: 32 }, (_, i) => {
    const [x, , z] = radial(i * TAU / 32, r + 0.35, 0);
    return [x, z];
  });
  plan.exit = { inside: r - 0.75, outside: r + 0.45, half: 0.48 };
  furnishVillageHome(plan, r, role, trim);
  for (let i = 0; i <= panels; i++) {
    const a = angle(i);
    const [x, , z] = radial(a, r, 0);
    pole(plan, [x, 0, z], [x, 0.62, z], 0.095);
    if (i === panels) break;
    const b = angle(i + 1);
    const mid = (a + b) / 2;
    const length = 2 * r * Math.sin((b - a) / 2);
    const d = r * Math.cos((b - a) / 2);
    for (let j = 0; j < 5; j++) {
      const [px, , pz] = radial(a + (b - a) * j / 5, r, 0);
      plan.blocks.push({ alongX: true, at: pz, from: px - 0.1, to: px + 0.1, half: 0.12, bottom: -0.2, top: h });
    }
    box(plan, radial(mid, d, 0.28), [length, 0.56, 0.09], shade(CANE, 0.73), mid);
    pole(plan, radial(a, r, 0.57), radial(b, r, 0.57), 0.055);
  }
  system.useLayer(plan, 'roof');
  for (let i = 0; i <= panels; i++) {
    const a = angle(i);
    pole(plan, radial(a, r, 0.58), radial(a, r, h + 0.1), 0.094);
    if (i === panels) break;
    const b = angle(i + 1);
    const mid = (a + b) / 2;
    const length = 2 * r * Math.sin((b - a) / 2);
    const d = r * Math.cos((b - a) / 2);
    if (!open) {
      const window = i === 3 || i === 10;
      for (let j = 0; j < 14; j++) {
        const y = 0.57 + (h - 0.57) * (j + 0.5) / 14;
        if (window && y > 1 && y < 1.82) continue;
        box(plan, radial(mid, d + (j % 2) * 0.012, y), [length, (h - 0.57) / 14, 0.075], j === 2 || j === 11 ? trim : shade(CANE, 0.75 + plan.rng() * 0.38), mid);
      }
    }
    pole(plan, radial(a, r, h), radial(b, r, h), 0.085);
  }
  const lintel = r * Math.cos(gap);
  pole(plan, [-1.22, h - 0.2, lintel], [1.22, h - 0.2, lintel], 0.09);
  box(plan, [0, h - 0.2, lintel + 0.09], [0.5, 0.5, 0.1], trim, 0, Math.PI / 4);
  box(plan, [0, h - 0.2, lintel + 0.16], [0.25, 0.25, 0.07], BONE, 0, Math.PI / 4);
  const leaves = role === 'healer' ? [0.42, 0.41, 0.29] : chief ? [0.58, 0.49, 0.36] : [0.49, 0.41, 0.29];
  const rise = chief ? 2.1 : open ? 1.24 : 1.77;
  thatch(plan, r + 0.61, h - 0.24, rise, leaves);
  if (chief) thatch(plan, r * 0.73, h + 1.08, 1.95, shade(leaves, 0.9));
  const peak = h + (chief ? 3.03 : rise - 0.24);
  pole(plan, [0, peak - 0.24, 0], [0, peak + 0.7, 0], 0.12, BARK);
  for (const y of [0.28, 0.44]) pushHoop(plan.painted, ORIGIN, [0, peak + y, 0], 0.135, 0.052, 'xz', flatPaint(trim));
  if (chief) box(plan, [0, peak + 0.92, 0], [0.56, 0.56, 0.13], trim, 0, Math.PI / 4);
}
