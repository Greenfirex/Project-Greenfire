// Strážní strom má obytnou dutinu, schodiště kolem kmene a vyhlídku s chýší.
import { loadModel, instantiateModel } from '../../utils/assetLoader.js';
import { flatPaint, pushBox, pushCylinder, pushHoop } from '../../utils/buildingGeometry.js';
import { POLE_WALK } from '../../data/catalogs/buildings.js';
import { furnishVillageHome } from './buildingVillageHome.js';

const TAU = Math.PI * 2;
const WOOD = [0.54, 0.39, 0.24];
const ORIGIN = { x: 0, y: 0, z: 0 };

function treeModel(system, plan, file, part, scale, height) {
  loadModel(system.s, file).then((template) => {
    if (!template || plan.root.isDisposed()) return;
    const node = instantiateModel(system.s, template, plan.name + '_' + part);
    if (!node) return;
    node.parent = plan.root;
    node.position.y = height;
    node.scaling.setAll(scale);
    for (const mesh of node.getChildMeshes()) system.addPartMesh(plan, mesh, mesh.name.includes('tree_roots') ? 'lower' : part);
  });
}

function hollow(system, plan) {
  const r = 2.32;
  const gap = Math.asin(0.98 / r);
  const count = 48;
  const point = (angle, radius) => [Math.sin(angle) * radius, Math.cos(angle) * radius];
  plan.wallRoom = { x0: -r, x1: r, z0: -r, z1: r };
  plan.outline = Array.from({ length: count + 1 }, (_, i) => point(gap + (TAU - 2 * gap) * i / count, r + 0.22));
  plan.outline.push([-0.95, 4], [0.95, 4]);
  plan.exit = { inside: 1.5, outside: 4.4, half: 0.65 };
  const timber = () => {
    const shade = 0.9 + plan.rng() * 0.16;
    return flatPaint(WOOD.map((v) => v * shade));
  };
  for (let i = -10; i <= 10; i++) {
    const x = i * 0.22;
    const back = Math.sqrt(r * r - x * x);
    const end = Math.abs(i) <= 4 ? 4.8 : back;
    pushBox(plan.planks, { center: [x, -0.09, (end - back) / 2], size: [0.215, 0.18, back + end] }, timber(), 2);
    plan.walk.push({ x0: x - 0.11, x1: x + 0.11, z0: -back, z1: end, y: 0 });
  }
  furnishVillageHome(plan, r, 'stores');
  for (let i = 0; i < count; i++) {
    const a = gap + (TAU - 2 * gap) * (i + 0.5) / count;
    const [x, z] = point(a, r + 0.12);
    const [bx, bz] = point(a, r + 0.33);
    plan.blocks.push({ alongX: true, at: bz, from: bx - 0.39, to: bx + 0.39, half: 0.39, bottom: -2, top: plan.upperTop + 1 });
    for (const [part, y, h] of [['lower', 0.28, 0.56], ['upper', 1.97, 2.82]]) {
      system.useLayer(plan, part);
      pushBox(plan.planks, { center: [x, y, z], size: [0.315, h, 0.33], yaw: a }, timber(), 2);
    }
  }
  for (const sign of [-1, 1]) {
    const x = sign * 1.06;
    pushBox(plan.planks, { center: [x, 0.79, 2.88], size: [0.24, 1.8, 1.88] }, timber(), 2);
    plan.blocks.push({ alongX: false, at: x, from: 2, to: 4, half: 0.14, bottom: -1, top: 3 });
  }
  for (let i = 0; i < 12; i++) {
    const a = Math.PI * (i + 0.5) / 12;
    pushBox(plan.planks, { center: [1.06 * Math.cos(a), 1.65 + 1.06 * Math.sin(a), 2.76], size: [0.25, 0.31, 1.68], tiltZ: a }, timber(), 2);
  }
}

function lookout(system, plan, height) {
  const { rail } = POLE_WALK;
  const stairStyle = { ...POLE_WALK.stairStyle, postStep: 3.2, solidRail: true };
  const deck = (x0, z0, x1, z1, y) => system.boardwalkDeck(plan, POLE_WALK.floor, { x0, z0, x1, z1, y, braced: true });
  const fence = (alongX, at, from, to, y) => {
    system.railedEdge(plan, rail, { alongX, at, from, to }, y);
  };
  const rise = height / 3;
  system.stairFlight(plan, stairStyle, { alongX: false, start: 4, end: -4, across: [4, 5.8], startY: plan.groundAt(4.9, 4), endY: rise, rail: 5.8 });
  deck(4, -5.8, 5.8, -4, rise);
  fence(true, -5.8, 4, 5.8, rise);
  fence(false, 5.8, -5.8, -4, rise);
  system.stairFlight(plan, stairStyle, { alongX: true, start: 4, end: -4, across: [-5.8, -4], startY: rise, endY: 2 * rise, rail: -5.8 });
  deck(-5.8, -5.8, -4, -4, 2 * rise);
  fence(true, -5.8, -5.8, -4, 2 * rise);
  fence(false, -5.8, -5.8, -4, 2 * rise);
  system.stairFlight(plan, stairStyle, { alongX: false, start: -4, end: 3, across: [-5.8, -4], startY: 2 * rise, endY: height, rail: -5.8 });
  deck(-5.8, 3, 2.7, 8, height);
  fence(true, 3, -4, 2.7, height);
  fence(true, 8, -5.8, 2.7, height);
  for (const x of [-5.8, 2.7]) fence(false, x, 3, 8, height);
  for (const x of [-5.4, 2.35]) {
    system.railPost(plan, { post: 0.17, lean: 0.04 }, x, 3.2, plan.groundAt(x, 3.2) - 0.4, height - 0.2);
    pushCylinder(plan.logs, ORIGIN, [x, height - 3.4, 3.2], [x, height - 0.35, 7.6], 0.15, flatPaint(WOOD));
    pushCylinder(plan.logs, ORIGIN, [x, height - 3.4, 3.2], [-1.4, height - 0.35, 4], 0.12, flatPaint(WOOD));
  }
  for (const [x, y] of [[4.9, rise], [-4.9, 2 * rise]]) {
    system.railPost(plan, { post: 0.16, lean: 0.05 }, x, -4.9, plan.groundAt(x, -4.9) - 0.35, y - 0.25);
    pushCylinder(plan.logs, ORIGIN, [Math.sign(x) * 1.8, y - 1.8, -1.8], [x, y - 0.3, -4.9], 0.13, flatPaint(WOOD));
  }
  for (const x of [-5.4, -4.6, 1.2, 2.5]) system.addVineAnchor(plan, x, height - 0.1, 8, 0, 1, 3, 1);
}

export function buildTreeHouse(system, plan, tree) {
  const height = tree.perch.y;
  plan.upperTop = height;
  treeModel(system, plan, tree.trunk, 'upper', 1, 0);
  const fork = height - 0.68;
  treeModel(system, plan, tree.crown, 'roof', 24, fork);
  system.useLayer(plan, 'roof');
  for (const [x, y, z] of [[-10.49, 8.41, -0.71], [-6.7, 10.13, -6.99], [5.17, 10.99, -3.05], [8.25, 8.12, -3.31], [8.69, 8.57, 4.27], [9.05, 7.96, 6.27], [-4.63, 8.45, 9.23], [-7.7, 6.38, 6.51]]) {
    system.addVineAnchor(plan, x, fork + y + 0.08, z, Math.sign(x), 0, 5, 1);
  }
  system.useLayer(plan, 'lower');
  hollow(system, plan);
  system.useLayer(plan, 'upper');
  for (const dy of [-0.38, -0.19, 0]) {
    pushHoop(plan.logs, ORIGIN, [0, height + dy, 0], 2.97, 0.13, 'xz', flatPaint(WOOD), 32);
  }
  lookout(system, plan, height);
}
