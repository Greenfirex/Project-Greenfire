// Pobořená krypta v ruinách svatyně: ulámané zdi bez střechy s portálem, uvnitř sarkofág s odsuvným víkem
// a pod ním schody do podzemí. Schody vedou jámou v terénu (nižší buňky v mapě) ke vchodu do jeskyně pod ruinami.
import { loadModel } from '../../utils/assetLoader.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { flatPaint, pushCylinder } from '../../utils/buildingGeometry.js';

const DEEP = 6;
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
  for (let middle = from + crypt.vineSpacing / 2; middle < to; middle += crypt.vineSpacing) {
    if (rng() >= crypt.vines) continue;
    const top = topAt(run.tops, (middle - run.from) / (run.to - run.from));
    const out = run.at + run.outward * (crypt.wall / 2 + 0.03);
    system.addVineAnchor(plan, run.alongX ? middle : out, top - 0.12, run.alongX ? out : middle, run.alongX ? 0 : run.outward, run.alongX ? run.outward : 0, 0.6 + rng() * 0.9, 1, 'wall');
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

function portal(plan) {
  const { south, door, wall: thick } = plan.crypt;
  const face = south - thick;
  for (const side of [-1, 1]) {
    const x = side * (door.half + 0.36);
    plan.blocks.push({ alongX: true, at: face - 0.3, from: x - 0.43, to: x + 0.43, bottom: -1, top: door.height, half: 0.43 });
  }
}

function floor(plan) {
  const { half, south, north, door, wall: thick, tomb } = plan.crypt;
  const inner = tomb.half + tomb.wall;
  plan.walk.push(
    { x0: -half, x1: -inner, z0: south, z1: north, y: 0 },
    { x0: inner, x1: half, z0: south, z1: north, y: 0 },
    { x0: -inner, x1: inner, z0: south, z1: tomb.from, y: 0 },
    { x0: -inner, x1: inner, z0: tomb.to - tomb.wall, z1: north, y: 0 },
    { x0: -door.half, x1: door.half, z0: south - thick - 0.4, z1: south, y: 0 },
  );
}

function stairs(plan) {
  const { tomb, shaft } = plan.crypt;
  const start = tomb.from + tomb.wall;
  const count = Math.round((tomb.rim + shaft.depth) / 0.26);
  const rise = (tomb.rim + shaft.depth) / count;
  const run = (shaft.end - start) / (count - 1);
  for (let i = 0; i < count - 1; i += 1) {
    const y = tomb.rim - rise * (i + 1);
    const z0 = start + i * run;
    plan.walk.push({ x0: -tomb.half, x1: tomb.half, z0, z1: z0 + run, y });
  }
  for (const side of [-1, 1]) {
    plan.blocks.push({ alongX: false, at: side * (tomb.half + 0.2), from: tomb.from, to: shaft.end, bottom: -DEEP, top: -0.3, half: 0.2 });
  }
}

function tombBox(plan) {
  const { tomb } = plan.crypt;
  const x = tomb.half + tomb.wall / 2;
  for (const side of [-1, 1]) {
    plan.blocks.push({ alongX: false, at: side * x, from: tomb.from, to: tomb.to, bottom: -0.3, top: HOP_GUARD, half: tomb.wall / 2 });
  }
  plan.blocks.push({ alongX: true, at: tomb.to - tomb.wall / 2, from: -x, to: x, bottom: 0, top: HOP_GUARD, half: tomb.wall / 2 });
  const wide = tomb.half + tomb.wall;
  plan.walk.push({ x0: -tomb.half, x1: tomb.half, z0: tomb.from, z1: tomb.from + tomb.wall, y: tomb.rim });
  tomb.steps.forEach((y, i) => {
    const z1 = tomb.from - tomb.tread * (tomb.steps.length - 1 - i);
    plan.walk.push({ x0: -wide - 0.15, x1: wide + 0.15, z0: z1 - tomb.tread, z1, y });
  });
}

function lid(plan) {
  const { tomb } = plan.crypt;
  const { size, motion } = tomb.lid;
  const [width, length] = size;
  const middle = (tomb.from + tomb.to) / 2;
  const node = new TransformNode(`${plan.name}_lid`, plan.root.getScene());
  node.parent = plan.root;
  const home = new Vector3(0, tomb.rim, middle);
  node.position.copyFrom(home);
  const spot = Vector3.TransformCoordinates(new Vector3(0, 0, (tomb.from + tomb.to) / 2 - 1), plan.world);
  const tip = Math.asin((tomb.rim - 0.06) / width);
  const door = {
    id: `${plan.name}:lid`, kind: 'slide', building: plan.key, node, home, axis: new Vector3(1, 0, 0), once: true,
    slide: tomb.half + tomb.wall + (width / 2) * Math.cos(tip) - 0.12,
    tip: { angle: tip, drop: (width / 2) * Math.sin(tip) },
    style: motion, part: 'lower', pieces: [],
    reach: tomb.reach, mesh: null, open: 0, goal: 0, x: spot.x, y: spot.y, z: spot.z,
  };
  plan.doorList.push(door);
  plan.blocks.push({ alongX: true, at: middle, from: -width / 2, to: width / 2, half: length / 2, bottom: -0.3, top: BODY_ROOM, door });
  return door;
}

function cryptModel(system, plan, door) {
  loadModel(system.s, plan.crypt.model).then((template) => {
    if (!template || plan.root.isDisposed()) return;
    const front = plan.crypt.south - plan.crypt.wall;
    for (const source of template.getChildMeshes()) {
      const moving = source.name === 'viko';
      const mesh = source.clone(`${plan.name}_${source.name}`, moving ? door.node : plan.root);
      mesh.scaling.z *= -1;
      if (moving) mesh.position.setAll(0);
      else mesh.position.z = front - source.position.z;
      mesh.isPickable = moving;
      system.addPartMesh(plan, mesh, door.part, moving);
      if (moving) {
        mesh.metadata.door = door;
        door.mesh = mesh;
      } else mesh.freezeWorldMatrix();
    }
  });
}

export function buildCrypt(system, plan, crypt) {
  plan.crypt = crypt;
  const { half, south, north } = crypt;
  plan.keepClear.push({ x0: -half - 1, x1: half + 1, z0: south - 1, z1: north + 1 });
  floor(plan);
  walls(system, plan);
  portal(plan);
  tombBox(plan);
  stairs(plan);
  cryptModel(system, plan, lid(plan));
}
