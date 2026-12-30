// Pobořená krypta v ruinách svatyně: ulámané zdi bez střechy s portálem, uvnitř sarkofág s odsuvným víkem
// a pod ním schody do podzemí. Schody vedou jámou v terénu (nižší buňky v mapě) ke vchodu do jeskyně pod ruinami.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { createBuffer, flatPaint, pushCylinder } from '../../utils/buildingGeometry.js';

const DEEP = 6;
const PORTAL_FOOT = 0.9;
const LINTEL = 0.5;
const HOP_GUARD = 1.4;
const BODY_ROOM = 3;
const EMBLEM = [[0.62, 0.14, [0.45, 0.43, 0.37]], [0.5, 0.17, [0.15, 0.15, 0.13]], [0.26, 0.21, [0.45, 0.43, 0.37]], [0.12, 0.24, [0.1, 0.1, 0.09]]];

function topAt(tops, share) {
  const last = tops.length - 1;
  const spot = Math.max(0, Math.min(last, share * last));
  const i = Math.min(last - 1, Math.floor(spot));
  return tops[i] + (tops[i + 1] - tops[i]) * (spot - i);
}

function courses(system, plan, run, from, to) {
  const { rng, crypt } = plan;
  const { course, length } = crypt.block;
  const count = Math.max(1, Math.round((to - from) / length));
  const pitch = (to - from) / count;
  const rows = Math.ceil((Math.max(...run.tops) + 0.3) / course);
  for (let row = 0; row < rows; row += 1) {
    const shift = row % 2 && count > 1 ? pitch / 2 : 0;
    const y = (row + 0.5) * course - 0.3;
    for (let i = 0; i < count + (shift ? 1 : 0); i += 1) {
      const start = Math.max(from, from + i * pitch - shift);
      const end = Math.min(to, from + (i + 1) * pitch - shift);
      const middle = (start + end) / 2;
      const top = topAt(run.tops, (middle - run.from) / (run.to - run.from));
      if (y > top) continue;
      const loose = y + course > top;
      const span = end - start - 0.025;
      const thick = crypt.wall + (rng() - 0.5) * 0.05;
      const center = run.alongX ? [middle, y, run.at] : [run.at, y, middle];
      system.ruinStone(plan, center, run.alongX ? [span, course - 0.02, thick] : [thick, course - 0.02, span], loose ? (rng() - 0.5) * 0.12 : 0, plan.stone.tint, loose ? 0.5 + rng() * 0.4 : rng() * 0.35, loose ? 0.8 : 0.3);
      if (loose && rng() < crypt.vines) {
        const out = run.at + run.outward * (thick / 2 + 0.03);
        system.addVineAnchor(plan, run.alongX ? middle : out, y + course / 2, run.alongX ? out : middle, run.alongX ? 0 : run.outward, run.alongX ? run.outward : 0, 0.6 + rng() * 0.9, 1, 'wall');
      }
    }
  }
  plan.blocks.push({ alongX: run.alongX, at: run.at, from, to, bottom: run.under ?? -1, top: Math.max(HOP_GUARD, ...run.tops), half: crypt.wall / 2 });
}

function walls(system, plan) {
  const { half, south, north, door, wall: thick, tops } = plan.crypt;
  const out = thick / 2;
  const edge = half + thick;
  const front = { alongX: true, at: south - out, outward: -1, from: -edge, to: edge, tops: tops.south };
  courses(system, plan, front, -edge, -door.half);
  courses(system, plan, front, door.half, edge);
  courses(system, plan, { alongX: true, at: north + out, outward: 1, from: -edge, to: edge, tops: tops.north, under: -0.3 }, -edge, edge);
  for (const side of [-1, 1]) {
    courses(system, plan, { alongX: false, at: side * (half + out), outward: side, from: south, to: north, tops: side < 0 ? tops.west : tops.east }, south, north);
  }
}

export function emblem(buffer, place, out, size) {
  for (const [radius, depth, color] of EMBLEM) {
    pushCylinder(buffer, place, [0, 0, 0], out.map((value) => value * depth * size), radius * size, flatPaint(color), { sides: 18 });
  }
}

function portal(system, plan) {
  const { south, door, wall: thick } = plan.crypt;
  const face = south - thick;
  const { tint, slabTint } = plan.stone;
  for (const side of [-1, 1]) {
    const x = side * (door.half + 0.36);
    system.ruinStone(plan, [x, 0.12, face - 0.3], [0.86, 0.5, 0.86], 0, slabTint, 0.4, 0.2);
    system.ruinStone(plan, [x, 0.36 + (PORTAL_FOOT - 0.36) / 2, face - 0.28], [0.62, PORTAL_FOOT - 0.36, 0.62], 0, tint, 0.3, 0.2);
    plan.blocks.push({ alongX: true, at: face - 0.3, from: x - 0.43, to: x + 0.43, bottom: -1, top: door.height, half: 0.43 });
  }
  for (const side of [-1, 1]) {
    const x = side * (door.half + 0.36);
    const rows = 3;
    const height = (door.height - PORTAL_FOOT) / rows;
    for (let i = 0; i < rows; i += 1) system.ruinStone(plan, [x, PORTAL_FOOT + (i + 0.5) * height, face - 0.28], [0.62, height - 0.02, 0.62], 0, tint, 0.15, 0.4);
  }
  system.ruinStone(plan, [0, door.height + LINTEL / 2, south - thick / 2 - 0.2], [door.half * 2 + 1.5, LINTEL, thick + 0.5], 0, slabTint, 0.35, 0.15);
  system.ruinStone(plan, [0, door.height + LINTEL + 0.12, face - 0.2], [door.half * 2 + 2, 0.24, 0.9], 0, tint, 0.6, 0.15);
  const sign = { x: 0, y: door.height + LINTEL + 0.62, z: face - 0.02 };
  emblem(plan.painted, sign, [0, 0, -1], 0.62);
}

function floor(system, plan) {
  const { half, south, north, door, wall: thick, tomb } = plan.crypt;
  const inner = tomb.half + tomb.wall;
  const tile = 0.9;
  const cols = Math.round((half * 2) / tile);
  const rows = Math.round((north - south) / tile);
  const [w, d] = [(half * 2) / cols, (north - south) / rows];
  for (let i = 0; i < cols; i += 1) {
    for (let j = 0; j < rows; j += 1) {
      let [x0, z0] = [-half + i * w, south + j * d];
      let [x1, z1] = [x0 + w, z0 + d];
      if (z1 > tomb.from + tomb.wall && z0 < tomb.to - tomb.wall && x1 > -tomb.half && x0 < tomb.half) {
        if (x0 < -inner + 0.02) x1 = Math.min(x1, -tomb.half);
        else if (x1 > inner - 0.02) x0 = Math.max(x0, tomb.half);
        else if (z0 < tomb.from + tomb.wall) z1 = tomb.from + tomb.wall;
        else if (z1 > tomb.to - tomb.wall) z0 = tomb.to - tomb.wall;
        else continue;
      }
      if (x1 - x0 < 0.08 || z1 - z0 < 0.08) continue;
      const sink = plan.rng() * 0.02;
      system.ruinStone(plan, [(x0 + x1) / 2, -0.13 - sink, (z0 + z1) / 2], [x1 - x0 - 0.02, 0.26, z1 - z0 - 0.02], 0, plan.stone.slabTint, plan.rng() * 0.3, 0.1);
    }
  }
  system.ruinStone(plan, [0, -0.13, south - thick / 2 - 0.2], [door.half * 2, 0.26, thick + 0.4], 0, plan.stone.slabTint, 0.3, 0.1);
  plan.walk.push(
    { x0: -half, x1: -inner, z0: south, z1: north, y: 0 },
    { x0: inner, x1: half, z0: south, z1: north, y: 0 },
    { x0: -inner, x1: inner, z0: south, z1: tomb.from, y: 0 },
    { x0: -inner, x1: inner, z0: tomb.to - tomb.wall, z1: north, y: 0 },
    { x0: -door.half, x1: door.half, z0: south - thick - 0.4, z1: south, y: 0 },
  );
}

function stairs(system, plan) {
  const { tomb, shaft } = plan.crypt;
  const { slabTint, tint } = plan.stone;
  const start = tomb.from + tomb.wall;
  const count = Math.round((tomb.rim + shaft.depth) / 0.26);
  const rise = (tomb.rim + shaft.depth) / count;
  const run = (shaft.end - start) / (count - 1);
  for (let i = 0; i < count - 1; i += 1) {
    const y = tomb.rim - rise * (i + 1);
    const z0 = start + i * run;
    system.ruinStone(plan, [0, y - 0.4, z0 + run / 2 - 0.02], [tomb.half * 2, 0.8, run + 0.06], 0, slabTint, 0.1, 0.15);
    plan.walk.push({ x0: -tomb.half, x1: tomb.half, z0, z1: z0 + run, y });
  }
  const rows = 8;
  const height = (shaft.depth + 0.4) / rows;
  for (const side of [-1, 1]) {
    for (let row = 0; row < rows; row += 1) {
      const pieces = 5 + (row % 2);
      const length = (shaft.end - start + 0.3) / pieces;
      for (let i = 0; i < pieces; i += 1) {
        system.ruinStone(plan, [side * (tomb.half + 0.2 + plan.rng() * 0.02), -0.02 - (row + 0.5) * height, start - 0.3 + (i + 0.5) * length], [0.4, height - 0.015, length - 0.02], 0, tint, 0.1, 0.1);
      }
    }
    plan.blocks.push({ alongX: false, at: side * (tomb.half + 0.2), from: tomb.from, to: shaft.end, bottom: -DEEP, top: -0.3, half: 0.2 });
  }
}

function tombBox(system, plan) {
  const { tomb } = plan.crypt;
  const { slabTint, tint } = plan.stone;
  const x = tomb.half + tomb.wall / 2;
  const length = tomb.to - tomb.from;
  const middle = (tomb.from + tomb.to) / 2;
  for (const side of [-1, 1]) {
    system.ruinStone(plan, [side * x, tomb.rim / 2, middle], [tomb.wall, tomb.rim, length], 0, slabTint, 0.1, 0);
    system.ruinStone(plan, [side * (x + 0.04), 0.1, middle], [tomb.wall + 0.14, 0.2, length + 0.12], 0, tint, 0.3, 0);
    for (let i = 0; i < 3; i += 1) {
      system.ruinStone(plan, [side * (x + tomb.wall / 2 + 0.01), tomb.rim / 2 + 0.05, tomb.from + (i + 0.5) * (length / 3)], [0.07, tomb.rim - 0.4, length / 3 - 0.24], 0, tint, 0, 0);
    }
    plan.blocks.push({ alongX: false, at: side * x, from: tomb.from, to: tomb.to, bottom: -0.3, top: HOP_GUARD, half: tomb.wall / 2 });
  }
  for (const z of [tomb.from + tomb.wall / 2, tomb.to - tomb.wall / 2]) {
    system.ruinStone(plan, [0, tomb.rim / 2, z], [tomb.half * 2, tomb.rim, tomb.wall], 0, slabTint, 0.1, 0);
  }
  plan.blocks.push({ alongX: true, at: tomb.to - tomb.wall / 2, from: -x, to: x, bottom: 0, top: HOP_GUARD, half: tomb.wall / 2 });
  const wide = tomb.half + tomb.wall;
  plan.walk.push({ x0: -tomb.half, x1: tomb.half, z0: tomb.from, z1: tomb.from + tomb.wall, y: tomb.rim });
  tomb.steps.forEach((y, i) => {
    const z1 = tomb.from - tomb.tread * (tomb.steps.length - 1 - i);
    system.ruinStone(plan, [0, y / 2, z1 - tomb.tread / 2], [wide * 2 + 0.3, y, tomb.tread], 0, slabTint, 0.25, 0.1);
    plan.walk.push({ x0: -wide - 0.15, x1: wide + 0.15, z0: z1 - tomb.tread, z1, y });
  });
}

function lid(system, plan) {
  const { tomb } = plan.crypt;
  const { size, motion } = tomb.lid;
  const [width, thick, length] = size;
  const middle = (tomb.from + tomb.to) / 2;
  const buffer = createBuffer();
  const frame = plan.stones;
  plan.stones = buffer;
  const stone = (center, dims, moss = 0) => system.ruinStone(plan, center, dims, 0, plan.stone.slabTint, moss, 0);
  const mark = length / 2 - 0.92;
  const [ribFrom, ribTo] = [0.4 - length / 2, mark - 0.55];
  stone([0, thick / 2, 0], size, 0.1);
  stone([0, thick + 0.05, 0], [width - 0.4, 0.1, length - 0.4], 0.05);
  stone([0, thick + 0.12, (ribFrom + ribTo) / 2], [0.16, 0.06, ribTo - ribFrom]);
  plan.stones = frame;
  const sign = createBuffer();
  emblem(sign, { x: 0, y: thick + 0.09, z: mark }, [0, 1, 0], 0.7);
  const node = new TransformNode(`${plan.name}_lid`, system.s);
  node.parent = plan.root;
  const home = new Vector3(0, tomb.rim, middle);
  node.position.copyFrom(home);
  const spot = Vector3.TransformCoordinates(new Vector3(0, 0, (tomb.from + tomb.to) / 2 - 1), plan.world);
  const tip = Math.asin((tomb.rim - 0.06) / width);
  const door = {
    id: `${plan.name}:lid`, kind: 'slide', building: plan.key, node, home, axis: new Vector3(1, 0, 0), once: true,
    slide: tomb.half + tomb.wall + (width / 2) * Math.cos(tip) - 0.12,
    tip: { angle: tip, drop: (width / 2) * Math.sin(tip) },
    style: motion, part: 'lower', pieces: [{ buffer, material: 'stone', handle: true }, { buffer: sign, material: 'paint' }],
    reach: tomb.reach, mesh: null, open: 0, goal: 0, x: spot.x, y: spot.y, z: spot.z,
  };
  plan.doorList.push(door);
  plan.blocks.push({ alongX: true, at: middle, from: -width / 2, to: width / 2, half: length / 2, bottom: -0.3, top: BODY_ROOM, door });
}

function debris(system, plan) {
  for (const [x, z, width, tall, deep, yaw] of plan.crypt.debris) {
    system.ruinStone(plan, [x, tall / 2 - 0.03, z], [width, tall, deep], yaw, plan.stone.tint, 0.5, 1.2);
  }
}

export function buildCrypt(system, plan, crypt) {
  plan.crypt = crypt;
  const { half, south, north } = crypt;
  plan.keepClear.push({ x0: -half - 1, x1: half + 1, z0: south - 1, z1: north + 1 });
  floor(system, plan);
  walls(system, plan);
  portal(system, plan);
  tombBox(system, plan);
  stairs(system, plan);
  lid(system, plan);
  debris(system, plan);
}
