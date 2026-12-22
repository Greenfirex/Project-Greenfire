// Na klidných místech mezi bahnitými břehy rostou trsy leknínů a ostrůvky okřehku.
// V ostatních jezerech je jen pár trsů leknínů u břehu, dál od vodopádů a ne nad hlubinou.
// Ruční změny z editoru (plantedCells) mají na své buňce přednost.
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CELL_SIZE, cellKey } from '../../utils/gridMath.js';
import { WATER_PLANTS, WATER_PLANT_CLEARED } from '../../data/catalogs/waterPlants.js';
import { createRng, seedFor } from '../../utils/rng.js';
import { createBuffer, meshFromBuffer, pushSheet, flatPaint } from '../../utils/buildingGeometry.js';

const TAU = Math.PI * 2;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const LAKE_LILIES = { minCells: 8, cellsPerClump: 30, spacing: 5, spread: 0.4, leaves: 5, shoreCells: 2, depth: [0.2, 2.4], fallGap: 7, maxSwamp: 0.05 };

function flower(buffer, x, y, z) {
  for (let k = 0; k < 10; k++) {
    const a = k * TAU / 10;
    pushSheet(buffer, 2, 2, (u, v) => {
      const length = v * (k % 2 ? 0.13 : 0.08);
      const width = (u - 0.5) * (v === 0.5 ? 0.086 : 0.012);
      return [x + Math.sin(a) * length + Math.cos(a) * width, y + v * v * (k % 2 ? 0.08 : 0.15), z + Math.cos(a) * length - Math.sin(a) * width];
    }, flatPaint(k % 2 ? [1, 0.74, 0.67] : [1, 0.89, 0.58]));
  }
}

function growPatch(buffer, water, body, groundAt, { cx, cz }, rng, kind, count = WATER_PLANTS[kind].leaves) {
  const { pads: lily, flowerChance } = WATER_PLANTS[kind];
  const x = cx * CELL_SIZE;
  const z = cz * CELL_SIZE;
  for (let i = 0; i < count; i++) {
    const spin = rng() * TAU;
    const d = Math.sqrt(i / count) * 0.83;
    const px = x + d * Math.sin(spin);
    const pz = z + d * Math.cos(spin);
    const y = water.bodySurfaceAt(body, px, pz) + 0.024 + rng() * 0.015;
    if (y - groundAt(px, pz) < 0.08) continue;
    const radius = lily ? 0.12 + rng() * 0.18 : 0.025 + rng() * 0.055;
    const tint = lily ? [0.19, 0.37 + rng() * 0.2, 0.14] : [0.42, 0.56 + rng() * 0.2, 0.18];
    pushSheet(buffer, lily ? 13 : 5, 1, (u, v) => {
      const a = spin + u * TAU * (lily ? 0.91 : 1);
      return [px + Math.sin(a) * radius * v, y + v * radius * 0.07, pz + Math.cos(a) * radius * v];
    }, flatPaint(tint));
    if (lily && i === 0 && rng() < flowerChance) flower(buffer, px, y + 0.02, pz);
  }
}

export function waterPlantSample(scene, kind) {
  const buffer = createBuffer();
  growPatch(buffer, { bodySurfaceAt: () => 0 }, null, () => -1, { cx: 0, cz: 0 }, createRng(seedFor(0, 'sample', 0, 0)), kind);
  return meshFromBuffer('waterPlantSample', buffer, scene);
}

function lakeLilyCells(water, body, groundAt) {
  const { minCells, cellsPerClump, spacing, spread, shoreCells, depth, fallGap, maxSwamp } = LAKE_LILIES;
  if (body.kind !== 'lake' || body.cells.length < minCells) return [];
  const own = new Set(body.cells.map(({ cx, cz }) => cellKey(cx, cz)));
  const nearShore = ({ cx, cz }) => SIDES.some(([dx, dz]) => {
    for (let step = 1; step <= shoreCells; step++) if (!own.has(cellKey(cx + dx * step, cz + dz * step))) return true;
    return false;
  });
  const suitable = new Map();
  for (const cell of body.cells) {
    const x = cell.cx * CELL_SIZE;
    const z = cell.cz * CELL_SIZE;
    const deep = water.bodySurfaceAt(body, x, z) - groundAt(x, z);
    if (!(deep >= depth[0] && deep <= depth[1]) || !nearShore(cell)) continue;
    if (water.swampAt(x, z) > maxSwamp || water.fallDistanceAt(x, z, cell.level) < fallGap) continue;
    const rng = createRng(seedFor(0, 'lakeLily', cell.cx, cell.cz));
    suitable.set(cellKey(cell.cx, cell.cz), { cell, order: rng(), joins: rng() < spread });
  }
  const clumps = [];
  const limit = Math.max(1, Math.round(body.cells.length / cellsPerClump));
  for (const { cell } of [...suitable.values()].sort((a, b) => a.order - b.order)) {
    if (clumps.length >= limit) break;
    if (clumps.every((other) => Math.hypot(other.cx - cell.cx, other.cz - cell.cz) >= spacing)) clumps.push(cell);
  }
  const chosen = new Set(clumps);
  for (const { cx, cz } of clumps) {
    for (const [dx, dz] of SIDES) {
      const next = suitable.get(cellKey(cx + dx, cz + dz));
      if (next && next.joins) chosen.add(next.cell);
    }
  }
  return [...chosen];
}

export function swampPlants(water, body, groundAt) {
  body.plants = new Map();
  if (!water.swampAt) return;
  const planted = new Map((water.plantedCells ? water.plantedCells() : []).map((entry) => [cellKey(entry.cx, entry.cz), entry.kind]));
  const buffer = createBuffer();
  const grow = (cell, rng, kind, count) => {
    growPatch(buffer, water, body, groundAt, cell, rng, kind, count);
    body.plants.set(cellKey(cell.cx, cell.cz), kind);
  };
  for (const cell of body.cells) {
    const chosen = planted.get(cellKey(cell.cx, cell.cz));
    if (chosen) {
      if (chosen !== WATER_PLANT_CLEARED && WATER_PLANTS[chosen]) grow(cell, createRng(seedFor(0, 'plantedLeaves', cell.cx, cell.cz)), chosen);
      continue;
    }
    const rng = createRng(seedFor(0, 'lily', cell.cx, cell.cz));
    if (rng() > water.swampAt(cell.cx * CELL_SIZE, cell.cz * CELL_SIZE) * 0.48) continue;
    grow(cell, rng, rng() < 0.56 ? 'lily' : 'duckweed');
  }
  for (const cell of lakeLilyCells(water, body, groundAt)) {
    if (planted.has(cellKey(cell.cx, cell.cz))) continue;
    grow(cell, createRng(seedFor(0, 'lakeLeaves', cell.cx, cell.cz)), 'lily', LAKE_LILIES.leaves);
  }
  const mesh = meshFromBuffer('swampPlants', buffer, water.s);
  if (!mesh) return;
  const material = new StandardMaterial('swampLeaves', water.s);
  material.specularColor = new Color3(0.08, 0.1, 0.05);
  material.backFaceCulling = false;
  material.twoSidedLighting = true;
  material.metadata = { surfaceSight: true };
  body.plantMesh = mesh;
  mesh.material = material;
  mesh.parent = body.mesh;
  mesh.isPickable = false;
  mesh.receiveShadows = true;
  mesh.onDisposeObservable.add(() => material.dispose());
}
