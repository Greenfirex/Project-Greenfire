// Kreslí travnatý porost na buňkách označených v mapě — trsy se houpou ve větru.
// Druh určuje poloha (písek, stromy, skvrny) nebo předvolba vybraná ve štětci.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Vector3, Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { CELL_SIZE, worldToCell } from '../../utils/gridMath.js';
import { warnMissingWiring } from '../../utils/missingWiring.js';
import { cellNoise, patchValue } from '../../utils/decoPlacement.js';
import { valueNoise, smoothstep } from '../../utils/noise.js';
import { closestStep, plantSpring } from './plantMotion.js';
import { plantParts } from '../../utils/plantParts.js';
import { sameValues } from '../../utils/sameValues.js';
import { dropPointCopy } from '../../utils/pointCopy.js';
import { createGrassMaterial } from './grassShader.js';
import { GRASS_TYPES, GRASS_MIXES, GRASS_ORDER, GRASS_COVER, GRASS_FRINGE, GRASS_CLUMP_SIZE, GRASS_EDGE, GRASS_GROUND, GRASS_WILD, grassFloor, grassGroundUrl } from '../../data/catalogs/grass.js';

const GRASS_LIFT = 0.02;
const TREE_CLEARANCE = 0.35;
const CHUNK_CELLS = 10;
const ZONES_ACROSS = 2;
const GROW_MS = 1.5;
const BOUNDS_SIDE = 1.5;
const BOUNDS_UP = 2.5;
const CHUNK_WORLD = CELL_SIZE * CHUNK_CELLS;
const ZONE_WORLD = CHUNK_WORLD / ZONES_ACROSS;
const VIEW_MARGIN = 6;
const VIEW_HYSTERESIS = 4;
const SLOT_CAP = 700000;
const COVER_SEGMENTS = 2;
const COVER_BLADES = 4;
const COVER_WIDTH = 0.027;
const ACCENT_SPREAD = 0.7;
const FRINGE_CURVE = [
  { out: 0, up: 0, half: 1 },
  { out: 0.45, up: 0.1, half: 1 },
  { out: 0.8, up: -0.25, half: 0.75 },
  { out: 1, up: -1, half: 0.12 },
];

function isFree(deco, cx, cz) {
  if (deco.isBlocked(cx, cz) && !deco.isTreeCell(cx, cz)) return false;
  if (deco.surfaceKeyAt(cx, cz)) return false;
  return true;
}

function neighbourSurface(deco, cx, cz) {
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dz = -1; dz <= 1; dz += 1) {
      if (!dx && !dz) continue;
      if (deco.surfaceKeyAt(cx + dx, cz + dz)) return true;
    }
  }
  return false;
}

function neighbourCover(deco, cx, cz) {
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dz = -1; dz <= 1; dz += 1) {
      if (!dx && !dz) continue;
      if (deco.isTreeCell(cx + dx, cz + dz)) return true;
      if (deco.isBlocked(cx + dx, cz + dz)) return true;
    }
  }
  return false;
}

function coverShape(height) {
  const positions = [];
  const uvs = [];
  const normals = [];
  const indices = [];
  for (let blade = 0; blade < COVER_BLADES; blade += 1) {
    const angle = blade * 2.4;
    const dirX = Math.cos(angle);
    const dirZ = Math.sin(angle);
    const length = height * (1.14 - blade * 0.115);
    const spread = height * (0.17 + blade * 0.1);
    const offset = positions.length / 3;
    for (let s = 0; s <= COVER_SEGMENTS; s += 1) {
      const t = s / COVER_SEGMENTS;
      const half = COVER_WIDTH * 0.5 * (1 - Math.pow(t, 1.6) * 0.96) * (1.08 - blade * 0.055);
      const out = 0.013 + spread * t * (0.3 + 0.7 * t);
      const y = length * t - spread * 0.25 * t * t;
      positions.push(
        dirX * out - dirZ * half, y, dirZ * out + dirX * half,
        dirX * out + dirZ * half, y, dirZ * out - dirX * half,
      );
      uvs.push(blade, t, blade, t);
      const bend = spread / length * (0.3 + 1.4 * t);
      normals.push(-dirX, bend, -dirZ, -dirX, bend, -dirZ);
      if (s > 0) {
        const a = offset + (s - 1) * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  return { positions, uvs, normals, indices, height };
}

function fringeShape(seed) {
  const positions = [];
  const uvs = [];
  const normals = [];
  const indices = [];
  for (let blade = 0; blade < GRASS_FRINGE.blades; blade += 1) {
    const side = (blade + cellNoise(seed, blade, 5)) / GRASS_FRINGE.blades - 0.5;
    const root = side * GRASS_FRINGE.spread;
    const fan = side * 0.12 + (cellNoise(seed, blade, 7) - 0.5) * 0.1;
    const reach = GRASS_FRINGE.reach * (0.7 + cellNoise(seed, blade, 11) * 0.5);
    const hang = GRASS_FRINGE.hang * (0.25 + cellNoise(seed, blade, 13) * 0.75);
    const offset = positions.length / 3;
    FRINGE_CURVE.forEach((point, step) => {
      const t = step / (FRINGE_CURVE.length - 1);
      const half = GRASS_FRINGE.bladeWidth * 0.5 * point.half;
      const x = root + fan * t;
      const y = point.up * hang;
      const z = point.out * reach;
      positions.push(x - half, y, z, x + half, y, z);
      uvs.push(0, 0.2 + t * 0.6, 1, 0.2 + t * 0.6);
      normals.push(0, 0.5, 1, 0, 0.5, 1);
      if (step > 0) {
        const a = offset + (step - 1) * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    });
  }
  return { positions, uvs, normals, indices, height: GRASS_COVER.height };
}

function rimPoint(rim, t) {
  const at = t * (rim.length - 1);
  const index = Math.min(rim.length - 2, Math.floor(at));
  const share = at - index;
  const a = rim[index];
  const b = rim[index + 1];
  return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share, z: a.z + (b.z - a.z) * share };
}

function fitShape(shape, height) {
  const positions = shape.positions;
  const count = positions.length / 3;
  if (!count) return null;
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < count; i += 1) {
    const x = positions[i * 3];
    const y = positions[i * 3 + 1];
    const z = positions[i * 3 + 2];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const span = maxY - minY;
  const scale = span > 0.0001 ? height / span : 1;
  const centerX = (minX + maxX) * 0.5;
  const centerZ = (minZ + maxZ) * 0.5;
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (positions[i * 3] - centerX) * scale;
    positions[i * 3 + 1] = (positions[i * 3 + 1] - minY) * scale;
    positions[i * 3 + 2] = (positions[i * 3 + 2] - centerZ) * scale;
  }
  return { positions, normals: shape.normals, uvs: shape.uvs, indices: shape.indices, height };
}

function bladeOffsets({ positions, indices, height }, wideLeaves) {
  const offsets = new Float32Array(positions.length / 3 * 2);
  for (const blade of plantParts(positions, indices)) {
    let x = 0, z = 0, total = 0;
    for (const i of blade) {
      const weight = positions[i * 3 + 1] ** 2;
      x += positions[i * 3] * weight;
      z += positions[i * 3 + 2] * weight;
      total += weight;
    }
    const scale = wideLeaves ? total : Math.hypot(x, z, total * height * 0.18);
    for (const i of blade) {
      offsets[i * 2] = x / (scale || 1);
      offsets[i * 2 + 1] = z / (scale || 1);
    }
  }
  return offsets;
}

function extractShape(template, height) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  for (const mesh of template.getChildMeshes()) {
    if (!mesh.getTotalVertices || mesh.getTotalVertices() === 0) continue;
    const data = VertexData.ExtractFromMesh(mesh, true, true);
    if (!data || !data.positions) continue;
    const world = mesh.computeWorldMatrix(true);
    const normalMatrix = Matrix.Transpose(Matrix.Invert(world));
    const offset = positions.length / 3;
    const count = data.positions.length / 3;
    for (let i = 0; i < count; i += 1) {
      const point = Vector3.TransformCoordinates(
        new Vector3(data.positions[i * 3], data.positions[i * 3 + 1], data.positions[i * 3 + 2]),
        world,
      );
      positions.push(point.x, point.y, point.z);
      if (data.normals) {
        const normal = Vector3.TransformNormal(
          new Vector3(data.normals[i * 3], data.normals[i * 3 + 1], data.normals[i * 3 + 2]),
          normalMatrix,
        );
        if (normal.lengthSquared() > 0) normal.normalize();
        normals.push(normal.x, normal.y, normal.z);
      } else {
        normals.push(0, 1, 0);
      }
      uvs.push(data.uvs ? data.uvs[i * 2] : 0, data.uvs ? data.uvs[i * 2 + 1] : 0);
    }
    if (data.indices) {
      for (const index of data.indices) indices.push(index + offset);
    } else {
      for (let i = 0; i < count; i += 1) indices.push(offset + i);
    }
  }
  return fitShape({ positions, normals, uvs, indices }, height);
}

function templateTexture(template) {
  for (const mesh of template.getChildMeshes()) {
    const material = mesh.material;
    if (!material) continue;
    const texture = material.albedoTexture || material.diffuseTexture || material.baseTexture || null;
    if (texture) return texture;
  }
  return null;
}

function contactsNear(area, size, contacts, spread, found) {
  for (const c of contacts) {
    const reach = c.reach + spread;
    if (c.x + reach < area.minX || c.x - reach > area.minX + size) continue;
    if (c.z + reach < area.minZ || c.z - reach > area.minZ + size) continue;
    found.push(c);
  }
}

export default class FloraSystem {

  constructor(scene) {
    this.s = scene;
    this.deco = null;
    this.density = 'high';
    this.models = null;
    this.assets = new Map();
    this.paintedCells = new Set();
    this.grass = null;
    this.hidden = false;
    this.contacts = [];
    this.nearby = [];
    this.zoneNearby = [];
    this.lastContact = new WeakMap();
    this.contactFrame = 0;
    this.chunks = [];
    this.waiting = [];
    this.stale = new Map();
    this.patches = new Map();
    this.wildPatches = new Map();
    this.lastView = null;
    this.viewProvider = null;
    this.observer = null;
    this.groundTex = null;
    this.floorKeyAt = null;
    this.waterLevelAtCell = null;
    this.inlandWaterAt = null;
    this.shade = [1, 1, 1];
    this.dayness = 1;
    this.canopyShade = 0;
    this.sunDirection = new Vector3(0.35, 1, 0.25).normalize();
  }

  create(deco, density = 'high', viewProvider = null, models = null, look = null) {
    const list = models && models.length ? models : null;
    const given = look && look.shade ? look.shade : null;
    const shade = given && given.length === 3 ? given : [1, 1, 1];
    const reuse = this.assets.size > 0 && density === this.density && list === this.models
      && shade.every((value, index) => value === this.shade[index]);
    if (reuse) this.takeStale();
    else this.dispose();
    if (!look?.ground || this.ground !== look.ground) {
      this.patches.clear();
      this.wildPatches.clear();
    }
    this.ground = look?.ground;
    this.deco = deco;
    this.density = density;
    this.viewProvider = viewProvider;
    this.models = list;
    this.shade = shade;
    this.build();
  }

  takeStale() {
    this.stale = new Map();
    for (const chunk of this.chunks) this.stale.set(chunk.key, chunk);
    this.chunks = [];
    this.waiting = [];
    this.lastView = null;
  }

  dropStale() {
    for (const chunk of this.stale.values()) {
      for (const part of chunk.parts) {
        if (part.mesh && !part.mesh.isDisposed()) part.mesh.dispose(false, false);
        part.mesh = null;
      }
    }
    this.stale.clear();
  }

  build() {
    if (!this.deco) return;
    this.buildGrass();
  }

  setHidden(hidden) {
    this.hidden = hidden === true;
    if (this.grass && !this.grass.isDisposed()) this.grass.setEnabled(!this.hidden);
  }

  dispose() {
    this.s.onBeforeRenderObservable.remove(this.observer);
    this.observer = null;
    this.dropStale();
    this.disposeGrass();
  }

  disposeGrass() {
    this.patches.clear();
    this.wildPatches.clear();
    this.ground = null;
    if (this.grass && !this.grass.isDisposed()) this.grass.dispose(false, false);
    this.grass = null;
    for (const chunk of this.chunks) {
      for (const part of chunk.parts) {
        if (part.mesh && !part.mesh.isDisposed()) part.mesh.dispose(false, false);
        part.mesh = null;
      }
    }
    this.chunks.length = 0;
    this.waiting = [];
    this.lastView = null;
    for (const asset of this.assets.values()) {
      for (const variant of asset.variants) {
        if (variant.material) variant.material.dispose(false, false);
      }
    }
    this.assets.clear();
  }

  setDayness(value) {
    const v = Math.max(0, Math.min(1, Number(value) || 0));
    if (v === this.dayness) return;
    this.dayness = v;
  }

  setCanopyShade(value) {
    this.canopyShade = Math.max(0, Math.min(1, Number(value) || 0));
  }

  setSunDirection(direction) {
    if (!direction) return;
    this.sunDirection.copyFrom(direction);
    if (this.sunDirection.lengthSquared() > 0) this.sunDirection.normalize();
  }

  buildGrass() {
    if (!this.deco || this.density === 'off' || this.chunks.length) return;
    if (!this.assets.size) this.buildAssets();
    if (!this.assets.size) return;
    const cells = this.patchCells();
    this.paintedCells = new Set(cells.map((cell) => `${cell.cx},${cell.cz}`));
    const slots = this.makeClumps(cells);
    if (!slots.length) return;
    this.openGrass();
    this.buildChunks(slots, 'cell');
  }

  openGrass() {
    if (!this.grass || this.grass.isDisposed()) {
      this.grass = new TransformNode('grassPatches', this.s);
      this.grass.setEnabled(!this.hidden);
    }
    if (this.observer) return;
    this.animate();
  }

  buildAssets() {
    this.buildCover();
    if (!this.models) return;
    for (const entry of this.models) {
      const type = GRASS_TYPES[entry.species];
      if (!type || !entry.template) continue;
      const texture = templateTexture(entry.template);
      if (!texture) continue;
      const shape = extractShape(entry.template, type.height);
      if (!shape) continue;
      if (type.grass) shape.offsets = bladeOffsets(shape, type.wideLeaves);
      if (type.wideLeaves) {
        shape.reach = 0;
        for (let i = 0; i < shape.offsets.length; i += 2) {
          shape.reach = Math.max(shape.reach, Math.hypot(shape.offsets[i], shape.offsets[i + 1]));
        }
      }
      const material = createGrassMaterial(this.s, {
        name: `grassMat_${entry.species}`,
        height: shape.height,
        tint: this.scaledTint(type.tint, type.gain || 1),
        texture,
        lightDir: this.sunDirection,
        sway: type.sway,
        saturation: type.saturation,
        variety: type.variety,
        grass: type.grass,
        wideLeaves: type.wideLeaves,
      });
      let asset = this.assets.get(entry.species);
      if (!asset) {
        asset = { variants: [] };
        this.assets.set(entry.species, asset);
      }
      asset.variants.push({ shape, material });
    }
  }

  buildCover() {
    if (!GRASS_COVER.perCell[this.density]) return;
    const material = this.groundGrassMaterial('grassMatCover', GRASS_COVER.tint, true);
    this.assets.set('cover', { variants: [{ shape: coverShape(GRASS_COVER.height), material }] });
    const fringe = this.groundGrassMaterial('grassMatFringe', GRASS_FRINGE.tint);
    const variants = Array.from({ length: GRASS_FRINGE.shapes }, (_, seed) => ({ shape: fringeShape(seed), material: fringe }));
    this.assets.set('fringe', { variants });
  }

  groundGrassMaterial(name, tint, cover = false) {
    return createGrassMaterial(this.s, {
      name,
      height: GRASS_COVER.height,
      tint: this.scaledTint(tint.map((value) => value * GRASS_GROUND.shade)),
      texture: this.groundTexture(),
      lightDir: this.sunDirection,
      groundTile: GRASS_GROUND.tile,
      cover,
      grass: true,
    });
  }

  groundTexture() {
    if (!this.groundTex) this.groundTex = new Texture(grassGroundUrl(), this.s);
    return this.groundTex;
  }

  floorAt(cx, cz) {
    if (this.floorKeyAt) return this.floorKeyAt(cx, cz);
    warnMissingWiring('tráva: druh půdy');
    return null;
  }

  underWater(cx, cz, y) {
    if (!this.waterLevelAtCell) {
      warnMissingWiring('tráva: hladina vody');
      return false;
    }
    const level = this.waterLevelAtCell(cx, cz);
    return Number.isFinite(level) && level >= y;
  }

  scaledTint(base, gain = 1) {
    const tint = base || [1, 1, 1];
    const shade = this.shade || [1, 1, 1];
    const scale = GRASS_GROUND.gain * gain;
    return [tint[0] * shade[0] * scale, tint[1] * shade[1] * scale, tint[2] * shade[2] * scale];
  }

  patchCells() {
    const layout = this.deco.layout;
    if (!layout) return [];
    const cells = [];
    for (const entry of layout.grass || []) {
      if (!entry || !Number.isFinite(entry.cx) || !Number.isFinite(entry.cz)) continue;
      cells.push({ cx: entry.cx, cz: entry.cz, mix: entry.mix || 'auto', layer: entry.layer || 'both' });
    }
    return cells;
  }

  pickWeighted(weights, cx, cz) {
    const keys = Object.keys(weights);
    let total = 0;
    for (const key of keys) total += weights[key];
    if (!total) return keys[0] || null;
    const value = patchValue(cx, cz) * total;
    let sum = 0;
    for (const key of keys) {
      sum += weights[key];
      if (value <= sum) return key;
    }
    return keys[keys.length - 1];
  }

  resolveSpecies(name) {
    if (this.assets.has(name)) return name;
    for (const key of GRASS_ORDER) {
      if (this.assets.has(key)) return key;
    }
    return null;
  }

  speciesAt(cell) {
    const mix = GRASS_MIXES[cell.mix] ? cell.mix : 'auto';
    const weights = GRASS_MIXES[mix].weights;
    if (weights) return this.resolveSpecies(this.pickWeighted(weights, cell.cx, cell.cz));
    if (neighbourSurface(this.deco, cell.cx, cell.cz)) return this.resolveSpecies(grassFloor(cell.floor).edge || 'coastal');
    if (neighbourCover(this.deco, cell.cx, cell.cz)) return this.resolveSpecies('fern');
    const floorMix = GRASS_MIXES[grassFloor(cell.floor).mix];
    return this.resolveSpecies(this.pickWeighted(floorMix.weights, cell.cx, cell.cz));
  }

  patchSignature(cell) {
    let signature = `${cell.mix}|${cell.layer}|${cell.floor}|`;
    const reach = Math.max(1, Math.ceil(GRASS_EDGE.spillDepth / CELL_SIZE));
    for (let x = cell.cx - reach; x <= cell.cx + reach; x++) {
      for (let z = cell.cz - reach; z <= cell.cz + reach; z++) {
        const flags = Number(this.painted(x, z)) + 2 * Number(this.deco.isTreeCell(x, z))
          + 4 * Number(this.deco.isBlocked(x, z)) + 8 * Number(Boolean(this.deco.surfaceKeyAt(x, z)));
        signature += flags.toString(16);
      }
    }
    return signature;
  }

  makeClumps(cells) {
    const slots = [];
    const patches = new Map();
    const cover = this.assets.get('cover');
    for (const cell of cells) {
      if (slots.length >= SLOT_CAP) break;
      if (!isFree(this.deco, cell.cx, cell.cz)) continue;
      cell.floor = this.floorAt(cell.cx, cell.cz);
      const key = `${cell.cx},${cell.cz}`;
      const signature = this.patchSignature(cell);
      const old = this.patches.get(key);
      if (old?.signature === signature && slots.length + old.slots.length < SLOT_CAP) {
        slots.push(...old.slots);
        patches.set(key, old);
        continue;
      }
      const start = slots.length;
      if (cover && cell.layer !== 'plants' && grassFloor(cell.floor).cover !== false) this.addCoverSlots(slots, cell);
      if (cell.layer !== 'cover') this.addPlants(slots, cell);
      if (slots.length < SLOT_CAP) patches.set(key, { signature, slots: slots.slice(start) });
    }
    this.patches = patches;
    return slots;
  }

  addPlants(slots, cell) {
    this.addAccent(slots, cell);
    const species = this.speciesAt(cell);
    if (!species) return;
    const type = GRASS_TYPES[species];
    const count = type.perCell[this.density] || type.perCell.high || 1;
    const variants = this.assets.get(species).variants.length;
    const side = Math.max(1, Math.ceil(Math.sqrt(count)));
    const step = CELL_SIZE / side;
    for (let index = 0; index < count; index += 1) {
      if (slots.length >= SLOT_CAP) break;
      const slot = this.makeSlot(cell, index, side, step, species, variants);
      if (slot) slots.push(slot);
    }
    this.addSpill(slots, cell, Math.round(count * GRASS_EDGE.spill), (x, z, index) => this.slotAt(
      x,
      z,
      species,
      Math.min(variants - 1, Math.floor(cellNoise(cell.cx, cell.cz * 13 + index, 97) * variants)),
      0.45 + cellNoise(cell.cx + index, cell.cz, 101) * 0.3,
      cellNoise(cell.cx, cell.cz + index, 103) * Math.PI * 2,
      cellNoise(cell.cx + index, cell.cz + index, 107),
    ));
  }

  painted(cx, cz) {
    return this.paintedCells.has(`${cx},${cz}`);
  }

  openSides(cell) {
    if (!cell.open) {
      const open = (dx, dz) => !this.painted(cell.cx + dx, cell.cz + dz);
      cell.open = {
        left: open(-1, 0), right: open(1, 0), near: open(0, -1), far: open(0, 1),
        leftNear: open(-1, -1), rightNear: open(1, -1), leftFar: open(-1, 1), rightFar: open(1, 1),
      };
      cell.open.any = Object.values(cell.open).some(Boolean);
    }
    return cell.open;
  }

  edgeShare(x, z, cell) {
    const open = this.openSides(cell);
    if (!open.any) return 1;
    const half = CELL_SIZE * 0.5;
    const left = x - (cell.cx * CELL_SIZE - half);
    const right = cell.cx * CELL_SIZE + half - x;
    const near = z - (cell.cz * CELL_SIZE - half);
    const far = cell.cz * CELL_SIZE + half - z;
    let gap = Infinity;
    if (open.left) gap = Math.min(gap, left);
    if (open.right) gap = Math.min(gap, right);
    if (open.near) gap = Math.min(gap, near);
    if (open.far) gap = Math.min(gap, far);
    if (open.leftNear) gap = Math.min(gap, Math.hypot(left, near));
    if (open.rightNear) gap = Math.min(gap, Math.hypot(right, near));
    if (open.leftFar) gap = Math.min(gap, Math.hypot(left, far));
    if (open.rightFar) gap = Math.min(gap, Math.hypot(right, far));
    const band = GRASS_EDGE.band * (0.35 + 1.1 * valueNoise(x / GRASS_EDGE.bandNoise, z / GRASS_EDGE.bandNoise));
    return smoothstep(0, band, gap);
  }

  edgeSlot(x, z, cell, salt, make) {
    const share = this.edgeShare(x, z, cell);
    if (cellNoise(Math.round(x * 50), Math.round(z * 50), salt) > share) return null;
    return make(0.55 + 0.45 * share);
  }

  addSpill(slots, cell, count, make) {
    const open = this.openSides(cell);
    const sides = [[-1, 0, open.left], [1, 0, open.right], [0, -1, open.near], [0, 1, open.far]].filter((side) => side[2]);
    if (!sides.length || count <= 0) return;
    for (let index = 0; index < count; index += 1) {
      if (slots.length >= SLOT_CAP) return;
      const [dx, dz] = sides[Math.floor(cellNoise(cell.cx * 7 + index, cell.cz, 109) * sides.length)];
      const along = (cellNoise(cell.cx, cell.cz * 11 + index, 113) - 0.5) * CELL_SIZE;
      const depth = Math.pow(cellNoise(cell.cx + index * 3, cell.cz, 127), 2) * GRASS_EDGE.spillDepth;
      const edge = CELL_SIZE * 0.5 + depth;
      const x = cell.cx * CELL_SIZE + (dx ? dx * edge : along);
      const z = cell.cz * CELL_SIZE + (dz ? dz * edge : along);
      if (valueNoise(x / GRASS_EDGE.bandNoise + 5.3, z / GRASS_EDGE.bandNoise - 2.1) < 0.45) continue;
      const slot = make(x, z, index);
      if (slot) slots.push(slot);
    }
  }

  addAccent(slots, cell) {
    const accents = grassFloor(cell.floor).accents;
    if (!accents || cellNoise(cell.cx, cell.cz, 211) > accents.chance) return;
    const species = this.pickWeighted(accents.weights, cell.cx + 57, cell.cz - 31);
    if (!this.assets.has(species)) return;
    const reach = CELL_SIZE * ACCENT_SPREAD;
    const slot = this.slotAt(
      cell.cx * CELL_SIZE + (cellNoise(cell.cx, cell.cz, 223) - 0.5) * reach,
      cell.cz * CELL_SIZE + (cellNoise(cell.cx, cell.cz, 227) - 0.5) * reach,
      species,
      0,
      0.8 + cellNoise(cell.cx, cell.cz, 229) * 0.4,
      cellNoise(cell.cx, cell.cz, 233) * Math.PI * 2,
      cellNoise(cell.cx, cell.cz, 239) * 0.3,
    );
    if (slot) slots.push(slot);
  }

  addCoverSlots(slots, cell) {
    const count = GRASS_COVER.perCell[this.density] || 0;
    const side = Math.max(1, Math.ceil(Math.sqrt(count)));
    const step = CELL_SIZE / side;
    for (let index = 0; index < count; index += 1) {
      if (slots.length >= SLOT_CAP) return;
      const column = index % side;
      const row = Math.floor(index / side);
      const jitterX = (cellNoise(cell.cx * 131 + index, cell.cz, 11) - 0.5) * step * 0.95;
      const jitterZ = (cellNoise(cell.cx, cell.cz * 137 + index, 13) - 0.5) * step * 0.95;
      const x = cell.cx * CELL_SIZE - CELL_SIZE * 0.5 + (column + 0.5) * step + jitterX;
      const z = cell.cz * CELL_SIZE - CELL_SIZE * 0.5 + (row + 0.5) * step + jitterZ;
      const slot = this.edgeSlot(x, z, cell, 137, (shrink) => this.slotAt(
        x,
        z,
        'cover',
        0,
        (0.8 + cellNoise(cell.cx + index, cell.cz * 7 + index, 79) * 0.5) * shrink,
        cellNoise(cell.cx * 3 + index, cell.cz, 83) * Math.PI * 2,
        cellNoise(cell.cx, cell.cz + index * 5, 89),
      ));
      if (slot) slots.push(slot);
    }
    this.addSpill(slots, cell, Math.round(count * GRASS_EDGE.spill), (x, z, index) => this.slotAt(
      x,
      z,
      'cover',
      0,
      0.5 + cellNoise(cell.cx + index, cell.cz * 7, 139) * 0.3,
      cellNoise(cell.cx * 3 + index, cell.cz, 149) * Math.PI * 2,
      cellNoise(cell.cx, cell.cz + index * 5, 151),
    ));
  }

  makeSlot(cell, index, side, step, species, variants) {
    const column = index % side;
    const row = Math.floor(index / side);
    const jitterX = (cellNoise(cell.cx * 31 + index, cell.cz, 3) - 0.5) * step * 0.9;
    const jitterZ = (cellNoise(cell.cx, cell.cz * 37 + index, 7) - 0.5) * step * 0.9;
    const x = cell.cx * CELL_SIZE - CELL_SIZE * 0.5 + (column + 0.5) * step + jitterX;
    const z = cell.cz * CELL_SIZE - CELL_SIZE * 0.5 + (row + 0.5) * step + jitterZ;
    const variant = Math.min(variants - 1, Math.floor(cellNoise(cell.cx, cell.cz * 13 + index, 61) * variants));
    return this.slotAt(
      x,
      z,
      species,
      variant,
      GRASS_CLUMP_SIZE.min + (GRASS_CLUMP_SIZE.max - GRASS_CLUMP_SIZE.min) * Math.pow(cellNoise(cell.cx + index, cell.cz, 67), GRASS_CLUMP_SIZE.skew),
      cellNoise(cell.cx, cell.cz + index, 71) * Math.PI * 2,
      cellNoise(cell.cx + index, cell.cz + index, 73),
    );
  }

  slotAt(x, z, species, variant, size, yaw, lean) {
    const gx = worldToCell(x);
    const gz = worldToCell(z);
    if (!isFree(this.deco, gx, gz)) return null;
    if (this.deco.isTreeCell(gx, gz)) {
      const dx = x - gx * CELL_SIZE;
      const dz = z - gz * CELL_SIZE;
      if (dx * dx + dz * dz < TREE_CLEARANCE * TREE_CLEARANCE) return null;
    }
    const ground = this.groundUnder(x, z, gx, gz);
    return { x, z, y: ground + GRASS_LIFT, species, variant, size, yaw, lean };
  }

  groundUnder(x, z, cx, cz) {
    if (this.deco.groundHeightAt) return this.deco.groundHeightAt(x, z);
    warnMissingWiring('tráva: výška země');
    return this.deco.topAt(cx, cz);
  }

  buildChunks(slots, prefix) {
    this.lastView = null;
    const chunks = new Map();
    for (const slot of slots) {
      const gx = Math.floor(slot.x / CHUNK_WORLD);
      const gz = Math.floor(slot.z / CHUNK_WORLD);
      const chunkKey = `${prefix}_${gx},${gz}`;
      let chunk = chunks.get(chunkKey);
      if (!chunk) {
        chunk = {
          key: chunkKey,
          minX: gx * CHUNK_WORLD,
          minZ: gz * CHUNK_WORLD,
          parts: [],
          reach: 0,
          partMap: new Map(),
          enabled: false,
        };
        chunks.set(chunkKey, chunk);
      }
      const partKey = `${slot.species}_${slot.variant}`;
      let part = chunk.partMap.get(partKey);
      if (!part) {
        const variants = this.assets.get(slot.species)?.variants;
        const reach = (variants?.[slot.variant] || variants?.[0])?.shape.reach || 0;
        part = { species: slot.species, variant: slot.variant, slots: [], mesh: null, reach };
        chunk.partMap.set(partKey, part);
        chunk.parts.push(part);
      }
      part.slots.push(slot);
      if (part.reach) chunk.reach = Math.max(chunk.reach, part.reach * (slot.size || 1));
    }
    for (const chunk of chunks.values()) {
      chunk.partMap = null;
      const old = this.stale.get(chunk.key);
      if (old) {
        this.stale.delete(chunk.key);
        chunk.enabled = old.enabled;
        chunk.bent = old.bent;
      }
      for (const part of chunk.parts) {
        this.splitZones(chunk, part);
        if (!this.reusePart(old, part) && chunk.enabled) this.createPartMesh(chunk, part);
      }
      if (old) {
        for (const part of old.parts) {
          if (part.mesh && !part.mesh.isDisposed()) part.mesh.dispose(false, false);
        }
      }
      this.chunks.push(chunk);
    }
  }

  splitZones(chunk, part) {
    const zones = new Map();
    for (const slot of part.slots) {
      const zx = Math.floor((slot.x - chunk.minX) / ZONE_WORLD);
      const zz = Math.floor((slot.z - chunk.minZ) / ZONE_WORLD);
      const key = zx * ZONES_ACROSS + zz;
      let zone = zones.get(key);
      if (!zone) {
        zone = { minX: chunk.minX + zx * ZONE_WORLD, minZ: chunk.minZ + zz * ZONE_WORLD, slots: [] };
        zones.set(key, zone);
      }
      zone.slots.push(slot);
    }
    let start = 0;
    part.slots = [];
    part.zones = [];
    for (const { minX, minZ, slots } of zones.values()) {
      for (const slot of slots) part.slots.push(slot);
      part.zones.push({ minX, minZ, start, end: part.slots.length, bent: false });
      start = part.slots.length;
    }
  }

  reusePart(old, part) {
    if (!old) return false;
    const index = old.parts.findIndex((item) => item.species === part.species && item.variant === part.variant);
    if (index < 0) return false;
    const previous = old.parts[index];
    if (!previous.mesh || previous.mesh.isDisposed() || !previous.matrices) return false;
    const matrices = sameValues(part.slots, previous.slots) ? previous.matrices : this.partMatrices(part);
    if (!sameValues(matrices, previous.matrices)) {
      part.fresh = matrices;
      return false;
    }
    old.parts.splice(index, 1);
    part.mesh = previous.mesh;
    part.matrices = previous.matrices;
    part.bends = previous.bends;
    part.velocity = previous.velocity;
    part.zones = previous.zones;
    return true;
  }

  createPartMesh(chunk, part) {
    const asset = this.assets.get(part.species);
    if (!asset) return;
    const variant = asset.variants[part.variant] || asset.variants[0];
    const mesh = new Mesh(`wildGrass_${chunk.key}_${part.species}_${part.variant}`, this.s);
    const data = new VertexData();
    data.positions = variant.shape.positions;
    data.uvs = variant.shape.uvs;
    data.uvs2 = variant.shape.offsets || new Float32Array(variant.shape.uvs.length);
    data.normals = variant.shape.normals;
    data.indices = variant.shape.indices;
    data.applyToMesh(mesh);
    mesh.material = variant.material;
    mesh.metadata = { noReflection: true };
    mesh.isPickable = false;
    mesh.receiveShadows = false;
    mesh.setEnabled(chunk.enabled);
    mesh.parent = this.grass;
    part.mesh = mesh;
    this.writePart(part);
  }

  partMatrices(part) {
    const total = part.slots.length;
    const matrices = new Float32Array(total * 16);
    const samples = new Map();
    const sample = (x, z) => {
      const key = `${x},${z}`;
      if (!samples.has(key)) {
        const shade = grassFloor(this.floorAt(x, z)).shade || 0;
        const cover = this.deco.isTreeCell(x, z) ? 0.22 : this.deco.isBlocked(x, z) ? 0.12 : 0;
        const patch = valueNoise(x / 3.2, z / 3.2) * 0.7 + valueNoise(x * 0.8, z * 0.8) * 0.3;
        const water = this.waterLevelAtCell?.(x, z);
        const coast = Number.isFinite(water) ? 1 - smoothstep(0, 2, this.groundUnder(x * CELL_SIZE, z * CELL_SIZE, x, z) - water) : 0;
        const climate = this.inlandWaterAt?.(x, z) ? -0.55 : coast * 0.2;
        samples.set(key, { shade: Math.max(shade, cover), dry: patch + climate });
      }
      return samples.get(key);
    };
    for (let i = 0; i < total; i += 1) {
      const slot = part.slots[i];
      this.clumpMatrix(slot).copyToArray(matrices, i * 16);
      const x = slot.x / CELL_SIZE;
      const z = slot.z / CELL_SIZE;
      const cx = Math.floor(x);
      const cz = Math.floor(z);
      const a = sample(cx, cz);
      const b = sample(cx + 1, cz);
      const c = sample(cx, cz + 1);
      const d = sample(cx + 1, cz + 1);
      const u = smoothstep(0, 1, x - cx);
      const v = smoothstep(0, 1, z - cz);
      const shade = (a.shade * (1 - u) + b.shade * u) * (1 - v) + (c.shade * (1 - u) + d.shade * u) * v;
      const dry = (a.dry * (1 - u) + b.dry * u) * (1 - v) + (c.dry * (1 - u) + d.dry * u) * v;
      matrices[i * 16 + 3] = shade;
      matrices[i * 16 + 7] = smoothstep(0.18, 0.83, dry - shade);
    }
    return matrices;
  }

  writePart(part) {
    if (!part.mesh) return;
    part.matrices = part.fresh || this.partMatrices(part);
    part.fresh = null;
    part.mesh.thinInstanceSetBuffer('matrix', part.matrices, 16, false);
    const stride = part.reach ? 4 : 3;
    part.bends = new Float32Array(part.slots.length * stride);
    part.velocity = null;
    for (const zone of part.zones) zone.bent = false;
    part.mesh.thinInstanceSetBuffer('grassBend', part.bends, stride, false);
    part.mesh.setBoundingInfo(this.partBounds(part.matrices));
    dropPointCopy(part.mesh);
  }

  partBounds(matrices) {
    const min = new Vector3(Infinity, Infinity, Infinity);
    const max = new Vector3(-Infinity, -Infinity, -Infinity);
    for (let i = 0; i < matrices.length; i += 16) {
      min.minimizeInPlaceFromFloats(matrices[i + 12], matrices[i + 13], matrices[i + 14]);
      max.maximizeInPlaceFromFloats(matrices[i + 12], matrices[i + 13], matrices[i + 14]);
    }
    if (!Number.isFinite(min.x)) return new BoundingInfo(Vector3.Zero(), Vector3.Zero());
    min.x -= BOUNDS_SIDE;
    min.y -= BOUNDS_SIDE;
    min.z -= BOUNDS_SIDE;
    max.x += BOUNDS_SIDE;
    max.y += BOUNDS_UP;
    max.z += BOUNDS_SIDE;
    return new BoundingInfo(min, max);
  }

  touchPlants(node, radius, walkStep, sprintStep) {
    const { x, y, z } = node.position;
    let contact = this.lastContact.get(node);
    if (!contact) {
      contact = {};
      this.lastContact.set(node, contact);
    }
    const dx = x - contact.x;
    const dz = z - contact.z;
    const distance = dx * dx + dz * dz;
    const moving = contact.frame === this.contactFrame - 1 && distance > 0.000001 && distance < 2.25 && Math.abs(y - contact.y) < 0.45;
    contact.dx = moving ? dx : 0;
    contact.dz = moving ? dz : 0;
    contact.dy = moving ? y - contact.y : 0;
    contact.inverse = moving ? 1 / distance : 0;
    const step = moving ? Math.sqrt(distance) : 0;
    contact.rush = sprintStep > walkStep ? smoothstep(walkStep, sprintStep, step) : 0;
    const drag = (0.25 + contact.rush * 0.35) / Math.max(0.001, step, walkStep);
    contact.dragX = contact.dx * drag;
    contact.dragZ = contact.dz * drag;
    contact.radius = radius * (1 + 0.18 * contact.rush);
    contact.reach = contact.radius + step;
    contact.x = x;
    contact.z = z;
    contact.y = y;
    contact.frame = this.contactFrame;
    this.contacts.push(contact);
  }

  updateBends(dt) {
    const press = 1 - Math.exp(-26 * dt);
    const springs = new Map();
    const { nearby, zoneNearby } = this;
    for (const chunk of this.chunks) {
      nearby.length = 0;
      if (chunk.enabled) contactsNear(chunk, CHUNK_WORLD, this.contacts, chunk.reach, nearby);
      if (!nearby.length && !chunk.bent) continue;
      chunk.bent = false;
      for (const part of chunk.parts) {
        if (!part.bends || part.species === 'fringe') continue;
        const frequency = GRASS_TYPES[part.species]?.spring ?? (part.species === 'cover' ? 14 : 9);
        if (!springs.has(frequency)) springs.set(frequency, plantSpring(dt, frequency));
        for (const zone of part.zones) {
          zoneNearby.length = 0;
          contactsNear(zone, ZONE_WORLD, nearby, chunk.reach, zoneNearby);
          if (!zoneNearby.length && !zone.bent) continue;
          this.bendZone(part, zone, zoneNearby, press, springs.get(frequency));
          if (zone.bent) chunk.bent = true;
        }
      }
    }
    this.contacts.length = 0;
    this.contactFrame++;
  }

  bendZone(part, zone, nearby, press, spring) {
    const data = part.bends;
    const stride = part.reach ? 4 : 3;
    let changed = false;
    zone.bent = false;
    for (let i = zone.start; i < zone.end; i++) {
      const slot = part.slots[i];
      let strength = 0;
      let radius = 0;
      const spread = part.reach * (slot.size || 1);
      let x = 0;
      let z = 0;
      for (const c of nearby) {
        const rx = c.x - slot.x;
        const rz = c.z - slot.z;
        const t = closestStep(c, slot.x, slot.z);
        const dx = t * c.dx - rx;
        const dz = t * c.dz - rz;
        const d2 = dx * dx + dz * dz;
        const range2 = (c.radius + spread) ** 2;
        if (d2 >= range2) continue;
        const height = Math.abs(c.y - t * c.dy - slot.y);
        const amount = (1 - smoothstep(spread ? 0.45 : 0.02, 1, d2 / range2)) * (1 - smoothstep(0.22, 0.5, height));
        if (amount <= strength) continue;
        strength = amount;
        radius = c.radius * amount;
        const scale = spread ? amount : amount / Math.sqrt(d2 + 0.012);
        x = dx * scale;
        z = dz * scale;
      }
      const j = i * stride;
      const old = data[j + 2];
      if (strength < 0.002) strength = 0;
      if (!old && !strength && !part.velocity?.[i]) continue;
      if (!strength && Math.abs(old) < 0.002 && Math.abs(part.velocity?.[i] || 0) < 0.02) {
        if (part.velocity) part.velocity[i] = 0;
        data.fill(0, j, j + stride);
      } else if (strength < old - 0.002 || !strength) {
        part.velocity ??= new Float32Array(part.slots.length);
        const speed = part.velocity[i];
        const free = old * spring.position + speed * spring.drift;
        const next = strength ? Math.max(free, strength) : free;
        part.velocity[i] = strength && next === strength ? 0 : old * spring.pull + speed * spring.velocity;
        const ratio = old ? next / old : 0;
        data[j] *= ratio;
        data[j + 1] *= ratio;
        data[j + 2] = next;
        if (spread) data[j + 3] *= ratio;
        zone.bent = true;
      } else {
        zone.bent = true;
        if (part.velocity) part.velocity[i] = 0;
        if (Math.abs(old - strength) < 0.002 && Math.abs(data[j] - x) < 0.002 && Math.abs(data[j + 1] - z) < 0.002
          && (!spread || Math.abs(data[j + 3] - radius) < 0.002)) continue;
        const rate = old < 0 ? 1 : press;
        data[j] += (x - data[j]) * rate;
        data[j + 1] += (z - data[j + 1]) * rate;
        data[j + 2] += (strength - old) * rate;
        if (spread) data[j + 3] += (radius - data[j + 3]) * rate;
      }
      changed = true;
    }
    if (changed) part.mesh.thinInstancePartialBufferUpdate('grassBend', zone.end - zone.start, zone.start);
  }

  updateView(view) {
    if (!view || !this.chunks.length || this.hidden) return;
    this.growWaiting();
    const last = this.lastView;
    if (last && Math.abs(last.x - view.x) + Math.abs(last.z - view.z) + Math.abs(last.radius - view.radius) < 0.5) return;
    this.lastView = view;
    const inner = view.radius + VIEW_MARGIN;
    const outer = inner + VIEW_HYSTERESIS;
    for (const chunk of this.chunks) {
      const dx = Math.max(chunk.minX - view.x, 0, view.x - (chunk.minX + CHUNK_WORLD));
      const dz = Math.max(chunk.minZ - view.z, 0, view.z - (chunk.minZ + CHUNK_WORLD));
      const distanceSquared = dx * dx + dz * dz;
      if (chunk.enabled) {
        if (distanceSquared <= outer * outer) continue;
        chunk.enabled = false;
        for (const part of chunk.parts) if (part.mesh) part.mesh.setEnabled(false);
        continue;
      }
      if (distanceSquared > inner * inner) continue;
      chunk.enabled = true;
      const inSight = distanceSquared <= view.radius * view.radius;
      for (const part of chunk.parts) {
        if (part.mesh) part.mesh.setEnabled(true);
        else if (inSight) this.createPartMesh(chunk, part);
        else this.waiting.push({ chunk, part });
      }
    }
  }

  growWaiting() {
    const until = performance.now() + GROW_MS;
    while (this.waiting.length && performance.now() < until) {
      const { chunk, part } = this.waiting.shift();
      if (chunk.enabled && !part.mesh) this.createPartMesh(chunk, part);
    }
  }

  reseatHeights(cells = null) {
    if (!this.deco || !this.chunks.length) return;
    for (const chunk of this.chunks) {
      for (const part of chunk.parts) {
        let moved = false;
        for (const slot of part.slots) {
          const cx = worldToCell(slot.x);
          const cz = worldToCell(slot.z);
          if (cells && !cells.has(`${cx},${cz}`)) continue;
          slot.y = this.groundUnder(slot.x, slot.z, cx, cz) + GRASS_LIFT;
          moved = true;
        }
        if (moved) {
          part.fresh = null;
          this.writePart(part);
        }
      }
    }
  }

  clumpMatrix(slot) {
    const size = slot.size || 1;
    const yaw = slot.yaw || 0;
    const lean = (slot.lean || 0) * 0.22;
    const tilt = Quaternion.RotationAxis(new Vector3(Math.cos(yaw), 0, Math.sin(yaw)), lean);
    const turn = Quaternion.RotationAxis(Vector3.Up(), yaw);
    return Matrix.Compose(
      new Vector3(size, size, size),
      tilt.multiply(turn),
      new Vector3(slot.x, slot.y ?? GRASS_LIFT, slot.z),
    );
  }

  addGrassSpots(spots) {
    if (!this.deco || !this.assets.size || !this.grass || !spots || !spots.length) return;
    const slots = [];
    for (const spot of spots) {
      const species = this.resolveSpecies(spot.species);
      if (!species) continue;
      const variants = this.assets.get(species).variants.length;
      slots.push({
        x: spot.x,
        z: spot.z,
        y: spot.y + GRASS_LIFT,
        species,
        variant: Math.min(variants - 1, Math.floor(cellNoise(spot.x, spot.z, 31) * variants)),
        size: spot.size,
        yaw: spot.yaw ?? cellNoise(spot.x, spot.z, 51) * Math.PI * 2,
        lean: spot.lean ?? 0,
      });
    }
    if (slots.length) this.buildChunks(slots, 'spots');
  }

  addWildGrass(cells) {
    if (!this.deco || !this.assets.has('cover') || !cells) return;
    const slots = [];
    const patches = new Map();
    for (const [cx, cz] of cells) {
      if (this.painted(cx, cz) || !this.wildFloor(cx * CELL_SIZE, cz * CELL_SIZE) || !isFree(this.deco, cx, cz)) continue;
      if (this.underWater(cx, cz, this.groundUnder(cx * CELL_SIZE, cz * CELL_SIZE, cx, cz))) continue;
      const key = `${cx},${cz}`;
      const tree = this.deco.isTreeCell(cx, cz);
      const old = this.wildPatches.get(key);
      if (old?.tree === tree) {
        slots.push(...old.slots);
        patches.set(key, old);
        continue;
      }
      const start = slots.length;
      const border = this.nearForeignFloor(cx, cz);
      this.addWildCover(slots, cx, cz, border);
      this.addWildTufts(slots, cx, cz, border);
      this.addWildFlower(slots, cx, cz, border);
      patches.set(key, { tree, slots: slots.slice(start) });
    }
    this.wildPatches = patches;
    if (!slots.length) return;
    this.openGrass();
    this.buildChunks(slots, 'wild');
  }

  wildFloor(x, z) {
    return GRASS_WILD.floors.includes(this.floorAt(worldToCell(x), worldToCell(z)));
  }

  nearForeignFloor(cx, cz) {
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) if (!this.wildFloor((cx + dx) * CELL_SIZE, (cz + dz) * CELL_SIZE)) return true;
    }
    return false;
  }

  awayFromBorder(x, z) {
    const reach = GRASS_WILD.border * (0.6 + valueNoise(x / 1.3, z / 1.3) * 0.8);
    return this.wildFloor(x - reach, z) && this.wildFloor(x + reach, z) && this.wildFloor(x, z - reach) && this.wildFloor(x, z + reach);
  }

  wildLush(x, z, border) {
    if (border && !this.awayFromBorder(x, z)) return 0;
    const broad = valueNoise(x / GRASS_WILD.island + 31.7, z / GRASS_WILD.island - 12.3);
    const small = valueNoise(x / GRASS_WILD.ragged - 7.9, z / GRASS_WILD.ragged + 4.1);
    return smoothstep(GRASS_WILD.from, GRASS_WILD.full, broad * 0.78 + small * 0.22);
  }

  wildPoint(cx, cz, index, salt) {
    return {
      x: (cx + cellNoise(cx * 131 + index, cz, salt) - 0.5) * CELL_SIZE,
      z: (cz + cellNoise(cx, cz * 137 + index, salt + 1) - 0.5) * CELL_SIZE,
    };
  }

  addWildCover(slots, cx, cz, border) {
    const count = GRASS_WILD.perCell[this.density] || 0;
    for (let index = 0; index < count; index += 1) {
      const { x, z } = this.wildPoint(cx, cz, index, 301);
      const lush = this.wildLush(x, z, border);
      if (cellNoise(cx + index * 3, cz, 303) >= lush) continue;
      const size = GRASS_WILD.coverSize * (0.5 + 0.5 * lush) * (0.8 + cellNoise(cx + index, cz * 7, 305) * 0.45);
      const slot = this.slotAt(x, z, 'cover', 0, size, cellNoise(cx * 3 + index, cz, 307) * Math.PI * 2, cellNoise(cx, cz + index * 5, 309));
      if (slot) slots.push(slot);
    }
  }

  addWildTufts(slots, cx, cz, border) {
    const { chance, most, weights } = GRASS_WILD.tufts;
    for (let index = 0; index < most; index += 1) {
      const { x, z } = this.wildPoint(cx, cz, index, 311);
      if (cellNoise(cx + index * 3, cz, 313) >= this.wildLush(x, z, border) * chance) continue;
      const species = this.pickWeighted(weights, cx + 23, cz - 17);
      if (!this.assets.has(species)) continue;
      const variants = this.assets.get(species).variants.length;
      const variant = Math.floor(cellNoise(cx, cz * 13 + index, 315) * variants) % variants;
      const slot = this.slotAt(x, z, species, variant, 0.65 + cellNoise(cx + index, cz, 317) * 0.65, cellNoise(cx, cz + index, 319) * Math.PI * 2, cellNoise(cx + index, cz + index, 321));
      if (slot) slots.push(slot);
    }
  }

  addWildFlower(slots, cx, cz, border) {
    const { patch, from, chance, weights } = GRASS_WILD.flowers;
    if (valueNoise(cx / patch + 63.1, cz / patch + 18.4) < from || cellNoise(cx, cz, 323) > chance) return;
    const species = this.pickWeighted(weights, cx + 57, cz - 31);
    if (!this.assets.has(species)) return;
    const { x, z } = this.wildPoint(cx, cz, 0, 325);
    if (border && !this.awayFromBorder(x, z)) return;
    const slot = this.slotAt(x, z, species, 0, 0.7 + cellNoise(cx, cz, 327) * 0.4, cellNoise(cx, cz, 329) * Math.PI * 2, cellNoise(cx, cz, 331) * 0.3);
    if (slot) slots.push(slot);
  }

  addFringe(slots, anchor) {
    if (!anchor.rim || !this.assets.has('fringe')) return;
    if (!GRASS_FRINGE.floors.includes(this.floorAt(anchor.cx, anchor.cz)) || !isFree(this.deco, anchor.cx, anchor.cz)) return;
    if (this.underWater(anchor.cx, anchor.cz, anchor.y)) return;
    const count = GRASS_FRINGE.perMeter[this.density] || 0;
    for (let index = 0; index < count; index += 1) {
      const point = rimPoint(anchor.rim, (index + cellNoise(anchor.x, anchor.z, index + 71)) / count);
      if (!Number.isFinite(point.y)) continue;
      const lush = valueNoise(point.x / GRASS_FRINGE.patchNoise, point.z / GRASS_FRINGE.patchNoise);
      if (cellNoise(anchor.x, anchor.z, index + 81) > GRASS_FRINGE.sparse + (1 - GRASS_FRINGE.sparse) * smoothstep(0.15, 0.5, lush)) continue;
      slots.push({
        x: point.x - anchor.dirX * GRASS_FRINGE.inset,
        z: point.z - anchor.dirZ * GRASS_FRINGE.inset,
        y: point.y + GRASS_LIFT,
        species: 'fringe',
        variant: Math.floor(cellNoise(anchor.x, anchor.z, index + 91) * GRASS_FRINGE.shapes) % GRASS_FRINGE.shapes,
        size: 0.6 + lush * 0.5 + cellNoise(anchor.x, anchor.z, index + 101) * 0.3,
        yaw: Math.atan2(anchor.dirX, anchor.dirZ) + (cellNoise(anchor.x, anchor.z, index + 111) - 0.5) * 0.7,
        lean: 0,
      });
    }
  }

  addShelfGrass(anchors) {
    if (!this.deco || !this.assets.size || !this.grass || !anchors || !anchors.length) return;
    const slots = [];
    for (const anchor of anchors) {
      if (!anchor || (anchor.depth || 0) < 0.12) continue;
      this.addFringe(slots, anchor);
      if (cellNoise(anchor.x, anchor.z, 3.7) > 0.45) continue;
      const species = this.resolveSpecies(grassFloor(this.floorAt(worldToCell(anchor.x), worldToCell(anchor.z))).edge || 'cushion');
      if (!species) continue;
      const variants = this.assets.get(species).variants.length;
      const count = 2 + Math.floor(cellNoise(anchor.x, anchor.z, 5.1) * 3);
      for (let index = 0; index < count; index += 1) {
        const spread = (cellNoise(anchor.x, anchor.z, index + 11) - 0.5) * 0.9;
        const inset = cellNoise(anchor.x, anchor.z, index + 21) * anchor.depth * 0.8;
        const x = anchor.x - anchor.dirX * inset - anchor.dirZ * spread;
        const z = anchor.z - anchor.dirZ * inset + anchor.dirX * spread;
        slots.push({
          x,
          z,
          y: anchor.y + GRASS_LIFT,
          species,
          variant: Math.min(variants - 1, Math.floor(cellNoise(anchor.x, anchor.z, index + 31) * variants)),
          size: 0.8 + cellNoise(anchor.x, anchor.z, index + 41) * 0.4,
          yaw: cellNoise(anchor.x, anchor.z, index + 51) * Math.PI * 2,
          lean: (cellNoise(anchor.x, anchor.z, index + 61) - 0.5) * 0.6,
        });
      }
    }
    if (slots.length) this.buildChunks(slots, 'shelf');
  }

  animate() {
    if (this.observer) return;
    this.observer = this.s.onBeforeRenderObservable.add(() => {
      if (this.viewProvider) this.updateView(this.viewProvider());
      for (const asset of this.assets.values()) {
        for (const variant of asset.variants) {
          const material = variant.material;
          if (!material) continue;
          material.setFloat('dayness', this.dayness);
          material.setFloat('canopyShade', this.canopyShade);
          material.setVector3('lightDir', this.sunDirection);
        }
      }
    });
  }
}
