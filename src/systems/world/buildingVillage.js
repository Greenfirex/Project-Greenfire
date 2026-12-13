// Vstupní brána, bubny, ohniště a kánoe v osadě na ostrůvcích.
import { placeAlongX, placeUpright, pushBox, pushCylinder, pushSweep, pushHoop, roughLog, flatPaint } from '../../utils/buildingGeometry.js';

const WOOD = [0.53, 0.38, 0.24];
const HIDE = [0.32, 0.22, 0.16];
const IVORY = [0.72, 0.64, 0.49];

export function villageDetails(system, plan, walk) {
  villageHearth(plan);
  villageGate(system, plan, walk.gate);
  for (const [x, z, r] of walk.drums || []) {
    const origin = { x, y: plan.groundAt(x, z), z };
    const h = r * 2.45;
    pushCylinder(plan.logs, origin, [0, 0, 0], [0, h, 0], r, flatPaint(WOOD), { sides: 14 });
    pushCylinder(plan.painted, origin, [0, h, 0], [0, h + 0.045, 0], r, flatPaint(IVORY));
    for (const y of [0.08, h - 0.08]) pushHoop(plan.painted, origin, [0, y, 0], r, 0.04, 'xz', flatPaint(HIDE));
    for (let i = 0; i < 16; i++) {
      const point = (k) => [Math.cos(k * Math.PI / 8) * (r + 0.024), k % 2 ? 0.08 : h - 0.08, Math.sin(k * Math.PI / 8) * (r + 0.024)];
      pushCylinder(plan.painted, origin, point(i), point(i + 1), 0.015, flatPaint(IVORY), { sides: 4, caps: false });
    }
    system.addBlock(plan, placeAlongX(z), x - r, x + r, origin.y, origin.y + h, r);
  }
  if (!walk.canoe) return;
  const [x, z] = walk.canoe;
  const y = system.waterLevelAt(plan.root.position.x + x, plan.root.position.z + z);
  if (!Number.isFinite(y)) return;
  const wood = flatPaint([0.58, 0.34, 0.18]);
  const slices = Array.from({ length: 15 }, (_, i) => {
    const t = (i - 7) / 7;
    return { along: t * 2.15, width: 0.49 - 0.445 * t ** 4, lift: 0.45 * t ** 4 };
  });
  for (const side of [-1, 0, 1]) {
    const rings = slices.map(({ along, width, lift }) => {
      const base = y + lift - 0.12;
      const foot = side * width * 0.65;
      const rim = side * width;
      const cross = side ? [[foot, 0], [rim, 0.46], [rim - side * 0.07, 0.46], [foot - side * 0.06, 0]]
        : [[-width * 0.65, 0], [width * 0.65, 0], [width * 0.65, 0.1], [-width * 0.65, 0.1]];
      return { along, points: cross.map(([u, v]) => [x + along, base + v, z + u]) };
    });
    pushSweep(plan.logs, rings, wood, (face, u, v) => [v, u * 0.4]);
  }
  for (const offset of [-0.91, 0.64]) pushBox(plan.logs, { center: [x + offset, y + 0.27, z], size: [0.26, 0.09, 0.84] }, wood, 1);
  pushCylinder(plan.logs, { x, y, z }, [-1.22, 0.36, -0.29], [1.03, 0.36, 0.3], 0.033, wood);
  pushBox(plan.logs, { center: [x - 1.26, y + 0.36, z - 0.3], size: [0.49, 0.05, 0.18], yaw: -0.26 }, wood, 1);
  pushCylinder(plan.painted, { x, y, z }, [1.72, 0.4, 0.18], [1.72, 1.33, 1.82], 0.024, flatPaint(WOOD));
}

function villageHearth(plan) {
  const place = { x: 0, y: plan.groundAt(0, 0), z: 0 };
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3;
    const x = Math.sin(a);
    const z = Math.cos(a);
    pushCylinder(plan.logs, place, [x * 0.79, 0, z * 0.79], [-x * 0.14, 1.88, -z * 0.14], 0.049, flatPaint(WOOD));
  }
  const clay = flatPaint([0.31, 0.15, 0.09]);
  pushCylinder(plan.painted, place, [0, 0.7, 0], [0, 1.01, 0], 0.29, clay, { sides: 14, bulge: 0.14 });
  pushCylinder(plan.painted, place, [0, 1.01, 0], [0, 1.02, 0], 0.25, flatPaint([0.14, 0.07, 0.04]));
  pushHoop(plan.painted, place, [0, 1.015, 0], 0.28, 0.036, 'xz', clay);
  for (const side of [-1, 1]) pushCylinder(plan.painted, place, [side * 0.29, 0.96, 0], [0, 1.62, 0], 0.018, flatPaint(IVORY));
  for (const y of [1.56, 1.62, 1.68]) pushHoop(plan.painted, place, [0, y, 0], 0.088, 0.026, 'xz', flatPaint(IVORY));
}

function villageGate(system, plan, [from, to, z]) {
  const place = placeAlongX(z);
  const x = (from + to) / 2;
  const deck = plan.walk.find((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);
  if (!deck) return;
  const y = deck.y;
  const top = y + 3.45;
  const radius = 0.23;
  for (const at of [from, to]) {
    const [px, , pz] = place(at, 0, 0);
    const base = plan.groundAt(px, pz) - 0.5;
    const log = roughLog(plan.rng, plan.walls, base, top + 0.55, 0, radius, 4);
    system.addLog(plan, log, placeUpright(px, pz), system.logShade(plan));
    system.addBlock(plan, place, at - radius, at + radius, base, log.to, radius);
    const post = { x: px, y, z: pz };
    for (const [height, color] of [[0.45, HIDE], [0.56, IVORY], [1.32, WOOD], [1.41, HIDE], [top - y - 0.32, WOOD], [top - y + 0.32, WOOD]]) {
      pushCylinder(plan.painted, post, [0, height, 0], [0, height + 0.075, 0], radius * 1.16, () => color, { sides: 10 });
    }
    for (const sign of [-1, 1]) {
      pushCylinder(plan.painted, post, [-0.27, top - y + sign * 0.3, -radius], [0.27, top - y - sign * 0.3, -radius], 0.035, () => IVORY);
    }
  }
  for (const lift of [0, 0.38]) {
    const beam = roughLog(plan.rng, plan.walls, from - 0.52, to + 0.52, top + lift, radius * 0.8, 3);
    system.addLog(plan, beam, place, system.logShade(plan));
  }
  const size = 0.85;
  for (const [scale, color] of [[1, HIDE], [0.67, IVORY], [0.44, WOOD], [0.26, HIDE]]) {
    pushBox(plan.painted, { center: place(x, top + size * 0.22, 0), size: [size * scale, size * scale, 0.54 - scale * 0.14], tiltZ: Math.PI / 4 }, () => color, 1);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const at = x + side * (size * 0.7 + i * 0.21);
      const length = 0.46 + i * 0.17;
      pushBox(plan.painted, { center: place(at, top - length / 2, 0), size: [0.15, length, 0.04] }, () => i % 2 ? WOOD : HIDE, 1);
    }
  }
}
