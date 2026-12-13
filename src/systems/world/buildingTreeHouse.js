// Strážní strom u vstupu do osady: dutina v kmeni jako strážní stanoviště, točité schody kolem kmene
// a ohrazené nástupiště v koruně, odkud později povede lanový most k táboru.
import { loadModel, instantiateModel } from '../../utils/assetLoader.js';
import { flatPaint, pushCylinder, roughLog, placeAlongZ } from '../../utils/buildingGeometry.js';
import { POLE_WALK } from '../../data/catalogs/buildings.js';
import { furnishVillageHome } from './buildingVillageHome.js';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const WOOD = [0.54, 0.39, 0.24];
const ROPE = [0.62, 0.52, 0.34];
const ORIGIN = { x: 0, y: 0, z: 0 };
const MODEL_PARTS = [['tree_roots', 'lower'], ['watch_inside_low', 'lower'], ['watch_door_low', 'lower'], ['watch_door_high', 'upper'], ['watch_inside_high', 'upper'], ['watch_trunk', 'upper'], ['watch_crown', 'roof']];
const CROWN_VINES = [[-2.41, 5.26, 7.05], [-6.01, 6.48, 3.3], [-1.14, 7.08, -4.1], [-0.75, 5.05, -6.25], [4.51, 5.37, -5.16], [5.95, 4.94, -5.04], [5.47, 5.29, 4.86], [3.04, 3.82, 6.46]];

const radial = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];
const placeRadial = (a) => (along, lift, side) => [Math.sin(a) * along + Math.cos(a) * side, lift, Math.cos(a) * along - Math.sin(a) * side];

function barkAt(profile, h) {
  if (h <= profile[0][0]) return profile[0][1];
  for (let i = 1; i < profile.length; i++) {
    const [h1, r1] = profile[i];
    const [h0, r0] = profile[i - 1];
    if (h <= h1) return r0 + (r1 - r0) * (h - h0) / (h1 - h0);
  }
  return profile[profile.length - 1][1];
}

function timber(plan) {
  const shade = 0.9 + plan.rng() * 0.16;
  return flatPaint(WOOD.map((v) => v * shade));
}

function treeModel(system, plan, file) {
  loadModel(system.s, file).then((template) => {
    if (!template || plan.root.isDisposed()) return;
    const node = instantiateModel(system.s, template, plan.name + '_tree');
    if (!node) return;
    node.parent = plan.root;
    node.scaling.setAll(1);
    for (const mesh of node.getChildMeshes()) {
      const found = MODEL_PARTS.find(([name]) => mesh.name.includes(name));
      system.addPartMesh(plan, mesh, found ? found[1] : 'roof');
    }
  });
}

function trunkBlocks(plan, tree, top) {
  const { radius: r, height, door, spring } = tree.hollow;
  const half = 0.15;
  const bands = [[-2, height, r + half]];
  for (let h = 0; h < top + 2; h += 0.5) bands.push([h, h + 0.5, barkAt(tree.bark, h + 0.25) - half]);
  for (const [bottom, bandTop, at] of bands) {
    const count = Math.ceil(TAU * at / (1.8 * half));
    for (let i = 0; i < count; i++) {
      const [x, z] = radial(TAU * (i + 0.5) / count, at);
      if (z > 0 && Math.abs(x) < door + half && bottom < spring + door) continue;
      plan.blocks.push({ alongX: true, at: z, from: x - half, to: x + half, half, bottom, top: bandTop });
    }
  }
  for (const sign of [-1, 1]) {
    plan.blocks.push({ alongX: false, at: sign * (door + 0.06), from: r - 0.1, to: barkAt(tree.bark, 0), half: 0.14, bottom: -1, top: spring + door });
  }
}

function hollow(system, plan, tree) {
  const { radius: r, door } = tree.hollow;
  const mouth = barkAt(tree.bark, 0);
  const gap = Math.asin((door + 0.06) / r);
  const count = 28;
  plan.wallRoom = { x0: -r, x1: r, z0: -r, z1: r };
  plan.outline = Array.from({ length: count + 1 }, (_, i) => radial(gap + (TAU - 2 * gap) * i / count, r + 0.15));
  plan.outline.push([-door, mouth], [door, mouth]);
  plan.exit = { inside: r - 0.2, outside: mouth + 1, half: door - 0.2 };
  system.useLayer(plan, 'lower');
  const { rng } = plan;
  const poles = Math.round(2 * r / POLE_WALK.floor.poles);
  const step = 2 * r / poles;
  for (let i = 0; i < poles; i++) {
    const x = -r + step * (i + 0.5);
    const back = Math.sqrt(r * r - x * x);
    const end = Math.abs(x) < door - 0.05 ? mouth + 0.1 + rng() * 0.3 : back;
    const radius = step * (0.46 + rng() * 0.07);
    const log = roughLog(rng, plan.walls, -back - 0.1, end, -radius, radius, 4);
    log.startLift += (rng() - 0.5) * 0.04;
    log.endLift += (rng() - 0.5) * 0.05;
    system.addLog(plan, log, placeAlongZ(x), system.logShade(plan));
    plan.walk.push({ x0: x - step / 2, x1: x + step / 2, z0: -back, z1: end, y: 0 });
  }
  furnishVillageHome(plan, r, 'stores');
}

function spiral(system, plan, tree, top) {
  const { from, to, width, rise } = tree.stairs;
  const rail = POLE_WALK.rail;
  const a0 = from * DEG;
  const [sx, sz] = radial(a0, barkAt(tree.bark, 0) + width / 2);
  const startY = Math.min(0, plan.groundAt(sx, sz));
  const count = Math.max(2, Math.round((top - startY) / rise));
  const turn = (to - from) * DEG / count;
  const outerAt = (k) => {
    const a = a0 + turn * k;
    const y = startY + (top - startY) * Math.min(k + 0.5, count) / (count + 1);
    return [...radial(a, barkAt(tree.bark, y) + width), y];
  };
  for (let k = 0; k < count; k++) {
    const y = startY + (top - startY) * (k + 1) / (count + 1);
    const inner = barkAt(tree.bark, y) - 0.15;
    const outer = inner + 0.15 + width;
    const mid = a0 + turn * (k + 0.5);
    for (const lane of [0.27, 0.73]) {
      const radius = 0.085 + plan.rng() * 0.03;
      const log = roughLog(plan.rng, plan.walls, inner - plan.rng() * 0.08, outer + plan.rng() * 0.14, y - radius + (plan.rng() - 0.5) * 0.03, radius, 3);
      system.addLog(plan, log, placeRadial(a0 + turn * (k + lane) + (plan.rng() - 0.5) * 0.05), system.logShade(plan));
    }
    for (const lane of [0.25, 0.75]) {
      for (const share of [0.3, 0.6, 0.88]) {
        const [x, z] = radial(a0 + turn * (k + lane), inner + 0.15 + width * share);
        plan.walk.push({ x0: x - 0.2, x1: x + 0.2, z0: z - 0.2, z1: z + 0.2, y });
      }
    }
    const [bx, bz] = radial(mid, inner + 0.05);
    const [ex, ez] = radial(mid, outer - 0.2);
    pushCylinder(plan.logs, ORIGIN, [bx, y - 0.55, bz], [ex, y - 0.12, ez], 0.06, timber(plan));
    for (let part = 0; part < 3; part++) {
      const [px, pz, py] = outerAt(k + part / 3);
      const [qx, qz] = outerAt(k + (part + 1) / 3);
      const wide = Math.abs(qx - px) >= Math.abs(qz - pz);
      plan.blocks.push(wide
        ? { alongX: true, at: (pz + qz) / 2, from: Math.min(px, qx), to: Math.max(px, qx), half: Math.max(0.05, Math.abs(qz - pz) / 2), bottom: py - 0.15, top: py + rail.height }
        : { alongX: false, at: (px + qx) / 2, from: Math.min(pz, qz), to: Math.max(pz, qz), half: Math.max(0.05, Math.abs(qx - px) / 2), bottom: py - 0.15, top: py + rail.height });
    }
  }
  const posts = [];
  for (let k = 0; k <= count; k += 2) posts.push(outerAt(k));
  if (count % 2) posts.push(outerAt(count));
  for (const [x, z, y] of posts) system.railPost(plan, rail, x, z, y - 0.3, y + rail.height + 0.1);
  for (let i = 1; i < posts.length; i++) {
    const [x0, z0, y0] = posts[i - 1];
    const [x1, z1, y1] = posts[i];
    for (const lift of [rail.height, rail.low]) {
      const sag = [(x0 + x1) / 2, (y0 + y1) / 2 + lift - 0.06, (z0 + z1) / 2];
      pushCylinder(plan.painted, ORIGIN, [x0, y0 + lift, z0], sag, 0.025, flatPaint(ROPE), { sides: 6 });
      pushCylinder(plan.painted, ORIGIN, sag, [x1, y1 + lift, z1], 0.025, flatPaint(ROPE), { sides: 6 });
    }
  }
  plan.keepClear.push({ x0: sx - 1, x1: sx + 1, z0: sz - 1, z1: sz + 1 });
}

function lookout(system, plan, tree) {
  const [x0, z0, x1, z1] = tree.lookout.area;
  const y = tree.lookout.y;
  const { rail } = POLE_WALK;
  system.boardwalkDeck(plan, POLE_WALK.floor, { x0, z0, x1, z1, y, braced: true });
  system.railedEdge(plan, rail, { alongX: false, at: x0, from: z0, to: z1 }, y);
  system.railedEdge(plan, rail, { alongX: true, at: z1, from: x0, to: x1 }, y);
  system.railedEdge(plan, rail, { alongX: true, at: z0, from: x0, to: tree.lookout.opening }, y);
  system.railedEdge(plan, rail, { alongX: false, at: x1, from: barkAt(tree.bark, y), to: z1 }, y);
  for (const z of [z0 + 0.3, (z0 + z1) / 2, z1 - 0.3]) {
    const [bx, bz] = radial(Math.atan2(x0, z), barkAt(tree.bark, y - 1.7) - 0.1);
    pushCylinder(plan.logs, ORIGIN, [bx, y - 1.7, bz], [x0 + 0.35, y - 0.3, z], 0.12, timber(plan));
  }
  for (const z of [z0 + 0.6, z1 - 0.6]) system.addVineAnchor(plan, x0 - 0.05, y - 0.1, z, -1, 0, 2.5, 1);
}

export function buildTreeHouse(system, plan, tree) {
  const top = tree.lookout.y;
  plan.upperTop = top;
  treeModel(system, plan, tree.model);
  system.useLayer(plan, 'roof');
  for (const [x, y, z] of CROWN_VINES) system.addVineAnchor(plan, x, y + 0.08, z, Math.sign(x), 0, 5, 1);
  trunkBlocks(plan, tree, top);
  hollow(system, plan, tree);
  system.useLayer(plan, 'lower');
  spiral(system, plan, tree, top);
  lookout(system, plan, tree);
}
