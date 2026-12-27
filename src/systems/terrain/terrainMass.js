// Část terénu: hmota skály — boky útesů a okraje mapy a body na hranách, kam se sází rostliny.
// Patří k TerrainSystem (sdílí jeho this); jen ho dělí, aby hlavní soubor zůstal přehledný.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CELL_SIZE } from '../../utils/gridMath.js';
import { loadModel } from '../../utils/assetLoader.js';
import { ASSET_DIRS } from '../../data/catalogs/assetPaths.js';
import { buildRunVolumeBuckets } from './runVolume.js';
import { valueNoise, smoothstep } from '../../utils/noise.js';
import { SURFACE_SUB, MESH_CHUNK, WALL_TILE, SURFACE_VERTEX_TINT, SHADOW_ONLY_LAYER, pointId, detailedCave } from './terrainSettings.js';
import { valuesMark } from '../../utils/valuesMark.js';
import { pieceOf } from './terrainChange.js';
import { SHORE_ATTRIBUTE, shoreMark } from './cliffShorePlugin.js';
import { sameValues } from '../../utils/sameValues.js';

const EDGE_ANCHOR_DEPTH = 0.4;
const SURFACE_DEPTH = 1;
const RING_KINDS = ['ringWall', 'ringCap', 'pillar', 'rim'];
const CAVE_ROCK_KINDS = ['cave', 'ceiling', 'ceilingStep', ...RING_KINDS];
const SHADOW_ONLY_KINDS = ['ceilingStep'];
const CELL_KEY_STEP = 100000;
const WALL_SIDES = [[-0.3, -0.3], [-0.3, 0.3], [0.3, -0.3], [0.3, 0.3]];

function wallTint(x, y, z, t) {
  const grain = valueNoise(x * 0.37 + 4.1, z * 0.37 - 2.3);
  const stripe = 0.5 + 0.5 * Math.sin(y * 0.95 + grain * 3.1);
  const base = 0.66 + 0.34 * Math.pow(t, 0.62);
  const moss = smoothstep(0.70, 0.97, t + (grain - 0.5) * 0.18) * (0.35 + 0.65 * grain);
  const contact = 0.58 + 0.42 * smoothstep(0.02, 0.26, t);
  const shade = base * (0.86 + 0.16 * grain) * (0.90 + 0.14 * stripe) * contact;
  return {
    r: shade * (1 - 0.12 * moss),
    g: shade * (1 + 0.03 * moss),
    b: shade * (1 - 0.20 * moss),
    moss,
  };
}

export default {
  async loadCoastalPillar(floor) {
    if (this.coastalPillar || !floor.some(cell => detailedCave(cell.caveSurface))) return;
    const root = await loadModel(this.s, `${ASSET_DIRS.rocks}cave_pillar.glb`);
    const mesh = root?.getChildMeshes()[0];
    if (mesh) this.coastalPillar = { positions: mesh.getVerticesData('position'), indices: mesh.getIndices() };
  },

  createVolumeMass(map, plan, change = null) {
    const rebuilt = ({ kind, chunkX, chunkZ }) => !change || RING_KINDS.includes(kind) || change.pieces.has(`${chunkX}|${chunkZ}`);
    const shade = { cave: 0.62, ceiling: 0.42, ringWall: 0.62, ringCap: 0.3, pillar: 0.7, rim: 0.48 };
    const buckets = buildRunVolumeBuckets(this.layout || {}, {
      chunkSize: MESH_CHUNK,
      cellSize: CELL_SIZE,
      tileOf: (kind, name) => {
        if (kind === 'cliff' || CAVE_ROCK_KINDS.includes(kind)) return WALL_TILE;
        const cfg = this.surfaceConfig(name);
        return (cfg && cfg.tile) || 1;
      },
      subdivisions: SURFACE_SUB,
      depth: SURFACE_DEPTH,
      styleOf: (cx, cz) => (this.field && this.field.cliffStyleAt ? this.field.cliffStyleAt(cx, cz) : null),
      surface: (gx, gz, cx, cz, dx, dz, fallback) => this.edgeHeightAt(gx, gz, cx, cz, dx, dz, fallback),
      hardEdge: (cx, cz, dx, dz, level = 0) => (this.field && this.field.isHardEdge ? this.field.isHardEdge(cx, cz, dx, dz, level) : false),
      shiftAt: (gx, gz) => this.surfaceShiftAt(gx, gz),
      caveEdge: (gx, gz, cx, cz, level) => this.edgeHeightAt(gx, gz, cx, cz, 0, 0, null, level),
      plan,
      coastalPillar: this.coastalPillar,
      groundAt: (gx, gz) => this.heightAt(gx, gz, 0),
      wanted: change ? (cx, cz) => change.pieces.has(pieceOf(cx, cz)) : null,
    });
    const old = this.volumePool;
    const next = new Map();
    for (const [id, entry] of old) {
      if (rebuilt(entry.mesh.metadata)) continue;
      old.delete(id);
      next.set(id, entry);
    }
    const pooled = new Set([...old.values()].map((entry) => entry.mesh));
    this.surfaces = this.surfaces.filter((mesh) => !pooled.has(mesh));
    for (const group of buckets) {
      if (!group.positions.length) continue;
      const id = this.volumeMeshName(group);
      const packed = {
        kind: group.kind,
        name: group.name,
        positions: new Float32Array(group.positions),
        indices: new Uint32Array(group.indices),
        uvs: new Float32Array(group.uvs),
        shades: group.shades ? new Float32Array(group.shades) : null,
      };
      const mark = valuesMark([packed.positions, packed.indices, packed.uvs, packed.shades]);
      const same = old.get(id);
      let mesh;
      if (same && same.mark === mark) {
        old.delete(id);
        mesh = same.mesh;
      } else {
        mesh = this.buildVolumeMesh(packed, id, Number.isFinite(shade[group.kind]) ? shade[group.kind] : 1);
      }
      if (!next.has(id)) next.set(id, { mesh, mark });
      if (group.kind === 'cliff') {
        mesh.material = this.cliffMaterialFor(group.name === 'dirt' ? 'dirt' : 'stone');
      } else if (group.kind === 'cave' && detailedCave(group.name)) {
        mesh.material = this.coastalRockMaterial('terrainCaveWallMat', group.name === 'deep');
      } else if (CAVE_ROCK_KINDS.includes(group.kind)) {
        const cutRock = group.kind === 'pillar' || group.kind === 'rim';
        if (!RING_KINDS.includes(group.kind)) mesh.material = this.caveRockMaterial(group.kind === 'ceiling');
        else if (detailedCave(group.surface || group.name)) mesh.material = this.coastalRockMaterial(cutRock ? 'terrainCaveCutMat' : 'terrainCaveRingMat', (group.surface || group.name) === 'deep');
        else mesh.material = this.caveRingMaterial(cutRock, group.kind === 'pillar');
      } else if (group.kind === 'soil') {
        mesh.material = this.bandMaterialFor(group.name, map);
      } else {
        mesh.material = this.materialFor(group.name, map);
      }
      mesh.isPickable = false;
      mesh.receiveShadows = true;
      const pillarCaster = group.kind === 'pillar' && detailedCave(group.surface);
      mesh.metadata = {
        volume: pillarCaster || !RING_KINDS.includes(group.kind),
        shadowChunk: pillarCaster || group.kind === 'cliff' || group.kind === 'cave' || group.kind === 'ceiling' || SHADOW_ONLY_KINDS.includes(group.kind),
        kind: group.kind,
        key: group.name,
        chunkX: group.chunkX,
        chunkZ: group.chunkZ,
      };
      if (SHADOW_ONLY_KINDS.includes(group.kind)) mesh.layerMask = SHADOW_ONLY_LAYER;
      if (RING_KINDS.includes(group.kind)) {
        mesh.setEnabled(Boolean(this.caveRingOn));
        this.caveRingDirty = true;
      }
      this.surfaces.push(mesh);
    }
    for (const entry of old.values()) entry.mesh.dispose(false, false);
    this.volumePool = next;
  },

  buildVolumeMesh(group, name, factor) {
    const total = group.positions.length / 3;
    const colors = new Float32Array(total * 4);
    const mosses = group.kind === 'cliff' ? new Float32Array(total) : null;
    for (let i = 0; i < total; i += 1) {
      const px = group.positions[i * 3];
      const pz = group.positions[i * 3 + 2];
      const grain = 0.94 + 0.12 * valueNoise(px * 0.55 + 7.3, pz * 0.55 - 3.9);
      if (mosses) {
        const tint = wallTint(px, group.positions[i * 3 + 1], pz, group.shades[i] || 0);
        colors[i * 4] = tint.r * grain;
        colors[i * 4 + 1] = tint.g * grain;
        colors[i * 4 + 2] = tint.b * grain;
        colors[i * 4 + 3] = 1;
        mosses[i] = tint.moss;
      } else {
        colors[i * 4] = SURFACE_VERTEX_TINT[0] * factor * grain;
        colors[i * 4 + 1] = SURFACE_VERTEX_TINT[1] * factor * grain;
        colors[i * 4 + 2] = SURFACE_VERTEX_TINT[2] * factor * grain;
        colors[i * 4 + 3] = 1;
      }
    }
    const mesh = new Mesh(name, this.s);
    const data = new VertexData();
    data.positions = group.positions;
    data.indices = group.indices;
    data.uvs = group.uvs;
    data.colors = colors;
    data.normals = new Float32Array(group.positions.length);
    VertexData.ComputeNormals(group.positions, group.indices, data.normals);
    data.applyToMesh(mesh);
    if (mosses && group.name !== 'dirt') mesh.setVerticesData('mossMask', mosses, false, 1);
    else if (CAVE_ROCK_KINDS.includes(group.kind)) mesh.setVerticesData('mossMask', new Float32Array(total), false, 1);
    return mesh;
  },

  volumeMeshes() {
    return new Set([...this.volumePool.values()].map((entry) => entry.mesh));
  },

  dropVolumePool() {
    for (const entry of this.volumePool.values()) entry.mesh.dispose(false, false);
    this.volumePool = new Map();
  },

  volumeMeshName(group) {
    const suffix = `c${group.chunkX}_${group.chunkZ}`;
    if (group.kind === 'ceiling') return `terrainCeiling_vol_${suffix}_${group.name}`;
    if (group.kind === 'ceilingStep') return `terrainCeilingStep_vol_${suffix}_${group.name}`;
    if (group.kind === 'cave') return `terrainCaveWall_vol_${suffix}_${group.name}`;
    if (group.kind === 'pillar') return `terrainCaveRing_pillar_${group.name}`;
    if (RING_KINDS.includes(group.kind)) return `terrainCaveRing_vol_${suffix}_${group.kind}_${group.name}`;
    if (group.kind === 'soil') return `terrainSoil_vol_${suffix}_${group.name}`;
    return `terrainVolume_${suffix}_${group.name}`;
  },

  eachCliffSide(visit) {
    const field = this.field;
    if (!field || !field.heightAtCell) return;
    const seen = new Set();
    const half = CELL_SIZE / 2;
    for (const [cx, cz] of this.realCells || []) {
      if (!this.floorKeyAt(cx, cz)) continue;
      const here = field.heightAtCell(cx, cz);
      if (!Number.isFinite(here)) continue;
      const x0 = cx * CELL_SIZE - half;
      const z0 = cz * CELL_SIZE - half;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!this.hardEdgeAt(cx, cz, dx, dz)) continue;
        const below = field.heightAtCell(cx + dx, cz + dz);
        if (below >= here - 0.001) continue;
        if (!this.floorKeyAt(cx + dx, cz + dz)) continue;
        const edgeId = `${Math.round((cx + dx * 0.5) * 4)},${Math.round((cz + dz * 0.5) * 4)}`;
        if (seen.has(edgeId)) continue;
        seen.add(edgeId);
        visit({ cx, cz, dx, dz, here, below, x0, z0 });
      }
    }
  },

  wetWalls(shoreAtCell) {
    const known = new Map();
    const levelAt = (x, z) => {
      const cx = Math.round(x / CELL_SIZE);
      const cz = Math.round(z / CELL_SIZE);
      const id = cx * CELL_KEY_STEP + cz;
      let mark = known.get(id);
      if (mark === undefined) {
        mark = shoreMark(shoreAtCell(cx, cz));
        known.set(id, mark);
      }
      return mark;
    };
    for (const mesh of this.surfaces) {
      if (mesh.metadata?.kind !== 'cliff') continue;
      const points = mesh.getVerticesData('position');
      const shores = new Float32Array(points.length / 3);
      for (let i = 0; i < shores.length; i += 1) {
        for (const [dx, dz] of WALL_SIDES) {
          shores[i] = Math.max(shores[i], levelAt(points[i * 3] + dx, points[i * 3 + 2] + dz));
        }
      }
      const old = mesh.getVerticesData(SHORE_ATTRIBUTE);
      if (!old || !sameValues(old, shores)) mesh.setVerticesData(SHORE_ATTRIBUTE, shores, false, 1);
    }
  },

  cliffFaces() {
    const doorSides = new Map();
    for (const door of this.caveDoors()) {
      doorSides.set(`${door.cx},${door.cz}|${door.dx},${door.dz}`, door.top);
      doorSides.set(`${door.cx + door.dx},${door.cz + door.dz}|${-door.dx},${-door.dz}`, door.top);
    }
    const isDoor = (cx, cz, dx, dz) => doorSides.has(`${cx},${cz}|${dx},${dz}`);
    const faces = [];
    this.eachCliffSide(({ cx, cz, dx, dz, here, below, x0, z0 }) => {
      const doorTop = doorSides.get(`${cx},${cz}|${dx},${dz}`);
      const lintel = doorTop !== undefined;
      const gx = dx !== 0 ? x0 + (dx > 0 ? CELL_SIZE : 0) : x0 + CELL_SIZE / 2;
      const gz = dz !== 0 ? z0 + (dz > 0 ? CELL_SIZE : 0) : z0 + CELL_SIZE / 2;
      const top = this.edgeHeightAt(gx, gz, cx, cz, dx, dz, here);
      if (!Number.isFinite(top)) return;
      const alongX = dx !== 0 ? 0 : 1;
      const alongZ = dx !== 0 ? 1 : 0;
      faces.push({
        cx,
        cz,
        dx,
        dz,
        x: gx,
        z: gz,
        top,
        foot: lintel ? doorTop : below,
        lintel,
        style: this.field.cliffStyleAt(cx, cz) || 'dirt',
        doorBefore: isDoor(cx - alongX, cz - alongZ, dx, dz),
        doorAfter: isDoor(cx + alongX, cz + alongZ, dx, dz),
      });
    });
    return faces;
  },

  createEdgeAnchors() {
    if (!this.shelfAnchors) return;
    this.eachCliffSide(({ cx, cz, dx, dz, here, below, x0, z0 }) => {
      const rim = [0, 1, 2, 3, 4].map((step) => {
        const t = step / 4;
        const gx = dx !== 0 ? x0 + (dx > 0 ? CELL_SIZE : 0) : x0 + CELL_SIZE * t;
        const gz = dz !== 0 ? z0 + (dz > 0 ? CELL_SIZE : 0) : z0 + CELL_SIZE * t;
        const shift = this.surfaceShiftAt(gx, gz);
        return {
          x: gx + (shift ? shift.x : 0),
          y: this.edgeHeightAt(gx, gz, cx, cz, dx, dz, here),
          z: gz + (shift ? shift.z : 0),
        };
      });
      for (const step of [1, 3]) {
        if (!Number.isFinite(rim[step].y)) continue;
        this.shelfAnchors.push({
          ...rim[step],
          cx,
          cz,
          rim: rim.slice(step - 1, step + 2),
          dirX: dx,
          dirZ: dz,
          depth: EDGE_ANCHOR_DEPTH,
          drop: here - below,
        });
      }
    });
  },

  edgeHeightAt(gx, gz, cx, cz, dx, dz, fallback, level = 0) {
    const field = this.field;
    if (!field || !field.heightAtSide) return fallback;
    const source = this.surfaceEdge.get(level);
    let height;
    if (source) {
      const id = pointId(gx, gz);
      const welded = source.weldedAt(id, cx, cz);
      if (welded !== null) height = welded;
      else if (source.cliffPoints.has(id)) height = source.heightOf({ gx, gz }, cx, cz);
      else height = field.heightAt(gx, gz, level);
    } else {
      height = field.heightAt(gx, gz, level);
    }
    return Number.isFinite(height) ? height : fallback;
  },
};
