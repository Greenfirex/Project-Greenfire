// Objem terénu — svislé stěny a spodní víka tam, kde skála sousedí se vzduchem, po dílcích.
// Kolem jeskyní přidá prstenec skály jedno políčko tlustý; poklička kopíruje terén a usekne se ve výšce řezu kamerou.
// Čistá data bez scény: vrací líce k vytvoření meshů, vzhled řeší terénní systém.
import { CELL_SIZE } from '../../utils/gridMath.js';
import { detailedCave } from './terrainSettings.js';
import { HEIGHT_STEP } from '../../data/maps/layoutStore.js';
import { floorIndex } from '../../data/maps/areaShape.js';
import { DEFAULT_FLOOR } from '../../data/catalogs/decorations.js';
import { buildColumnRuns, buildColumnAir, EDGE_DEPTH } from '../../utils/terrainRuns.js';

const EPS = 1e-4;
const PLATE = HEIGHT_STEP;
const PLATE_SPAN = 6;
const BAND_TILE = 1;
const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const CAVE_WALL_SKIRT = 1;
export const DOOR_LINTEL_DEPTH = 0.25;
const RING_CAP_DROP = 0.02;
const DEEP_CUT_REACH = 6;

function hash01(value) {
  const n = Math.sin(value * 127.1 + 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function exposedPieces(runs, y0, y1) {
  const pieces = [];
  let cursor = y0;
  for (const [start, end] of runs) {
    if (end <= cursor + EPS) continue;
    if (start >= y1 - EPS) break;
    if (start > cursor) pieces.push([cursor, Math.min(start, y1)]);
    if (end > cursor) cursor = end;
    if (cursor >= y1 - EPS) break;
  }
  if (cursor < y1 - EPS) pieces.push([cursor, y1]);
  return pieces;
}

function overlapPieces(spans, y0, y1) {
  const pieces = [];
  for (const span of spans) {
    const bottom = Math.max(y0, span.bottom);
    const top = Math.min(y1, span.top);
    if (top - bottom > EPS) pieces.push({ bottom, top, level: span.level });
  }
  return pieces;
}

export function caveVolumePlan(world, doors, ringHeight) {
  const air = buildColumnAir(world);
  const floorAt = floorIndex(world);
  const doorOutsides = new Set(doors.map(door => `${door.cx + door.dx},${door.cz + door.dz}`));
  const caveAt = (cx, cz) => (air.get(`${cx},${cz}`) || []).some(span => span.level < 0);
  const pillars = new Map();
  for (const [id, spans] of air) {
    if (spans.length !== 1 || spans[0].level !== 0 || doorOutsides.has(id)) continue;
    const [cx, cz] = id.split(',').map(Number);
    if (!caveAt(cx + 1, cz)) continue;
    const neighbors = DIRECTIONS.map(([dx, dz]) => (air.get(`${cx + dx},${cz + dz}`) || []).filter(s => s.level < 0));
    if (!neighbors.every(side => side.length === 1 && side[0].level === neighbors[0][0].level)) continue;
    const floor = Math.min(...neighbors.map(side => side[0].bottom));
    const level = neighbors[0][0].level;
    const surface = floorAt(cx + 1, cz, level)?.caveSurface;
    const highest = Math.max(...neighbors.map(side => side[0].bottom));
    const cut = surface === 'deep' ? Infinity : floor + ringHeight;
    const top = Math.min(spans[0].bottom, ...neighbors.map(side => side[0].top), cut) - RING_CAP_DROP;
    if (top - highest < 2) continue;
    pillars.set(id, { cx, cz, level, floor, top, surface });
  }
  return { air, doors, doorOutsides, caveAt, pillars, ringHeight };
}

export function buildRunVolumeBuckets(layout, options = {}) {
  const world = layout || {};
  const cellSize = Number.isFinite(options.cellSize) ? options.cellSize : CELL_SIZE;
  const tileOf = typeof options.tileOf === 'function' ? options.tileOf : () => 3;
  const chunkSize = Number.isFinite(options.chunkSize) ? options.chunkSize : 4;
  const subdivisions = Number.isFinite(options.subdivisions) ? options.subdivisions : 4;
  const depth = Number.isFinite(options.depth) ? options.depth : 1;
  const styleOf = typeof options.styleOf === 'function' ? options.styleOf : () => null;
  const surface = typeof options.surface === 'function' ? options.surface : null;
  const hardEdge = typeof options.hardEdge === 'function' ? options.hardEdge : () => false;
  const shiftAt = typeof options.shiftAt === 'function' ? options.shiftAt : null;
  const { air, doors, doorOutsides, caveAt, pillars, ringHeight } = options.plan;
  const groundAt = typeof options.groundAt === 'function' ? options.groundAt : null;
  const wanted = typeof options.wanted === 'function' ? options.wanted : null;
  const doorSteps = new Map();
  for (const door of doors) {
    const top = Math.max(door.floor, door.ground);
    doorSteps.set(`${door.otherLevel}|${door.cx},${door.cz}|${door.dx},${door.dz}`, top);
    doorSteps.set(`${door.level}|${door.cx + door.dx},${door.cz + door.dz}|${-door.dx},${-door.dz}`, top);
  }
  const solids = buildColumnRuns(world);
  const floorAt = floorIndex(world);
  const half = cellSize / 2;
  const buckets = [];
  const ids = new Map();

  const bucketOf = (cx, cz, kind, name) => {
    const chunkX = Math.floor(cx / chunkSize);
    const chunkZ = Math.floor(cz / chunkSize);
    const id = `${chunkX}|${chunkZ}|${kind}|${name}`;
    let group = ids.get(id);
    if (!group) {
      group = { chunkX, chunkZ, kind, name, positions: [], indices: [], uvs: [], shades: [] };
      ids.set(id, group);
      buckets.push(group);
    }
    return group;
  };

  const quad = (group, points, uvs) => {
    const start = group.positions.length / 3;
    for (const point of points) group.positions.push(point[0], point[1], point[2]);
    for (const value of uvs) group.uvs.push(value);
    group.indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  };

  const layerUvs = (uvs, layer) => {
    const su = hash01(layer * 0.731 + 3.1);
    const sv = hash01(layer * 1.937 - 8.4);
    for (let i = 0; i < uvs.length; i += 2) {
      uvs[i] += su;
      uvs[i + 1] += sv;
    }
    return uvs;
  };

  const wall = (group, cx, cz, dx, dz, y0, y1, tile) => {
    const x0 = cx * cellSize - half;
    const x1 = x0 + cellSize;
    const z0 = cz * cellSize - half;
    const z1 = z0 + cellSize;
    const v0 = y0 / tile;
    const v1 = y1 / tile;
    const layer = Math.round(y0 / PLATE);
    if (dx !== 0) {
      const x = dx > 0 ? x1 : x0;
      const u0 = z0 / tile;
      const u1 = z1 / tile;
      if (dx > 0) quad(group, [[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]], layerUvs([u0, v0, u0, v1, u1, v1, u1, v0], layer));
      else quad(group, [[x, y0, z1], [x, y1, z1], [x, y1, z0], [x, y0, z0]], layerUvs([u1, v0, u1, v1, u0, v1, u0, v0], layer));
      return;
    }
    const z = dz > 0 ? z1 : z0;
    const u0 = x0 / tile;
    const u1 = x1 / tile;
    if (dz > 0) quad(group, [[x1, y0, z], [x1, y1, z], [x0, y1, z], [x0, y0, z]], layerUvs([u1, v0, u1, v1, u0, v1, u0, v0], layer));
    else quad(group, [[x0, y0, z], [x0, y1, z], [x1, y1, z], [x1, y0, z]], layerUvs([u0, v0, u0, v1, u1, v1, u1, v0], layer));
  };

  const cap = (group, cx, cz, y, tile) => {
    const x0 = cx * cellSize - half;
    const x1 = x0 + cellSize;
    const z0 = cz * cellSize - half;
    const z1 = z0 + cellSize;
    quad(
      group,
      [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]],
      [x0 / tile, z0 / tile, x1 / tile, z0 / tile, x1 / tile, z1 / tile, x0 / tile, z1 / tile],
    );
  };

  const floorKey = (cx, cz, level) => {
    const entry = floorAt(cx, cz, level);
    return entry && entry.key ? entry.key : DEFAULT_FLOOR;
  };

  const boundaryAt = (cx, cz, dx, dz, a) => {
    const x0 = cx * cellSize - half;
    const z0 = cz * cellSize - half;
    if (dx !== 0) return { gx: dx > 0 ? x0 + cellSize : x0, gz: z0 + cellSize * a };
    return { gx: x0 + cellSize * a, gz: dz > 0 ? z0 + cellSize : z0 };
  };

  const shifted = (gx, gz) => {
    if (!shiftAt) return { x: gx, z: gz };
    const shift = shiftAt(gx, gz);
    return shift ? { x: gx + shift.x, z: gz + shift.z } : { x: gx, z: gz };
  };

  const sideQuad = (group, cx, cz, dx, dz, a0, a1, bottomA, bottomB, topA, topB, tile, layer, faceBottom, faceTop, inset = 0) => {
    const x0 = cx * cellSize - half;
    const z0 = cz * cellSize - half;
    const place = inset ? (gx, gz) => ({ x: gx, z: gz }) : shifted;
    const start = group.positions.length / 3;
    const seed = layer === null ? Math.round(bottomA / PLATE) : layer;
    const span = Math.max(1e-4, faceTop - faceBottom);
    const depthT = (value) => Math.min(1, Math.max(0, (value - faceBottom) / span));
    let heights;
    if (dx !== 0) {
      const x = (dx > 0 ? x0 + cellSize : x0) - dx * inset;
      const za = z0 + cellSize * a0;
      const zb = z0 + cellSize * a1;
      const pa = place(x, za);
      const pb = place(x, zb);
      if (dx > 0) {
        group.positions.push(pa.x, bottomA, pa.z, pa.x, topA, pa.z, pb.x, topB, pb.z, pb.x, bottomB, pb.z);
        heights = [bottomA, topA, topB, bottomB];
      } else {
        group.positions.push(pb.x, bottomB, pb.z, pb.x, topB, pb.z, pa.x, topA, pa.z, pa.x, bottomA, pa.z);
        heights = [bottomB, topB, topA, bottomA];
      }
      group.uvs.push(...layerUvs([za / tile, bottomA / tile, za / tile, topA / tile, zb / tile, topB / tile, zb / tile, bottomB / tile], seed));
    } else {
      const z = (dz > 0 ? z0 + cellSize : z0) - dz * inset;
      const xa = x0 + cellSize * a0;
      const xb = x0 + cellSize * a1;
      const pa = place(xa, z);
      const pb = place(xb, z);
      if (dz > 0) {
        group.positions.push(pb.x, bottomB, pb.z, pb.x, topB, pb.z, pa.x, topA, pa.z, pa.x, bottomA, pa.z);
        heights = [bottomB, topB, topA, bottomA];
      } else {
        group.positions.push(pa.x, bottomA, pa.z, pa.x, topA, pa.z, pb.x, topB, pb.z, pb.x, bottomB, pb.z);
        heights = [bottomA, topA, topB, bottomB];
      }
      group.uvs.push(...layerUvs([xb / tile, bottomB / tile, xb / tile, topB / tile, xa / tile, topA / tile, xa / tile, bottomA / tile], seed));
    }
    for (const value of heights) group.shades.push(depthT(value));
    group.indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  };

  const plateBands = (from, to) => {
    const bands = [];
    let cursor = from;
    let guard = 0;
    while (to - cursor > EPS && guard < 512) {
      guard += 1;
      const next = Math.min(to, (Math.floor(cursor / PLATE + 1e-6) + 1) * PLATE);
      bands.push([cursor, next]);
      cursor = next;
    }
    return bands;
  };

  const sideFace = (cx, cz, dx, dz, y0, y1, key, openEdge = false, reach = depth) => {
    const style = styleOf(cx, cz) || 'dirt';
    const rockTile = tileOf('cliff', style);
    const hard = hardEdge(cx, cz, dx, dz);
    const bandDepth = hard ? PLATE : depth;
    const strips = Math.max(1, Math.round(bandDepth / PLATE));

    const heights = [];
    for (let i = 0; i <= subdivisions; i += 1) {
      const p = boundaryAt(cx, cz, dx, dz, i / subdivisions);
      heights.push(surface ? surface(p.gx, p.gz, cx, cz, dx, dz, y1) : y1);
    }
    const lowTop = Math.min(...heights);
    const bottom = openEdge ? Math.max(y0, lowTop - EDGE_DEPTH) : y0 - reach;
    const tops = heights.map((value) => Math.max(value, bottom));
    const faceTop = Math.max(...tops);
    if (bottom >= faceTop - EPS) return;
    const rockTop = Math.max(bottom, Math.floor((lowTop - bandDepth) / PLATE + 1e-6) * PLATE);
    const rockFrom = Math.max(bottom, rockTop - PLATE_SPAN);
    const rock = bucketOf(cx, cz, 'cliff', style);
    const band = bucketOf(cx, cz, 'soil', key);
    const rockSpan = (b0, b1) => {
      for (let i = 0; i < subdivisions; i += 1) {
        sideQuad(rock, cx, cz, dx, dz, i / subdivisions, (i + 1) / subdivisions, b0, b0, b1, b1, rockTile, null, bottom, faceTop);
      }
    };
    if (rockFrom > bottom + EPS) rockSpan(bottom, rockFrom);
    for (const [b, t] of plateBands(rockFrom, rockTop)) rockSpan(b, t);
    for (let i = 0; i < subdivisions; i += 1) {
      const a0 = i / subdivisions;
      const a1 = (i + 1) / subdivisions;
      const shoulderA = Math.max(rockTop, tops[i] - bandDepth);
      const shoulderB = Math.max(rockTop, tops[i + 1] - bandDepth);
      if (shoulderA > rockTop + EPS || shoulderB > rockTop + EPS) {
        sideQuad(rock, cx, cz, dx, dz, a0, a1, rockTop, rockTop, shoulderA, shoulderB, rockTile, null, bottom, faceTop);
      }
      for (let k = 0; k < strips; k += 1) {
        sideQuad(
          band, cx, cz, dx, dz, a0, a1,
          tops[i] - (k + 1) * PLATE, tops[i + 1] - (k + 1) * PLATE,
          tops[i] - k * PLATE, tops[i + 1] - k * PLATE,
          BAND_TILE,
          k,
          bottom,
          faceTop,
        );
      }
    }
  };

  for (const [id, { cx, cz, floor, top, surface }] of pillars) {
    const group = bucketOf(cx, cz, 'pillar', id);
    group.surface = surface;
    const tile = tileOf('cave', 'stone');
    if (detailedCave(group.surface) && options.coastalPillar) {
      const { positions, indices } = options.coastalPillar;
      const width = cellSize * 2;
      const height = top - floor + 0.18;
      let radiusSquared = 0;
      for (let i = 0; i < positions.length; i += 3) {
        const x = cx * cellSize - positions[i] * width;
        const y = top + (positions[i + 1] - 0.5) * height;
        const z = cz * cellSize + positions[i + 2] * width;
        if (y >= floor && y <= floor + 1.8) radiusSquared = Math.max(radiusSquared, (x - cx * cellSize) ** 2 + (z - cz * cellSize) ** 2);
        group.positions.push(x, y, z);
        group.uvs.push(x / tile, y / tile);
      }
      pillars.get(id).radius = Math.sqrt(radiusSquared);
      group.indices = indices;
      continue;
    }
    const seed = cx * 13 + cz * 47;
    const count = 20;
    const rows = [[-0.18, 1.18], [0.08, 1.15], [0.21, 1.04], [0.25, 0.91],
      [0.43, 0.89], [0.47, 0.99], [0.64, 0.94], [0.69, 0.84], [0.9, 0.96], [1, 0.78]];
    const rings = rows.map(([h, radius], row) => Array.from({ length: count }, (_, i) => {
      const a = (i + hash01(seed + i) * 0.4) * Math.PI * 2 / count;
      const ridge = 0.1 * Math.cos(3 * a + seed + h) + 0.06 * Math.sin(5 * a - h);
      const r = half * radius * (0.87 + ridge + hash01(seed - i) * 0.21 + 0.07 * hash01(seed + row * count + i));
      const slope = 0.14 * Math.cos(a + seed) * (1 - h);
      const y = floor + h * (top - floor) + slope - 0.09 * hash01(seed - row * count - i);
      return [cx * cellSize + r * Math.cos(a) + 0.11 * h, y, cz * cellSize + r * Math.sin(a) - 0.08 * h];
    }));
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      for (let k = 1; k < rings.length; k++) {
        const points = [rings[k - 1][i], rings[k - 1][j], rings[k][j], rings[k][i]];
        quad(group, points, points.flatMap((p, n) => [(i + (n === 1 || n === 2 ? 1 : 0)) * 2 / count, p[1] / tile]));
      }
      const start = group.positions.length / 3;
      for (const p of [rings.at(-1)[i], rings.at(-1)[j], [cx * cellSize, top, cz * cellSize]]) {
        group.positions.push(...p);
        group.uvs.push(p[0] / tile, p[2] / tile);
      }
      group.indices.push(start, start + 1, start + 2);
    }
  }

  for (const [id, runs] of solids) {
    if (!runs.length) continue;
    const [cx, cz] = id.split(',').map(Number);
    if (wanted && !wanted(cx, cz)) continue;
    const ownAir = air.get(id) || [];
    for (const [bottom, top] of runs) {
      for (const [dx, dz] of DIRECTIONS) {
        const nx = cx + dx;
        const nz = cz + dz;
        const neighborId = `${nx},${nz}`;
        const hasNeighbor = solids.has(neighborId);
        const neighborRuns = solids.get(neighborId) || [];
        const neighborAir = air.get(neighborId) || [];
        for (const [y0, y1] of exposedPieces(neighborRuns, bottom, top)) {
          if (!hasNeighbor) {
            sideFace(cx, cz, dx, dz, y0, y1, floorKey(cx, cz, 0), true);
            continue;
          }
          for (const piece of overlapPieces(neighborAir, y0, y1)) {
            const doorTop = doorSteps.get(`${piece.level}|${id}|${dx},${dz}`);
            if (doorTop !== undefined && (piece.level < 0 || piece.top <= doorTop + EPS)) continue;
            if (piece.level >= 0) {
              const overDoor = ownAir.some((span) => span.level < 0 && Math.abs(span.top - piece.bottom) <= EPS);
              sideFace(cx, cz, dx, dz, piece.bottom, piece.top, floorKey(cx, cz, 0), false, overDoor ? DOOR_LINTEL_DEPTH : depth);
              continue;
            }
            const ownFloor = ownAir.find((span) => span.level === piece.level);
            if (ownFloor && piece.top <= ownFloor.bottom + EPS && !hardEdge(cx, cz, dx, dz, piece.level)) continue;
            const pillar = pillars.get(id);
            if (detailedCave(pillar?.surface) && pillar.level === piece.level) continue;
            const ceilingStep = Boolean(pillar) || (Boolean(ownFloor) && piece.bottom >= ownFloor.top - EPS);
            const floor = floorAt(nx, nz, piece.level);
            const key = floor?.caveSurface || floor?.key || DEFAULT_FLOOR;
            const caveWall = bucketOf(cx, cz, ceilingStep ? 'ceilingStep' : 'cave', key);
            const caveTile = tileOf('cave', key);
            if (floor?.chasm && ownFloor && !ceilingStep) {
              const lip = (a, depth) => {
                const { gx, gz } = boundaryAt(cx, cz, dx, dz, a);
                const edgeY = options.caveEdge(gx, gz, cx, cz, piece.level) ?? ownFloor.bottom;
                const drop = edgeY - piece.bottom + 0.2;
                const rough = hash01(gx * 19 + gz * 53 + depth * 17);
                const out = depth === 0 || a === 0 || a === 1 ? 0 : (0.15 + rough * 0.55) * (depth === 1 ? 0.45 : 1);
                return [gx + dx * out, edgeY - depth * drop, gz + dz * out];
              };
              const strip = (a, b, low, high) => {
                const [from, to] = dx < 0 || dz > 0 ? [a, b] : [b, a];
                const points = [lip(from, low), lip(from, high), lip(to, high), lip(to, low)];
                quad(caveWall, points, points.flatMap(([x,y,z]) => [(x + z) / caveTile, y / caveTile]));
              };
              for (let i = 0; i < subdivisions; i++) {
                const a = i / subdivisions;
                const b = (i + 1) / subdivisions;
                strip(a, b, 0, 0.14);
                strip(a, b, 0.14, 0.42);
                strip(a, b, 0.42, 1);
              }
              continue;
            }
            for (const [b, t] of plateBands(ceilingStep ? piece.bottom : piece.bottom - CAVE_WALL_SKIRT, piece.top)) {
              wall(caveWall, cx, cz, dx, dz, b, t, caveTile);
            }
          }
        }
      }
      const below = ownAir.find((span) => Math.abs(span.top - bottom) <= EPS);
      if (below) {
        const key = floorKey(cx, cz, below.level);
        cap(bucketOf(cx, cz, 'ceiling', key), cx, cz, bottom, tileOf('ceiling', key));
      }
    }
  }

  const ringFloors = new Map();
  const deepCells = (world.floor || []).filter(cell => cell.caveSurface === 'deep');
  const deepBase = Math.min(...deepCells.map(cell => cell.liftY)) - CAVE_WALL_SKIRT;
  const deepCeilings = new Map(deepCells.map(cell => [`${cell.cx},${cell.cz}`, cell.ceilY]));
  const deepTopNear = (cx, cz) => {
    let top = -Infinity;
    for (let dx = -DEEP_CUT_REACH; dx <= DEEP_CUT_REACH; dx += 1) {
      for (let dz = -DEEP_CUT_REACH; dz <= DEEP_CUT_REACH; dz += 1) {
        top = Math.max(top, deepCeilings.get(`${cx + dx},${cz + dz}`) ?? -Infinity);
      }
    }
    return top;
  };
  for (const [id, spans] of air) {
    const caves = spans.filter((span) => span.level < 0);
    if (!caves.length) continue;
    const [cx, cz] = id.split(',').map(Number);
    const lowest = caves.reduce((a, b) => a.bottom <= b.bottom ? a : b);
    const floor = lowest.bottom;
    const rock = floorAt(cx, cz, lowest.level)?.caveSurface || 'stone';
    if (rock === 'deep') {
      const backing = bucketOf(cx, cz, 'ringWall', rock);
      for (const [dx, dz] of DIRECTIONS) {
        const adjacent = air.get(`${cx + dx},${cz + dz}`);
        if (adjacent?.some(span => span.level === lowest.level)) continue;
        if (floor - CAVE_WALL_SKIRT > deepBase) wall(backing, cx, cz, dx, dz, deepBase, floor - CAVE_WALL_SKIRT, tileOf('ringWall', rock));
      }
    }
    const width = rock === 'deep' ? 2 : 1;
    for (let dx = -width; dx <= width; dx += 1) {
      for (let dz = -width; dz <= width; dz += 1) {
        if (!dx && !dz) continue;
        const ringId = `${cx + dx},${cz + dz}`;
        if (rock === 'deep' ? air.get(ringId)?.some(span => span.level === lowest.level) : caveAt(cx + dx, cz + dz)) continue;
        if (doorOutsides.has(ringId) || pillars.has(ringId)) continue;
        const known = ringFloors.get(ringId);
        const distance = Math.abs(dx) + Math.abs(dz);
        if (!known || floor < known.floor || (floor === known.floor && distance < known.distance)) {
          ringFloors.set(ringId, { floor, rock, distance });
        }
      }
    }
  }
  const rings = new Map();
  for (const [id, { floor, rock }] of ringFloors) {
    const run = (solids.get(id) || []).find(([start, end]) => start <= floor + EPS && end > floor + EPS);
    if (!run || run[1] - floor <= EPS) continue;
    const [cx, cz] = id.split(',').map(Number);
    rings.set(id, { cx, cz, rock, floor, bottom: Math.max(run[0], rock === 'deep' ? deepBase : floor - CAVE_WALL_SKIRT), cut: rock === 'deep' ? deepTopNear(cx, cz) : floor + ringHeight, top: run[1] });
  }
  const ringHeightAt = (ring, gx, gz, dx, dz) => {
    const side = dx !== 0 || dz !== 0;
    const ground = side
      ? (surface ? surface(gx, gz, ring.cx, ring.cz, dx, dz, ring.top) : ring.top)
      : (groundAt ? groundAt(gx, gz) : ring.top);
    const height = Number.isFinite(ground) ? ground : ring.top;
    return Math.max(ring.bottom, Math.min(ring.cut, height) - RING_CAP_DROP);
  };
  const ringCap = (ring) => {
    const group = bucketOf(ring.cx, ring.cz, 'ringCap', ring.rock);
    const tile = tileOf('ringCap', 'stone');
    if (ring.rock === 'deep') {
      const base = Math.max(ring.bottom, ring.floor - CAVE_WALL_SKIRT);
      if (base < Math.min(ring.top, ring.cut) - RING_CAP_DROP) cap(group, ring.cx, ring.cz, base, tile);
    }
    const x0 = ring.cx * cellSize - half;
    const z0 = ring.cz * cellSize - half;
    const start = group.positions.length / 3;
    for (let j = 0; j <= subdivisions; j += 1) {
      for (let i = 0; i <= subdivisions; i += 1) {
        const gx = x0 + (cellSize * i) / subdivisions;
        const gz = z0 + (cellSize * j) / subdivisions;
        const dx = i === 0 ? -1 : i === subdivisions ? 1 : 0;
        const dz = dx !== 0 ? 0 : j === 0 ? -1 : j === subdivisions ? 1 : 0;
        const edge = i === 0 || i === subdivisions || j === 0 || j === subdivisions;
        const point = edge ? shifted(gx, gz) : { x: gx, z: gz };
        group.positions.push(point.x, ringHeightAt(ring, gx, gz, dx, dz), point.z);
        group.uvs.push(gx / tile, gz / tile);
      }
    }
    const row = subdivisions + 1;
    for (let j = 0; j < subdivisions; j += 1) {
      for (let i = 0; i < subdivisions; i += 1) {
        const a = start + j * row + i;
        group.indices.push(a, a + 1, a + row + 1, a, a + row + 1, a + row);
      }
    }
  };
  const cutRim = (ring, dx, dz, span) => {
    const group = bucketOf(ring.cx, ring.cz, 'rim', ring.rock);
    const tile = tileOf('rim', 'stone');
    let previous;
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const { gx, gz } = boundaryAt(ring.cx, ring.cz, dx, dz, i / steps);
      const noise = hash01(gx * 19 + gz * 53);
      const height = span.bottom + 0.22 + 0.19 * noise;
      const at = (offset, y) => [gx + dx * offset, y, gz + dz * offset];
      const row = [at(0.16, span.bottom - 0.42), at(0.06 + noise * 0.07, height - 0.12),
        at(-0.09, height), at(-0.38 - noise * 0.16, height - 0.08), at(-0.55, span.bottom - 0.42)];
      if (previous) {
        for (let k = 1; k < row.length; k++) {
          const points = [previous[k - 1], row[k - 1], row[k], previous[k]];
          quad(group, points, points.flatMap(([x, y, z]) => [(dx ? z : x) / tile, (dx * x + dz * z + y) / tile]));
        }
      }
      previous = row;
    }
  };
  for (const ring of rings.values()) {
    ringCap(ring);
    const sides = bucketOf(ring.cx, ring.cz, 'ringWall', ring.rock);
    const sideTile = tileOf('ringWall', 'stone');
    for (const [dx, dz] of DIRECTIONS) {
      const adjacent = air.get(`${ring.cx + dx},${ring.cz + dz}`);
      if (adjacent?.some(span => span.level < 0) && !rings.has(`${ring.cx + dx},${ring.cz + dz}`)) {
        for (const span of adjacent) {
          if (span.level < 0 && ring.top > span.bottom + 0.5) cutRim(ring, dx, dz, span);
        }
        continue;
      }
      const neighbor = rings.get(`${ring.cx + dx},${ring.cz + dz}`);
      for (let i = 0; i < subdivisions; i += 1) {
        const a0 = i / subdivisions;
        const a1 = (i + 1) / subdivisions;
        const pA = boundaryAt(ring.cx, ring.cz, dx, dz, a0);
        const pB = boundaryAt(ring.cx, ring.cz, dx, dz, a1);
        const topA = ringHeightAt(ring, pA.gx, pA.gz, dx, dz);
        const topB = ringHeightAt(ring, pB.gx, pB.gz, dx, dz);
        const bottomA = neighbor ? Math.min(topA, ringHeightAt(neighbor, pA.gx, pA.gz, -dx, -dz)) : ring.bottom;
        const bottomB = neighbor ? Math.min(topB, ringHeightAt(neighbor, pB.gx, pB.gz, -dx, -dz)) : ring.bottom;
        if (topA - bottomA <= EPS && topB - bottomB <= EPS) continue;
        sideQuad(sides, ring.cx, ring.cz, dx, dz, a0, a1, bottomA, bottomB, topA, topB, sideTile, null, ring.bottom, ring.cut);
      }
    }
  }

  return buckets;
}
