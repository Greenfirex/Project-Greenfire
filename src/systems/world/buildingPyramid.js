// Stupňovitá svatyně na břehu delty. Portálem se vstupuje do komory pod odkrývanými patry.
import { flatPaint, pushBox, pushCylinder } from '../../utils/buildingGeometry.js';

const SANDSTONE = [0.68, 0.55, 0.35];
const SLATE = [0.24, 0.27, 0.23];

function sun(plan, y, z, size) {
  const place = { x: 0, y, z };
  for (const [radius, depth, tint] of [[1, 0.1, SANDSTONE], [0.76, 0.14, SLATE], [0.42, 0.18, SANDSTONE]]) {
    pushCylinder(plan.painted, place, [0, 0, 0], [0, 0, depth], radius * size, flatPaint(tint), { sides: 12 });
  }
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    pushBox(plan.painted, { center: [Math.sin(a) * size * 1.27, y + Math.cos(a) * size * 1.27, z + 0.06], size: [size * 0.19, size * 0.38, 0.1], tiltZ: -a }, flatPaint(SANDSTONE), 1);
  }
}

export function buildPyramid(system, plan, ruins) {
  plan.stone = ruins;
  const edge = plan.width / 2 - 0.4;
  const room = 3.25;
  const door = 1.16;
  const stone = (x, y, z, w, h, d, moss = 0, loose = 0) =>
    system.ruinStone(plan, [x, y, z], [w, h, d], 0, ruins.tint, moss, loose);
  const block = (x0, x1, z0, z1) => {
    plan.blocks.push({ alongX: true, at: (z0 + z1) / 2, from: x0, to: x1, half: (z1 - z0) / 2, bottom: -3, top: 9 });
  };
  for (const side of [-1, 1]) {
    const x = side * (room + edge) / 2;
    block(x - (edge - room) / 2, x + (edge - room) / 2, -edge, edge);
    const jamb = side * (door + room) / 2;
    block(jamb - (room - door) / 2, jamb + (room - door) / 2, room, edge);
  }
  block(-room, room, -edge, -room);
  plan.outline = [[-room, -room], [room, -room], [room, room], [door, room], [door, edge + 0.4], [-door, edge + 0.4], [-door, room], [-room, room]];
  plan.lowerTop = 3.1;
  plan.wallRoom = { x0: -room, x1: room, z0: -room, z1: room };
  plan.walk.push({ x0: -room, x1: room, z0: -room, z1: room, y: 0 }, { x0: -door, x1: door, z0: room, z1: edge, y: 0 });
  stone(0, -1.08, 0, edge * 2, 1.98, edge * 2, 0.4);
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    const tile = room * 2 / 7;
    stone(i * tile, -0.07, j * tile, tile - 0.018, 0.14, tile - 0.018, plan.rng() * 0.45, 0.25);
  }
  stone(0, -0.07, (room + edge) / 2, door * 2, 0.14, edge - room);
  stone(0, 0.31, -room - (edge - room) / 2, room * 2, 0.62, edge - room, 0.45);
  const steps = 9;
  const foot = edge + steps * 0.4;
  const ground = plan.groundAt(0, foot) + 0.14;
  for (let row = 0; row < 4; row++) {
    const z = foot + row + 0.5;
    const span = row === 3 ? 3.6 : 4.8;
    const count = row % 2 ? 7 : 8;
    const width = 2 * span / count;
    for (let i = 0; i < count; i++) {
      const rim = i === 0 || i === count - 1;
      stone((i + 0.5) * width - span, ground - 0.17, z, width - 0.03, 0.34, 0.97, rim ? 0.75 : 0.25, 0.35);
    }
    plan.walk.push({ x0: -span, x1: span, z0: z - 0.5, z1: z + 0.5, y: ground });
  }
  for (let i = 0; i < steps; i++) {
    const z0 = edge + i * (foot - edge) / steps;
    const z1 = edge + (i + 1) * (foot - edge) / steps;
    const y = ground * i / steps;
    stone(0, y - 1.4, (z0 + z1) / 2, 3.1, 2.8, z1 - z0, 0.28);
    plan.walk.push({ x0: -1.55, x1: 1.55, z0, z1, y });
    for (const side of [-1, 1]) stone(side * 1.78, y - 1.14, (z0 + z1) / 2, 0.46, 3.02, z1 - z0, 0.7);
  }
  for (const side of [-1, 1]) {
    block(side * 1.78 - 0.22, side * 1.78 + 0.22, edge, foot);
    stone(side * (edge + room) / 2, 0.31, 0, edge - room, 0.62, edge * 2, 0.45);
    stone(side * (room + door) / 2, 0.31, (room + edge) / 2, room - door, 0.62, edge - room, 0.45);
    for (let i = -2; i <= 2; i++) stone(side * 2.96, 0.56, i * 1.25, 0.54, 1.12, 0.58, 0.55, 0.5);
    block(side * 2.96 - 0.25, side * 2.96 + 0.25, -2.8, 2.8);
  }
  for (let i = 0; i < 3; i++) stone(0, 0.15 + i * 0.3, -1.8, 2.5 - i * 0.36, 0.3, 1.4 - i * 0.18, 0.28);
  block(-1.25, 1.25, -2.5, -1.1);
  stone(0, 1.58, -2.12, 1.3, 1.4, 0.39);
  sun(plan, 1.62, -1.93, 0.44);
  system.useLayer(plan, 'roof');
  for (let tier = 0; tier < 6; tier++) {
    const r = edge - tier * 0.98;
    const bottom = 0.6 + tier * 1.16;
    const opening = tier < 2;
    for (let row = 0; row < 3; row++) {
      const ledge = row === 2;
      const y = bottom + (ledge ? 1.04 : 0.23 + row * 0.46);
      const height = ledge ? 0.24 : 0.46;
      const span = r + (ledge ? 0.14 : 0);
      const depth = 1.3;
      for (let side = 0; side < 4; side++) {
        const run = (start, end) => {
          const count = Math.ceil((end - start) / (ledge ? 2.1 : 1.35));
          for (let i = 0; i < count; i++) {
            const length = (end - start) / count;
            const at = start + length * (i + 0.5);
            const out = span - depth / 2 + plan.rng() * 0.055;
            if (tier >= 4 && ledge && plan.rng() < 0.14) continue;
            const axis = side % 2 === 0;
            const cross = side < 2 ? out : -out;
            stone(axis ? at : cross, y, axis ? cross : at, axis ? length - 0.02 : depth, height, axis ? depth : length - 0.02, ledge ? 0.67 : 0.24, 0.48);
            if (ledge && plan.rng() < 0.41) {
              const edgeAt = Math.sign(cross) * (span + 0.07);
              system.addVineAnchor(plan, axis ? at : edgeAt, y + 0.09, axis ? edgeAt : at,
                axis ? 0 : Math.sign(cross), axis ? Math.sign(cross) : 0, 0.95 + plan.rng() * 0.85, 1, 'wall');
            }
          }
        };
        if (side === 0 && opening) {
          run(-span, -door);
          run(door, span);
        } else run(-span, span);
      }
    }
    if (!opening) stone(0, bottom + 0.55, 0, r * 2 - 0.8, 1.1, r * 2 - 0.8);
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 6; i++) stone(sign * 1.55, 0.29 + i * 0.58, edge + 0.04, 0.76, 0.57, 0.79, 0.15, 0.4);
    stone(sign * (door + 0.16), 1.69, (room + edge) / 2, 0.32, 2.24, edge - room);
    stone(sign * 1.23, 8.19, 0, 0.71, 1.4, 1.64, 0.52, 0.8);
  }
  stone(0, 3.14, edge - 0.83, 4.62, 0.84, 3.15, 0.38);
  stone(0, 8.99, 0, 3.65, 0.47, 2.05, 0.65, 1);
  stone(0, 8.22, 0, 1.8, 1.45, 1.63, 0.26);
  sun(plan, 3.32, edge + 0.77, 0.59);
  sun(plan, 8.22, 0.83, 0.58);
  system.useLayer(plan, 'lower');
  for (const sign of [-1, 1]) {
    const x = sign * 3.8;
    const z = edge + 1.15;
    const groundY = plan.groundAt(x, z);
    const rows = sign > 0 ? 5 : 3;
    for (let i = 0; i < rows; i++) {
      const size = i === 0 || i === rows - 1 ? 1.18 : 0.88;
      stone(x + i * 0.03, groundY + 0.26 + i * 0.52, z, size, 0.52, size, 0.65, 1.4);
    }
    block(x - 0.58, x + 0.58, z - 0.58, z + 0.58);
    for (let i = 0; i < 10; i++) {
      const px = x + sign * (plan.rng() * 2.8 - 0.6);
      const pz = z + plan.rng() * 1.9 - 0.54;
      stone(px, plan.groundAt(px, pz), pz, 0.38 + plan.rng() * 0.52, 0.45, 0.52, 0.7, 8);
    }
  }
}
