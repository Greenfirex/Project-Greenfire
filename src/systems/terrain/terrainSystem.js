// Terén krajiny — spojitá plocha podle druhu povrchu, bok mapy a neviditelná vrstva pro klikání.
// Výšku bere z výškového modelu, takže mezi buňkami nevznikají štěrbiny.
import '@babylonjs/core/Meshes/Builders/groundBuilder';
import '@babylonjs/core/Meshes/Builders/linesBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector2, Vector4 } from '@babylonjs/core/Maths/math.vector';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { CELL_SIZE } from '../../utils/gridMath.js';
import { warnMissingWiring } from '../../utils/missingWiring.js';
import { createTerrainField } from '../../utils/terrainField.js';
import { getMap } from '../../data/catalogs/maps.js';
import { DEFAULT_FLOOR, surfaceEntries } from '../../data/catalogs/decorations.js';
import { groundCells, worldCells, planeLevels, levelOfEntry, columnsByCell } from '../../data/maps/areaShape.js';
import { buildColumnRuns } from '../../utils/terrainRuns.js';
import { caveVolumePlan } from './runVolume.js';
import { REVEAL_CUT_ABOVE_FLOOR } from '../../utils/revealGlsl.js';
import { buildCornerDebugMeshes, buildSolidBlockMesh } from './terrainDebug.js';
import { valueNoise } from '../../utils/noise.js';
import { SURFACE_SUB, SURFACE_CHUNK, MESH_CHUNK, WALL_TILE, SURFACE_VERTEX_TINT, pointId } from './terrainSettings.js';
import terrainMaterialsParts from './terrainMaterials.js';
import terrainBridgesParts from './terrainBridges.js';
import terrainCavesParts from './terrainCaves.js';
import terrainMassParts from './terrainMass.js';
import terrainPickingParts from './terrainPicking.js';

const RISE_SAMPLES = 8;
const CLIFF_LOW_GAP = 0.9;
const CLIFF_TOP_GAP = 0.25;
const SURFACE_BLEND_RADIUS = 1.8;
const SURFACE_BLEND_SLOTS = 3;
const SURFACE_BLEND_SOFTMIN = 0.35;
const SURFACE_BLEND_COLLAR = 0.25;
const SURFACE_BLEND_TEXEL = CELL_SIZE / 8;
const SURFACE_BLEND_NOISE = CELL_SIZE;
const SURFACE_BLEND_GRAIN = CELL_SIZE / 4;
const SURFACE_BLEND_WARP = CELL_SIZE * 2.2;
const SURFACE_BLEND_TONGUE = CELL_SIZE * 1.1;
const SURFACE_BLEND_EDGE_WOBBLE = CELL_SIZE * 0.8;
const SURFACE_BLEND_EDGE_SWING = 0.42;
const BLEND_NEIGHBORS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];
const CLIFF_WAVE = 0.16;
const CLIFF_WAVE_SCALE = 0.45;
const SURFACE_SIDES = [
  { dx: -1, dz: 0 },
  { dx: 1, dz: 0 },
  { dx: 0, dz: -1 },
  { dx: 0, dz: 1 },
];

function planeView(field, level) {
  if (!field || !level) return field;
  return {
    heightAt: (x, z) => field.heightAt(x, z, level),
    heightAtCell: (cx, cz) => field.heightAtCell(cx, cz, level),
    heightAtSide: (x, z, cx, cz) => field.heightAtSide(x, z, cx, cz, level),
    isHardEdge: (cx, cz, dx, dz) => field.isHardEdge(cx, cz, dx, dz, level),
    cliffStyleAt: (cx, cz) => field.cliffStyleAt(cx, cz, level),
    isHole: (cx, cz) => field.isHole(cx, cz, level),
  };
}

function surfaceLookups(field, keys, cliffPoints, cliffShifts, welded) {
  const keyAt = (cx, cz) => keys.get(`${cx},${cz}`) || null;
  const positionOf = (point) => {
    const id = pointId(point.gx, point.gz);
    const shift = cliffPoints.has(id) ? cliffShifts.get(id) : null;
    return {
      px: point.gx + (shift ? shift.x : 0),
      pz: point.gz + (shift ? shift.z : 0),
    };
  };
  const heightOf = (point, cx, cz) => {
    const pos = positionOf(point);
    return field.heightAtSide(pos.px, pos.pz, cx, cz);
  };
  const weldedAt = (id, cx, cz) => {
    const value = welded.get(`${id}|${cx},${cz}`);
    return value === undefined ? null : value;
  };
  return { keyAt, positionOf, heightOf, weldedAt };
}

function joinValues(parts, name) {
  const joined = new Float32Array(parts.reduce((sum, part) => sum + part[name].length, 0));
  let offset = 0;
  for (const part of parts) {
    joined.set(part[name], offset);
    offset += part[name].length;
  }
  return joined;
}

function joinIndices(parts) {
  const joined = new Uint32Array(parts.reduce((sum, part) => sum + part.indices.length, 0));
  let offset = 0;
  let firstVertex = 0;
  for (const part of parts) {
    for (const index of part.indices) {
      joined[offset] = index + firstVertex;
      offset += 1;
    }
    firstVertex += part.positions.length / 3;
  }
  return joined;
}

function joinSurfaceData(parts) {
  const data = new VertexData();
  data.positions = joinValues(parts, 'positions');
  data.indices = joinIndices(parts);
  data.uvs = joinValues(parts, 'uvs');
  data.colors = joinValues(parts, 'colors');
  data.normals = joinValues(parts, 'normals');
  return data;
}

function cliffOffset(x, z) {
  return (valueNoise(x * CLIFF_WAVE_SCALE + 11.3, z * CLIFF_WAVE_SCALE - 7.1) - 0.5) * 2 * CLIFF_WAVE;
}

function wallBetween(field, ax, az, bx, bz) {
  const sx = Math.sign(bx - ax);
  const sz = Math.sign(bz - az);
  if (sx && (field.isHardEdge(ax, az, sx, 0) || field.isHardEdge(bx, bz, -sx, 0))) return true;
  if (sz && (field.isHardEdge(ax, az, 0, sz) || field.isHardEdge(bx, bz, 0, -sz))) return true;
  return false;
}

export default class TerrainSystem {

  constructor(scene) {
    this.s = scene;
    this.ground = null;
    this.surfaces = [];
    this.materials = new Map();
    this.blendPlugins = new Map();
    this.reliefLayers = null;
    this.blendTextures = new Map();
    this.weightTextures = [];
    this.causticPlugins = [];
    this.wetPlugins = [];
    this.cliffMaterials = null;
    this.cliffBlendTextures = [];
    this.gridLines = null;
    this.gridVisible = false;
    this.volumePool = new Map();

    this.field = null;
    this.floorKeys = new Map();
    this.mapKey = null;
    this.bridges = [];
    this.seaDry = { texture: null, area: new Vector4(0, 0, 1, 1) };
    this.mouths = new Map();
    this.setCaveBridgeRepaired();
    this.surfaceEdge = new Map();
    this.cavePools = new Map();
    this.caveFloors = new Map();
    this.crystals = [];
    this.coastalEntrance = new Float32Array(4);
    this.ready = Promise.resolve(null);
    this.waterLevelAtCell = null;
  }

  waterAtCell(cx, cz) {
    if (this.waterLevelAtCell) return this.waterLevelAtCell(cx, cz);
    warnMissingWiring('terén: hladina vody');
    return null;
  }

  whenReady() {
    return this.ready || Promise.resolve();
  }

  heightAt(x, z, level = 0) {
    return this.field ? this.field.heightAt(x, z, level) : 0;
  }

  heightAtCell(cx, cz, level = 0) {
    return this.field ? this.field.heightAtCell(cx, cz, level) : 0;
  }

  solidRuns() {
    if (!this.columnRuns) this.columnRuns = buildColumnRuns(this.layout || {});
    return this.columnRuns;
  }

  hardEdgeAt(cx, cz, dx, dz) {
    return this.field && this.field.isHardEdge ? this.field.isHardEdge(cx, cz, dx, dz) : false;
  }

  urlFlag(name) {
    if (typeof location === 'undefined' || !location.search) return false;
    try {
      return new URLSearchParams(location.search).has(name);
    } catch {
      return false;
    }
  }

  solidDebugEnabled() {
    return this.urlFlag('solid');
  }

  surfaceShiftAt(gx, gz) {
    const shifts = this.surfaceShift;
    if (!shifts) return null;
    return shifts.get(pointId(gx, gz)) || null;
  }

  floorKeyAt(cx, cz) {
    return this.floorKeys ? this.floorKeys.get(String(cx) + ',' + String(cz)) || null : null;
  }

  clear() {
    const kept = this.volumeMeshes();
    for (const mesh of [this.ground, this.gridLines, ...this.surfaces]) {
      if (mesh && !mesh.isDisposed() && !kept.has(mesh)) mesh.dispose(false, false);
    }
    this.ground = null;
    this.surfaces = [];
    this.gridLines = null;
    this.field = null;
    this.floorKeys.clear();
    this.bridges = [];
    this.groundCells = [];
    this.realCells = [];
  }

  resetSurfaces() {
    const kept = this.volumeMeshes();
    for (const mesh of this.surfaces) {
      if (mesh && !mesh.isDisposed() && !kept.has(mesh)) mesh.dispose(false, false);
    }
    this.surfaces = [];
    this.roofMeshes = [];
    for (const texture of this.weightTextures) texture.dispose();
    this.weightTextures = [];
    this.shelfAnchors = [];
    this.bridges = [];
    this.surfaceEdge.clear();
    this.cavePools.clear();
    this.caveFloors.clear();
  }

  createSteps(mapKey, world = null) {
    const map = getMap(mapKey);
    if (!map) return null;
    let plan;
    const prepare = () => {
      if (this.mapKey && this.mapKey !== mapKey) this.disposeMaterials();
      this.mapKey = mapKey;
      this.layout = world;
      this.groundCells = groundCells(world);
      this.realCells = worldCells(world);
      this.field = createTerrainField(world);
      this.columnRuns = null;
      const vents = this.connectorInfo();
      this.mouths = vents.mouths;
      const doors = this.caveDoors(true);
      const entrance = doors.find(door => door.otherLevel === 0 && door.autoStyle === 'coastal');
      this.coastalDoor = entrance;
      this.coastalEntrance.fill(0);
      if (entrance) {
        this.coastalEntrance.set([
          (entrance.cx + entrance.dx / 2) * CELL_SIZE, entrance.floor,
          (entrance.cz + entrance.dz / 2) * CELL_SIZE, 1,
        ]);
      }
      this.field.setDoorBlends(doors);
      plan = caveVolumePlan(world || {}, doors, REVEAL_CUT_ABOVE_FLOOR);
      this.cavePillars = plan.pillars;
      this.resetSurfaces();
    };
    const finish = () => {
      for (const mesh of this.surfaces) {
        if (!mesh.parent && !mesh.isWorldMatrixFrozen) mesh.freezeWorldMatrix();
      }
      this.ready = Promise.resolve(this.surfaces);
      if (this.onRebuilt) this.onRebuilt();
    };
    if (this.solidDebugEnabled()) {
      return [{
        kind: 'field',
        run: () => {
          prepare();
          this.dropVolumePool();
          const blocks = buildSolidBlockMesh(this, world, WALL_TILE);
          if (blocks) this.surfaces.push(blocks);
          this.createPicker(this.pickCells());
          finish();
        },
      }];
    }
    const steps = [{ kind: 'field', run: prepare }];
    for (const level of planeLevels(world)) {
      steps.push({ kind: level === 0 ? 'surface' : 'caveSurface', run: () => this.createSurface(map, groundCells(world, level), level) });
    }
    steps.push({ kind: 'mass', run: () => this.createVolumeMass(map, plan) });
    steps.push({
      kind: 'grid',
      run: () => {
        this.createEdgeAnchors();
        this.createCaveCrystals();
        if (this.urlFlag('corners')) this.surfaces.push(...buildCornerDebugMeshes(this));
        this.createPicker(this.pickCells());
        this.refreshGridLines();
        finish();
      },
    });
    return steps;
  }

  surfaceWeights(packed, width, height, x, z, texelX, texelZ) {
    const origin = new Vector2(x, z);
    const scale = new Vector2(1 / (width * texelX), 1 / (height * texelZ));
    const texture = new RawTexture(packed, width, height, Constants.TEXTUREFORMAT_RGBA, this.s, false, false, Texture.BILINEAR_SAMPLINGMODE);
    texture.wrapU = Texture.CLAMP_ADDRESSMODE;
    texture.wrapV = Texture.CLAMP_ADDRESSMODE;
    this.weightTextures.push(texture);
    return { texture, origin, scale };
  }

  createSurface(map, cells, level = 0) {
    const suffix = level === 0 ? '' : `_L${level}`;
    const tint = new Color3(...SURFACE_VERTEX_TINT);
    const step = CELL_SIZE / SURFACE_SUB;
    const half = CELL_SIZE / 2;
    const groups = new Map();
    const keys = new Map();
    const floorKeys = new Map();
    for (const entry of (this.layout || {}).floor || []) {
      if (!entry || !Number.isFinite(entry.cx) || !Number.isFinite(entry.cz)) continue;
      if (levelOfEntry(entry) !== level) continue;
      if (entry.key) floorKeys.set(`${entry.cx},${entry.cz}`, entry.key);
    }
    for (const [cx, cz] of cells) {
      keys.set(`${cx},${cz}`, floorKeys.get(`${cx},${cz}`) || DEFAULT_FLOOR);
    }
    if (level === 0) this.floorKeys = keys;
    const field = planeView(this.field, level);
    const cliffPoints = new Set();
    const cliffShifts = new Map();
    const welded = new Map();
    const { keyAt, positionOf, heightOf, weldedAt } = surfaceLookups(field, keys, cliffPoints, cliffShifts, welded);
    const thresholdKeys = this.thresholdKeys(level);
    const thresholds = new Set([...thresholdKeys.keys()].map((id) => id.split('>')[0]));
    const neighbourKey = (cx, cz, nx, nz) => thresholdKeys.get(`${cx},${cz}>${nx},${nz}`) || keyAt(nx, nz);
    if (level < 0) this.caveFloors.set(level, { keys, stones: [] });
    const coastal = level < 0 ? this.coastalFloorBlend(map, level, neighbourKey, cells, keys) : null;
    const caveColumns = columnsByCell(this.layout || {});
    const overCaveAt = (cx, cz) => {
      const planes = caveColumns.get(`${cx},${cz}`) || [];
      for (const plane of planes) {
        if (plane.level < level && Number.isFinite(plane.ceil)) return true;
      }
      return false;
    };
    const mouthFloor = new Map();
    for (const [id, mouth] of this.mouths || []) {
      if (mouth.level !== level || !Number.isFinite(mouth.bottom)) continue;
      const [cell, dir] = id.split('|');
      const [mCx, mCz] = cell.split(',').map(Number);
      const [dirX, dirZ] = dir.split(',').map(Number);
      const key = `${mCx + dirX},${mCz + dirZ}|${-dirX},${-dirZ}`;
      const prev = mouthFloor.get(key);
      const middle = (mouth.bottom + this.field.heightAtCell(mCx + dirX, mCz + dirZ, level)) / 2;
      if (prev === undefined || middle < prev) mouthFloor.set(key, middle);
    }
    const spreads = (key) => {
      const cfg = this.surfaceConfig(key);
      return Boolean(cfg && cfg.spreads);
    };
    const chunkCells = new Map();
    for (const cell of cells) {
      const id = `${keyAt(cell[0], cell[1])}|${Math.floor(cell[0] / SURFACE_CHUNK)}|${Math.floor(cell[1] / SURFACE_CHUNK)}`;
      if (!chunkCells.has(id)) chunkCells.set(id, []);
      chunkCells.get(id).push(cell);
    }
    const partnerFor = (key, chunk = null) => {
      if (spreads(key)) return [];
      const counts = new Map();
      const own = (chunk && chunkCells.get(`${key}|${chunk.chunkX}|${chunk.chunkZ}`)) || cells;
      for (const [cx, cz] of own) {
        if (keyAt(cx, cz) !== key) continue;
        for (const [dx, dz] of BLEND_NEIGHBORS) {
          const other = neighbourKey(cx, cz, cx + dx, cz + dz);
          if (!other || other === key) continue;
          counts.set(other, (counts.get(other) || 0) + 1);
        }
      }
      const ranked = [...counts.entries()].sort((a, b) => {
        const spreadA = spreads(a[0]) ? 1 : 0;
        const spreadB = spreads(b[0]) ? 1 : 0;
        if (spreadA !== spreadB) return spreadB - spreadA;
        return b[1] - a[1];
      });
      return ranked.slice(0, SURFACE_BLEND_SLOTS).map(([other]) => other);
    };
    const weightsFor = (partner, seed) => {
      const blendRadius = this.surfaceConfig(partner).blendRadius ?? SURFACE_BLEND_RADIUS;
      const spreadsPartner = spreads(partner);
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const [cx, cz] of cells) {
        minX = Math.min(minX, cx);
        maxX = Math.max(maxX, cx);
        minZ = Math.min(minZ, cz);
        maxZ = Math.max(maxZ, cz);
      }
      const x0 = minX * CELL_SIZE - half;
      const x1 = maxX * CELL_SIZE + half;
      const z0 = minZ * CELL_SIZE - half;
      const z1 = maxZ * CELL_SIZE + half;
      const spanX = x1 - x0;
      const spanZ = z1 - z0;
      const width = Math.max(2, Math.ceil(spanX / SURFACE_BLEND_TEXEL));
      const height = Math.max(2, Math.ceil(spanZ / SURFACE_BLEND_TEXEL));
      const data = new Uint8Array(width * height);
      const smooth = (t) => t * t * (3 - 2 * t);
      const isDry = (cx, cz) => {
        if (level < 0) return true;
        const water = this.waterAtCell(cx, cz);
        return water === null || field.heightAtCell(cx, cz) > water + 0.001;
      };
      const blockedFrom = (cx, cz, nx, nz) => {
        const dx = nx - cx;
        const dz = nz - cz;
        if (dx && dz) {
          const blockedA = wallBetween(field, cx, cz, cx + dx, cz) || wallBetween(field, cx + dx, cz, nx, nz);
          const blockedB = wallBetween(field, cx, cz, cx, cz + dz) || wallBetween(field, cx, cz + dz, nx, nz);
          return blockedA && blockedB;
        }
        return wallBetween(field, cx, cz, nx, nz);
      };
      const cellsWide = maxX - minX + 1;
      const cellsDeep = maxZ - minZ + 1;
      const cellInfo = new Array(cellsWide * cellsDeep);
      const infoAt = (cx, cz) => {
        const index = (cz - minZ) * cellsWide + (cx - minX);
        let info = cellInfo[index];
        if (info) return info;
        const dry = isDry(cx, cz);
        if (keyAt(cx, cz) === partner) {
          info = { partner: true, near: null };
        } else {
          const near = [];
          for (const [dx, dz] of BLEND_NEIGHBORS) {
            const nx = cx + dx;
            const nz = cz + dz;
            const across = thresholdKeys.get(`${cx},${cz}>${nx},${nz}`);
            if ((across || keyAt(nx, nz)) !== partner) continue;
            if (!across && dry && blockedFrom(cx, cz, nx, nz)) continue;
            near.push(nx, nz);
          }
          info = { partner: false, near };
        }
        cellInfo[index] = info;
        return info;
      };
      const weightAt = (i, j) => {
        const z = z0 + (j + 0.5) * (spanZ / height);
        const x = x0 + (i + 0.5) * (spanX / width);
        const cx = Math.floor((x + half) / CELL_SIZE);
        const cz = Math.floor((z + half) / CELL_SIZE);
        const info = infoAt(cx, cz);
        if (info.partner) {
          data[j * width + i] = 255;
          return;
        }
        const near = info.near;
        if (!near.length) return;
        let reach = 0;
        let nearest = Infinity;
        for (let n = 0; n < near.length; n += 2) {
          const nx = near[n];
          const nz = near[n + 1];
          const gapX = Math.abs(x - nx * CELL_SIZE) - half;
          const gapZ = Math.abs(z - nz * CELL_SIZE) - half;
          const distance = Math.hypot(Math.max(gapX, 0), Math.max(gapZ, 0));
          nearest = Math.min(nearest, distance);
          reach += Math.exp(-distance / SURFACE_BLEND_SOFTMIN);
        }
        if (reach <= 0) return;
        const soft = Math.max(0, -SURFACE_BLEND_SOFTMIN * Math.log(reach));
        const coarse = valueNoise(x / SURFACE_BLEND_NOISE, z / SURFACE_BLEND_NOISE);
        const fine = valueNoise(x / SURFACE_BLEND_GRAIN + 13.7, z / SURFACE_BLEND_GRAIN - 5.1);
        const warp = valueNoise(x / SURFACE_BLEND_WARP + 41.3, z / SURFACE_BLEND_WARP - 17.9);
        const tongue = valueNoise(
          x / SURFACE_BLEND_TONGUE + warp * 2.6,
          z / SURFACE_BLEND_TONGUE - warp * 2.1,
        );
        const band = blendRadius
          * (0.65 + 0.7 * coarse)
          * (0.9 + 0.2 * fine)
          * (0.55 + 0.9 * tongue);
        const fade = Math.min(1, Math.max(0, (soft - SURFACE_BLEND_COLLAR) / band));
        const limit = smooth(Math.min(1, (CELL_SIZE - nearest) / (CELL_SIZE * 0.6)));
        const swing = valueNoise(x / SURFACE_BLEND_EDGE_WOBBLE + seed * 23.9, z / SURFACE_BLEND_EDGE_WOBBLE - seed * 61.4);
        const variation = spreadsPartner ? 1 : 1 - SURFACE_BLEND_EDGE_SWING * swing;
        data[j * width + i] = Math.round(255 * (1 - smooth(fade)) * limit * variation);
      };
      const perCell = Math.round(CELL_SIZE / SURFACE_BLEND_TEXEL);
      const touched = new Uint8Array(cellsWide * cellsDeep);
      for (const [cx, cz] of cells) {
        if (keyAt(cx, cz) !== partner && !thresholds.has(`${cx},${cz}`)) continue;
        for (let dz = -1; dz <= 1; dz += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            const col = cx + dx - minX;
            const row = cz + dz - minZ;
            if (col < 0 || row < 0 || col >= cellsWide || row >= cellsDeep) continue;
            const index = row * cellsWide + col;
            if (touched[index]) continue;
            touched[index] = 1;
            for (let j = row * perCell; j < Math.min(height, (row + 1) * perCell); j += 1) {
              for (let i = col * perCell; i < Math.min(width, (col + 1) * perCell); i += 1) weightAt(i, j);
            }
          }
        }
      }
      return { data, width, height, x0, z0, texelX: spanX / width, texelZ: spanZ / height };
    };
    const packWeights = (layers, region, spreadIndex) => {
      const { width, height, x0, z0, texelX, texelZ } = layers[0];
      const clampTo = (value, size) => Math.max(0, Math.min(size, value));
      const i0 = clampTo(Math.floor((region.minCx * CELL_SIZE - half - x0) / texelX), width);
      const i1 = clampTo(Math.ceil(((region.maxCx + 1) * CELL_SIZE - half - x0) / texelX), width);
      const j0 = clampTo(Math.floor((region.minCz * CELL_SIZE - half - z0) / texelZ), height);
      const j1 = clampTo(Math.ceil(((region.maxCz + 1) * CELL_SIZE - half - z0) / texelZ), height);
      const cropW = Math.max(2, i1 - i0);
      const cropH = Math.max(2, j1 - j0);
      const packed = new Uint8Array(cropW * cropH * 4);
      for (let j = 0; j < cropH && j0 + j < height; j += 1) {
        const from = (j0 + j) * width + i0;
        for (let i = 0; i < cropW && i0 + i < width; i += 1) {
          const offset = (j * cropW + i) * 4;
          const sand = spreadIndex < 0 ? 0 : layers[spreadIndex].data[from + i];
          for (let k = 0; k < layers.length; k += 1) {
            const value = layers[k].data[from + i];
            packed[offset + (k === 0 ? 3 : k - 1)] = k === spreadIndex ? sand : Math.round(value * (1 - sand / 255));
          }
        }
      }
      return this.surfaceWeights(packed, cropW, cropH, x0 + i0 * texelX, z0 + j0 * texelZ, texelX, texelZ);
    };
    const groupFor = (key, cx, cz, roof = false) => {
      const shore = coastal?.cells.get(`${cx},${cz}`);
      const deep = shore?.caveSurface === 'deep';
      if (shore) key = coastal.key;
      const chunkX = Math.floor(cx / SURFACE_CHUNK);
      const chunkZ = Math.floor(cz / SURFACE_CHUNK);
      const id = `${shore ? shore.caveSurface : key}|${roof ? 'roof' : chunkX + '|' + chunkZ}`;
      let group = groups.get(id);
      if (!group) {
        const cfg = this.surfaceConfig(key);
        group = {
          key,
          shore: Boolean(shore),
          deep,
          roof: Boolean(roof),
          chunkX: roof ? 0 : chunkX,
          chunkZ: roof ? 0 : chunkZ,
          positions: [],
          indices: [],
          uvs: [],
          colors: [],
          vertices: new Map(),
          tile: (cfg && cfg.tile) || 1,
        };
        groups.set(id, group);
      }
      return group;
    };
    const addVertex = (group, vertexId, px, pz, py) => {
      const index = group.positions.length / 3;
      group.vertices.set(vertexId, index);
      group.positions.push(px, py, pz);
      group.uvs.push(px / group.tile, pz / group.tile);
      group.colors.push(tint.r, tint.g, tint.b, 1);
      return index;
    };

    for (const [cx, cz] of cells) {
      if (!keyAt(cx, cz)) continue;
      const x0 = cx * CELL_SIZE - half;
      const z0 = cz * CELL_SIZE - half;
      for (const side of SURFACE_SIDES) {
        if (side.dx < 0 || side.dz < 0) continue;
        const nx = cx + side.dx;
        const nz = cz + side.dz;
        if (!keyAt(nx, nz)) continue;
        if (!field.isHardEdge(cx, cz, side.dx, side.dz)) continue;
        let x1;
        let z1;
        let x2;
        let z2;
        if (side.dx) {
          x1 = x0 + CELL_SIZE;
          z1 = z0;
          x2 = x1;
          z2 = z0 + CELL_SIZE;
        } else {
          x1 = x0;
          z1 = z0 + CELL_SIZE;
          x2 = x0 + CELL_SIZE;
          z2 = z1;
        }
        for (let i = 0; i <= SURFACE_SUB; i += 1) {
          const t = i / SURFACE_SUB;
          const gx = x1 + (x2 - x1) * t;
          const gz = z1 + (z2 - z1) * t;
          const id = pointId(gx, gz);
          cliffPoints.add(id);
          if (level < 0 || i === 0 || i === SURFACE_SUB) continue;
          const entry = cliffShifts.get(id) || { x: 0, z: 0 };
          if (side.dx) entry.x = cliffOffset(gx, gz);
          else entry.z = cliffOffset(gx + 37.9, gz - 19.4);
          cliffShifts.set(id, entry);
        }
      }
    }
    if (level === 0) this.surfaceShift = cliffShifts;

    const cliffValues = new Map();
    for (const [cx, cz] of cells) {
      const key = keyAt(cx, cz);
      if (!this.surfaceConfig(key)) continue;
      const x0 = cx * CELL_SIZE - half;
      const z0 = cz * CELL_SIZE - half;
      for (let i = 0; i <= SURFACE_SUB; i += 1) {
        for (let j = 0; j <= SURFACE_SUB; j += 1) {
          const gx = x0 + i * step;
          const gz = z0 + j * step;
          const id = pointId(gx, gz);
          if (!cliffPoints.has(id)) continue;
          const value = heightOf({ gx, gz }, cx, cz);
          const list = cliffValues.get(id);
          if (list) list.push({ cx, cz, height: value });
          else cliffValues.set(id, [{ cx, cz, height: value }]);
        }
      }
    }

    for (const [id, list] of cliffValues) {
      const groupOf = list.map(() => -1);
      let groupCount = 0;
      for (let start = 0; start < list.length; start += 1) {
        if (groupOf[start] !== -1) continue;
        const group = groupCount;
        groupCount += 1;
        groupOf[start] = group;
        const queue = [start];
        while (queue.length) {
          const current = list[queue.pop()];
          for (const side of SURFACE_SIDES) {
            for (let j = 0; j < list.length; j += 1) {
              if (groupOf[j] !== -1) continue;
              const other = list[j];
              if (other.cx !== current.cx + side.dx || other.cz !== current.cz + side.dz) continue;
              if (field.isHardEdge(current.cx, current.cz, side.dx, side.dz)) continue;
              groupOf[j] = group;
              queue.push(j);
            }
          }
        }
      }
      const groupTops = new Array(groupCount).fill(-Infinity);
      for (let i = 0; i < list.length; i += 1) {
        const index = groupOf[i];
        if (list[i].height > groupTops[index]) groupTops[index] = list[i].height;
      }
      for (let i = 0; i < list.length; i += 1) {
        welded.set(`${id}|${list[i].cx},${list[i].cz}`, groupTops[groupOf[i]]);
      }
    }

    this.surfaceEdge.set(level, { weldedAt, cliffPoints, heightOf });

    if (level === 0) this.bridges = this.bridgePlansFor(map, keyAt, positionOf, weldedAt);

    for (const [cx, cz] of cells) {
      const key = keyAt(cx, cz);
      if (!this.surfaceConfig(key)) continue;
      const roof = overCaveAt(cx, cz);
      const group = groupFor(key, cx, cz, roof);
      const x0 = cx * CELL_SIZE - half;
      const z0 = cz * CELL_SIZE - half;
      const grid = [];
      for (let i = 0; i <= SURFACE_SUB; i += 1) {
        const row = [];
        for (let j = 0; j <= SURFACE_SUB; j += 1) {
          const gx = x0 + i * step;
          const gz = z0 + j * step;
          const id = pointId(gx, gz);
          const split = cliffPoints.has(id);
          const vertexId = split ? `${gx},${gz}|${cx},${cz}` : `${gx},${gz}`;
          const known = group.vertices.get(vertexId);
          if (known !== undefined) {
            row.push(known);
            continue;
          }
          const point = { gx, gz };
          const pos = split ? positionOf(point) : { px: gx, pz: gz };
          const weldedValue = split ? weldedAt(id, cx, cz) : null;
          const edge = i === 0 || i === SURFACE_SUB || j === 0 || j === SURFACE_SUB;
          let py = weldedValue !== null
            ? weldedValue
            : (!split && edge ? field.heightAt(pos.px, pos.pz) : heightOf(point, cx, cz));
          let mouthFlat = null;
          if (edge && mouthFloor.size) {
            const sx = i === 0 ? -1 : i === SURFACE_SUB ? 1 : 0;
            const sz = j === 0 ? -1 : j === SURFACE_SUB ? 1 : 0;
            const take = (dx, dz) => {
              const value = mouthFloor.get(`${cx},${cz}|${dx},${dz}`);
              if (value !== undefined) mouthFlat = mouthFlat === null ? value : Math.min(mouthFlat, value);
            };
            if (sx !== 0) take(sx, 0);
            if (sz !== 0) take(0, sz);
            if (mouthFlat !== null) py = mouthFlat;
          }
          let px = pos.px;
          let pz = pos.pz;
          if (mouthFlat !== null) {
            px = gx;
            pz = gz;
          }
          row.push(addVertex(group, vertexId, px, pz, py));
        }
        grid.push(row);
      }
      for (let i = 0; i < SURFACE_SUB; i += 1) {
        for (let j = 0; j < SURFACE_SUB; j += 1) {
          const a = grid[i][j];
          const b = grid[i + 1][j];
          const c = grid[i + 1][j + 1];
          const d = grid[i][j + 1];
          group.indices.push(a, b, c, a, c, d);
        }
      }
    }

    const layerCache = new Map();
    const blendCache = new Map();
    const usableOf = (partnerKeys) => partnerKeys.filter((partner) => {
      const cfg = this.surfaceConfig(partner);
      return cfg && cfg.texture;
    });
    const comboOf = (key, partnerKeys) => `${key}|${usableOf(partnerKeys).join('+')}`;
    const comboRegions = new Map();
    const widenRegion = (combo, minCx, maxCx, minCz, maxCz) => {
      const region = comboRegions.get(combo);
      if (!region) {
        comboRegions.set(combo, { minCx, maxCx, minCz, maxCz });
        return;
      }
      region.minCx = Math.min(region.minCx, minCx);
      region.maxCx = Math.max(region.maxCx, maxCx);
      region.minCz = Math.min(region.minCz, minCz);
      region.maxCz = Math.max(region.maxCz, maxCz);
    };
    const blendFor = (key, partnerKeys) => {
      const usable = usableOf(partnerKeys);
      if (!usable.length) return null;
      const id = comboOf(key, partnerKeys);
      if (blendCache.has(id)) return blendCache.get(id);
      const partners = usable.map((partner) => ({
        key: partner,
        tile: this.surfaceConfig(partner).tile || 1,
        color: this.surfaceColor(partner, map),
      }));
      const surfaces = [key, ...usable];
      const layers = surfaces.map((surface) => {
        if (!layerCache.has(surface)) layerCache.set(surface, weightsFor(surface, surfaceSeeds.get(surface)));
        return layerCache.get(surface);
      });
      const blend = { partners, weights: packWeights(layers, comboRegions.get(id), surfaces.findIndex(spreads)) };
      blendCache.set(id, blend);
      return blend;
    };
    const floorKinds = new Set();
    for (const group of groups.values()) if (!group.shore) floorKinds.add(group.key);
    const surfaceSeeds = new Map(surfaceEntries().map(({ key }, index) => [key, index + 1]));
    const kindPartners = new Map();
    for (const key of floorKinds) kindPartners.set(key, partnerFor(key));
    for (const [cx, cz] of cells) {
      const key = keyAt(cx, cz);
      if (kindPartners.has(key)) widenRegion(comboOf(key, kindPartners.get(key)), cx - 1, cx + 1, cz - 1, cz + 1);
    }
    const chunkPartners = new Map();
    for (const group of groups.values()) {
      if (group.shore || group.roof || !group.positions.length) continue;
      const partners = partnerFor(group.key, group);
      chunkPartners.set(group, partners);
      widenRegion(
        comboOf(group.key, partners),
        group.chunkX * SURFACE_CHUNK - 1,
        (group.chunkX + 1) * SURFACE_CHUNK,
        group.chunkZ * SURFACE_CHUNK - 1,
        (group.chunkZ + 1) * SURFACE_CHUNK,
      );
    }
    const blends = new Map();
    for (const key of floorKinds) blends.set(key, blendFor(key, kindPartners.get(key)));

    const borderNormals = new Map();
    const onBorder = (value) => {
      const rounded = Math.round(value);
      return Math.abs(value - rounded) < 0.001 && Math.abs(rounded % 2) === 1;
    };
    const borderId = (px, pz) => `${Math.round(px * 1000)},${Math.round(pz * 1000)}`;
    for (const group of groups.values()) {
      if (!group.positions.length) continue;
      group.normals = [];
      VertexData.ComputeNormals(group.positions, group.indices, group.normals);
      const total = group.positions.length / 3;
      for (let v = 0; v < total; v += 1) {
        const px = group.positions[v * 3];
        const pz = group.positions[v * 3 + 2];
        if (!onBorder(px) && !onBorder(pz)) continue;
        const id = borderId(px, pz);
        let entry = borderNormals.get(id);
        if (!entry) {
          entry = { x: 0, y: 0, z: 0, count: 0 };
          borderNormals.set(id, entry);
        }
        entry.x += group.normals[v * 3];
        entry.y += group.normals[v * 3 + 1];
        entry.z += group.normals[v * 3 + 2];
        entry.count += 1;
      }
    }
    for (const group of groups.values()) {
      if (!group.positions.length) continue;
      const total = group.positions.length / 3;
      for (let v = 0; v < total; v += 1) {
        const px = group.positions[v * 3];
        const pz = group.positions[v * 3 + 2];
        if (!onBorder(px) && !onBorder(pz)) continue;
        const entry = borderNormals.get(borderId(px, pz));
        if (!entry || entry.count < 2) continue;
        const length = Math.hypot(entry.x, entry.y, entry.z);
        if (length < 1e-6) continue;
        group.normals[v * 3] = entry.x / length;
        group.normals[v * 3 + 1] = entry.y / length;
        group.normals[v * 3 + 2] = entry.z / length;
      }
    }

    const pieces = new Map();
    for (const group of groups.values()) {
      if (!group.positions.length) continue;
      const key = group.key;
      const base = group.shore ? 'terrainSurface_coastal' : key === DEFAULT_FLOOR ? 'terrainSurface' : `terrainSurface_${key}`;
      if (group.roof) {
        const roof = new Mesh(`${base}_roof${suffix}`, this.s);
        joinSurfaceData([group]).applyToMesh(roof);
        roof.isPickable = false;
        roof.receiveShadows = true;
        roof.metadata = { level, roof: true };
        roof.material = this.materialFor(key, map, group.shore ? coastal : blends.get(key), level, group.deep);
        this.surfaces.push(roof);
        this.roofMeshes.push(roof);
        continue;
      }
      const material = this.materialFor(key, map, group.shore ? coastal : blendFor(key, chunkPartners.get(group)), level, group.deep);
      const pieceX = Math.floor(group.chunkX * SURFACE_CHUNK / MESH_CHUNK);
      const pieceZ = Math.floor(group.chunkZ * SURFACE_CHUNK / MESH_CHUNK);
      const id = `${material.uniqueId}|${pieceX}|${pieceZ}`;
      const piece = pieces.get(id);
      if (piece) piece.parts.push(group);
      else pieces.set(id, { name: `${base}_c${pieceX}_${pieceZ}${suffix}`, material, parts: [group] });
    }
    for (const { name, material, parts } of pieces.values()) {
      const mesh = new Mesh(name, this.s);
      joinSurfaceData(parts).applyToMesh(mesh);
      mesh.isPickable = false;
      mesh.receiveShadows = true;
      mesh.metadata = { level };
      mesh.material = material;
      this.surfaces.push(mesh);
    }

    if (this.bridges.length) this.createBridges(map, blends);
    if (level === 0) this.shelfAnchors = [];
  }

  walkHeightAt(x, z, level = 0) {
    const deck = level === 0 ? this.bridgeDeckAt(x, z) : this.caveBridgeDeckAt(x, z, level);
    return deck === null ? this.heightAt(x, z, level) : deck;
  }

  riseNear(x, z, radius, level = 0, standY = null) {
    const base = Number.isFinite(standY) ? standY : this.walkHeightAt(x, z, level);
    let rise = 0;
    for (let index = 0; index < RISE_SAMPLES; index += 1) {
      const angle = (index / RISE_SAMPLES) * Math.PI * 2;
      const height = this.walkHeightAt(x + Math.cos(angle) * radius, z + Math.sin(angle) * radius, level);
      rise = Math.max(rise, height - base);
    }
    return rise;
  }

  cliffOverlap(x, z, level = 0) {
    const field = this.field;
    if (!field) return -Infinity;
    if ((level === 0 ? this.bridgeDeckAt(x, z) : this.caveBridgeDeckAt(x, z, level)) !== null) return -Infinity;
    const cx = Math.round(x / CELL_SIZE);
    const cz = Math.round(z / CELL_SIZE);
    const half = CELL_SIZE / 2;
    const here = field.heightAtCell(cx, cz, level);
    let overlap = -Infinity;
    for (const side of SURFACE_SIDES) {
      if (!field.isHardEdge(cx, cz, side.dx, side.dz, level)) continue;
      const below = here < field.heightAtCell(cx + side.dx, cz + side.dz, level);
      const margin = below ? CLIFF_LOW_GAP : CLIFF_TOP_GAP;
      const distance = side.dx !== 0
        ? (side.dx > 0 ? cx * CELL_SIZE + half - x : x - (cx * CELL_SIZE - half))
        : (side.dz > 0 ? cz * CELL_SIZE + half - z : z - (cz * CELL_SIZE - half));
      overlap = Math.max(overlap, margin - distance);
    }
    return overlap;
  }
}

Object.assign(TerrainSystem.prototype, terrainMaterialsParts, terrainBridgesParts, terrainCavesParts, terrainMassParts, terrainPickingParts);
