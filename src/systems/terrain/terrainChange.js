// Část terénu: pozná, která políčka se od minulé stavby změnila, aby se přestavělo jen jejich okolí.
// Pamatuje si jen krátké značky políček, ne body terénu. Když se změna týká jeskyní, přechodů nebo mostů, vrátí null = přestavět vše.
import { PLANE_LAYERS, levelOfEntry } from '../../data/maps/areaShape.js';
import { MESH_CHUNK } from './terrainSettings.js';

const CHANGE_REACH = 3;
const MAX_PIECE_SHARE = 0.34;

function mixText(seed, text) {
  let mark = seed;
  for (let i = 0; i < text.length; i += 1) mark = Math.imul(mark ^ text.charCodeAt(i), 16777619);
  return mark;
}

function cellMarks(world) {
  const layers = world || {};
  const marks = new Map();
  const keys = new Map();
  let far = mixText(0, JSON.stringify(layers.bridges || []));
  for (const name of PLANE_LAYERS) {
    for (const entry of layers[name] || []) {
      if (!entry || !Number.isFinite(entry.cx) || !Number.isFinite(entry.cz)) continue;
      const text = name + JSON.stringify(entry);
      if (levelOfEntry(entry) !== 0 || entry.crystal || entry.brokenBridge) {
        far = mixText(far, text);
        continue;
      }
      const id = `${entry.cx},${entry.cz}`;
      marks.set(id, mixText(marks.get(id) || 0, text));
      if (name === 'floor' && entry.key) keys.set(id, entry.key);
    }
  }
  return { marks, keys, far };
}

function changedGridCells(now, old, add) {
  for (let index = 0; index < now.heights.length; index += 1) {
    const hard = now.hard[index] !== old.hard[index];
    if (!hard && now.heights[index] === old.heights[index]) continue;
    add(`${now.x + (index % now.width)},${now.z + Math.floor(index / now.width)}`, hard);
  }
}

export function pieceOf(cx, cz) {
  return `${Math.floor(cx / MESH_CHUNK)}|${Math.floor(cz / MESH_CHUNK)}`;
}

export function spreadCells(cells, reach) {
  const out = new Set();
  for (const id of cells) {
    const [cx, cz] = id.split(',').map(Number);
    for (let dx = -reach; dx <= reach; dx += 1) {
      for (let dz = -reach; dz <= reach; dz += 1) out.add(`${cx + dx},${cz + dz}`);
    }
  }
  return out;
}

export default {
  trackWorld(mapKey, world) {
    const wet = new Set();
    for (const [cx, cz] of this.groundCells) {
      const water = this.waterAtCell(cx, cz);
      if (water !== null && this.field.heightAtCell(cx, cz) <= water + 0.001) wet.add(`${cx},${cz}`);
    }
    return { mapKey, ...cellMarks(world), grid: this.field.gridAt(0), wet, links: JSON.stringify(this.movementConnectors || []) };
  },

  findChange(old, now) {
    if (!old || !old.grid || !now.grid || old.mapKey !== now.mapKey || old.far !== now.far || old.links !== now.links) return null;
    if (['x', 'z', 'width', 'height'].some((name) => old.grid[name] !== now.grid[name])) return null;
    const cells = new Set();
    const blendCells = new Set();
    let keys = false;
    let shape = false;
    const add = (id, blend) => {
      cells.add(id);
      if (blend) blendCells.add(id);
    };
    changedGridCells(now.grid, old.grid, add);
    for (const id of new Set([...old.marks.keys(), ...now.marks.keys()])) {
      if (old.marks.get(id) === now.marks.get(id)) continue;
      const moved = old.marks.has(id) !== now.marks.has(id);
      const recolored = old.keys.get(id) !== now.keys.get(id);
      if (moved) shape = true;
      if (moved || recolored) keys = true;
      add(id, moved || recolored);
    }
    for (const id of new Set([...old.wet, ...now.wet])) {
      if (old.wet.has(id) !== now.wet.has(id)) add(id, true);
    }
    let lowestBefore = Infinity;
    for (const id of cells) {
      const [cx, cz] = id.split(',').map(Number);
      lowestBefore = Math.min(lowestBefore, old.grid.heights[(cz - old.grid.z) * old.grid.width + cx - old.grid.x]);
    }
    const near = spreadCells(cells, CHANGE_REACH);
    for (const record of this.movementConnectors || []) {
      if ([record.from, record.to].some((end) => near.has(`${end.cx},${end.cz}`))) return null;
    }
    const pieces = new Set([...near].map((id) => pieceOf(...id.split(',').map(Number))));
    const total = Math.ceil(now.grid.width / MESH_CHUNK) * Math.ceil(now.grid.height / MESH_CHUNK);
    if (pieces.size > total * MAX_PIECE_SHARE) return null;
    return { cells, near, pieces, keys, shape, lowestBefore, blendCells: spreadCells(blendCells, 1) };
  },
};
