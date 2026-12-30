// Část terénu: jeskyně — spoje mezi patry, vchody a strop, který se nad hráčem odkryje.
// Patří k TerrainSystem (sdílí jeho this); jen ho dělí, aby hlavní soubor zůstal přehledný.
import { CELL_SIZE, worldToCell } from '../../utils/gridMath.js';
import { hashValues, smoothstep, valueNoise } from '../../utils/noise.js';
import { CLIFF_STONE_MAX_OUT, detailedCave } from './terrainSettings.js';
import { DOOR_LINTEL_DEPTH } from './runVolume.js';
import { columnsByCell, layerLiftAt, floorCellAt, caveOpensInto, doorFrameStyleOf } from '../../data/maps/areaShape.js';
import { revealCeilingCode } from '../../utils/revealGlsl.js';
import { DEFAULT_FLOOR } from '../../data/catalogs/decorations.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { crystalAxis, crystalMesh, DeepCavePlugin } from './deepCave.js';
import { lavaMaterial, lavaMesh, lavaPoolOf } from './lavaPool.js';
import { lavaEmbers } from '../../effects/lavaEmbers.js';
import { buildRopeBridge, ropeDeckAt, ropeSag, ROPE_BRIDGE } from '../../utils/ropeBridgeShape.js';
import { meshFromBuffer } from '../../utils/buildingGeometry.js';
import { plankMaterial } from '../../utils/plankFactory.js';

const OUTER_LIGHT_CELLS = 6;
const INNER_LIGHT_CELLS = 3;
const ROCK_MAX_ABOVE_CEILING = 3;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const COASTAL_FLOORS = ['floor_sand', 'floor_gravel', 'floor_clay'];
const POOL_EDGE = 0.68;
const LEDGE_MIN = 1;

const floorPatch = (x, z) => valueNoise(x * 0.83, z * 0.83);
const floorGrain = (x, z) => valueNoise(x * 3.6, z * 3.6);

function puddleMask(puddles, x, z, patch = floorPatch(x, z), grain = floorGrain(x, z)) {
  let mask = 0;
  for (const puddle of puddles) {
    const { dx, dz } = puddle;
    const u = x - puddle.x;
    const v = z - puddle.z;
    const side = v * dx - u * dz;
    const out = -u * dx - v * dz;
    const radius = Math.hypot(2 * (side + out * 0.26) / puddle.width, 2 * out / puddle.depth);
    const edge = radius + (patch - 0.5) * 0.42 + (grain - 0.5) * 0.46;
    mask = Math.max(mask, 1 - smoothstep(0.65, 1.65, edge));
  }
  return mask;
}

export default {
  defaultBridgeState() {
    return false;
  },

  setCaveBridgeRepaired(value = this.defaultBridgeState()) {
    this.caveBridgeRepaired = value === true;
    if (!this.caveBridge) return;
    for (const mesh of this.caveBridge.broken) mesh.setEnabled(!this.caveBridgeRepaired);
    this.caveBridge.wood.setEnabled(this.caveBridgeRepaired);
  },

  caveBridgeDeckAt(x, z, level) {
    const plan = this.caveBridge?.plan;
    if (!this.caveBridgeRepaired || !plan || plan.level !== level) return null;
    if (x < plan.u0 - ROPE_BRIDGE.land || x > plan.u1 + ROPE_BRIDGE.land || Math.abs(z - plan.vc) > ROPE_BRIDGE.walkHalf) return null;
    return ropeDeckAt(plan, x);
  },

  createCaveLava() {
    this.lava.embers?.dispose();
    this.lava.embers = null;
    this.lava.pool = lavaPoolOf(this.layout?.floor);
    if (!this.lava.pool) return;
    const key = 'terrainCaveLavaMat';
    if (!this.materials.has(key)) this.materials.set(key, lavaMaterial(this.s));
    this.surfaces.push(lavaMesh(this.s, this.lava.pool, this.materials.get(key)));
    this.lava.embers = lavaEmbers(this.s, this.lava.pool);
  },

  createCaveCrystals() {
    this.crystals.length = 0;
    for (const cell of this.layout?.floor || []) {
      if (!cell.crystal) continue;
      const { offsetX, offsetZ, height, wall, lift = 0 } = cell.crystal;
      const x = cell.cx * CELL_SIZE + offsetX;
      const z = cell.cz * CELL_SIZE + offsetZ;
      const y = this.heightAt(x, z, cell.level) + lift;
      this.crystals.push({ x, y, z, height, level: cell.level, axis: crystalAxis(wall) });
    }
    const banks = this.layout?.floor?.filter(f => f.brokenBridge) || [];
    this.caveBridge = null;
    const west = banks.find(f => f.brokenBridge === 1);
    const east = banks.find(f => f.brokenBridge === -1);
    if (west && east && west.level === east.level && west.cz === east.cz && west.cx + 1 < east.cx) {
      const key = 'terrainCaveCrossingMat';
      if (!this.materials.has(key)) {
        const material = new StandardMaterial(key, this.s);
        material.diffuseTexture = plankMaterial(this.s).diffuseTexture;
        material.specularColor.set(0.04, 0.04, 0.04);
        new DeepCavePlugin(material, this.crystals, this.lava);
        this.materials.set(key, material);
      }
      const material = this.materials.get(key);
      const plan = {
        axis: 'x', repaired: true, level: west.level, vc: west.cz * CELL_SIZE,
        u0: (west.cx + 0.5) * CELL_SIZE, u1: (east.cx - 0.5) * CELL_SIZE,
        hA: west.liftY, hB: east.liftY, groundAt: (x, z) => this.heightAt(x, z, west.level),
      };
      plan.sag = ropeSag(plan);
      const banks = [west, east];
      const seed = Math.abs(west.cx * 31 + west.cz);
      const meshOf = (name, buffer) => {
        const mesh = meshFromBuffer(name, buffer, this.s);
        mesh.material = material;
        mesh.isPickable = false;
        mesh.receiveShadows = true;
        return mesh;
      };
      const built = buildRopeBridge(plan, seed);
      const broken = buildRopeBridge({ ...plan, bare: true }, seed).halves.map(half => meshOf('brokenCrossing', half));
      const wood = meshOf('caveBridge_wood', built.wood);
      this.surfaces.push(...broken, wood, meshOf('caveBridge_rope', built.rope));
      this.caveBridge = { plan, banks, broken, wood };
      this.setCaveBridgeRepaired(this.caveBridgeRepaired);
    }
    if (!this.crystals.length) return;
    const key = 'terrainCaveCrystalMat';
    if (!this.materials.has(key)) {
      const material = new StandardMaterial(key, this.s);
      material.disableLighting = true;
      material.emissiveColor.set(1, 1, 1);
      material.backFaceCulling = false;
      this.materials.set(key, material);
    }
    this.surfaces.push(crystalMesh(this.s, this.crystals, this.materials.get(key)));
  },

  caveDebris(faces) {
    const stones = [];
    for (const floor of this.caveFloors.values()) floor.stones.length = 0;
    const scatter = (x, z, level, dx, dz, seed) => {
      const pools = this.cavePools.get(level) || [];
      const count = 5 + Math.floor(hashValues(x, z, seed) * 8);
      for (let i = 0; i < count; i++) {
        const noise = salt => hashValues(x, z, seed, i, salt);
        const spread = Math.sqrt(i / count);
        const along = (noise(1) - 0.5) * spread * 1.12;
        const out = (noise(2) - 0.25) * spread * 0.67;
        const px = x + dx * out + dz * along;
        const pz = z + dz * out - dx * along;
        if (puddleMask(pools, px, pz) > 0.08) continue;
        const size = (0.12 + noise(3) * 0.1) * (1 - 0.76 * spread);
        this.caveFloors.get(level)?.stones.push({ x: px, z: pz, radius: 0.12 + size / 2 });
        stones.push({
          x: px, y: this.heightAt(px, pz, level), z: pz,
          yaw: noise(4) * Math.PI * 2, pitch: noise(5) * 0.4 - 0.2, roll: noise(6) * 0.36 - 0.18,
          scaleX: size, scaleY: size * (0.25 + noise(7) * 0.42), scaleZ: size * (0.42 + noise(8) * 0.55),
        });
      }
    };
    for (const face of faces) {
      if (face.rim || !detailedCave(face.style) || face.doorBefore || face.doorAfter) continue;
      const { x, z, level, dx, dz } = face;
      if (!face.caveRock && hashValues(x, z, 120) < 0.56) continue;
      const along = hashValues(x, z, 121) - 0.5;
      const out = CLIFF_STONE_MAX_OUT + (face.caveRock ? 0.4 : 0.12);
      scatter(x + dx * out + dz * along, z + dz * out - dx * along, level, dx, dz, 122);
    }
    for (const { cx, cz, level, radius, surface } of this.cavePillars?.values() || []) {
      if (!detailedCave(surface) || !radius) continue;
      for (let i = 0; i < 4; i++) {
        const angle = (i + hashValues(cx, cz, i) * 0.65) * Math.PI / 2;
        const dx = Math.cos(angle);
        const dz = Math.sin(angle);
        scatter(cx * CELL_SIZE + dx * radius, cz * CELL_SIZE + dz * radius, level, dx, dz, i);
      }
    }
    return stones;
  },

  caveStepAt(x, z, level) {
    const floor = this.caveFloors.get(level);
    const id = `${worldToCell(x)},${worldToCell(z)}`;
    let key = floor?.keys.get(id);
    let damp = false;
    if (floor?.blend?.cells.has(id)) {
      const { packed, width, origin, step } = floor.blend;
      const i = Math.floor((x - origin.x) / step);
      const j = Math.floor((z - origin.y) / step);
      const offset = (j * width + i) * 4;
      const gravel = packed[offset];
      const clay = packed[offset + 1];
      const sand = packed[offset + 3];
      key = COASTAL_FLOORS[sand >= Math.max(gravel, clay) ? 0 : gravel >= clay ? 1 : 2];
      damp = packed[offset + 2] >= 64;
    }
    const pool = this.cavePoolAt(x, z, level);
    const rubble = floor?.stones.some(stone => Math.hypot(stone.x - x, stone.z - z) <= stone.radius);
    return { key, damp, pool, rubble };
  },

  cavePoolAt(x, z, level, drinking = false) {
    const pools = this.cavePools.get(level);
    if (!pools) return null;
    for (const pool of pools) {
      if ((drinking && !pool.drinkable) || Math.hypot(x - pool.x, z - pool.z) > Math.max(pool.width, pool.depth)) continue;
      if (puddleMask([pool], x, z) >= POOL_EDGE) return pool;
    }
    return null;
  },

  coastalFloorBlend(map, level, neighbourKey, surfaceCells, surfaceKeys) {
    const cells = new Map();
    for (const entry of this.layout.floor || []) {
      if (entry.level === level && detailedCave(entry.caveSurface) && COASTAL_FLOORS.includes(entry.key)) {
        cells.set(`${entry.cx},${entry.cz}`, entry);
      }
    }
    const pillars = [];
    for (const [id, pillar] of this.cavePillars) {
      if (pillar.level !== level || !detailedCave(pillar.surface)) continue;
      const { cx, cz } = pillar;
      const key = 'floor_gravel';
      surfaceCells.push([cx, cz]);
      surfaceKeys.set(id, key);
      cells.set(id, { cx, cz, key, caveSurface: pillar.surface });
      pillars.push(pillar);
    }
    if (!cells.size) return null;
    const entries = [...cells.values()];
    const puddles = [];
    for (const { cx, cz, caveDetails, liftY } of entries) {
      for (const { dx, dz, along, puddle } of caveDetails || []) {
        if (!puddle) continue;
        const offset = CELL_SIZE / 2 - puddle.out;
        const x = cx * CELL_SIZE + dx * offset - dz * along;
        const z = cz * CELL_SIZE + dz * offset + dx * along;
        puddles.push({ ...puddle, source: puddle, cx, cz, x, z, dx, dz, level, floor: liftY ?? 0 });
      }
    }
    const xs = entries.map(entry => entry.cx);
    const zs = entries.map(entry => entry.cz);
    const left = Math.min(...xs);
    const back = Math.min(...zs);
    const samples = 16;
    const step = CELL_SIZE / samples;
    const width = (Math.max(...xs) - left + 1) * samples;
    const height = (Math.max(...zs) - back + 1) * samples;
    const packed = new Uint8Array(width * height * 4);
    for (const { cx, cz, key } of entries) {
      const localPuddles = puddles.filter(p => Math.abs(p.cx - cx) <= 1 && Math.abs(p.cz - cz) <= 1);
      const nearby = [];
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const other = neighbourKey(cx, cz, cx + dx, cz + dz);
          nearby.push({ dx, dz, layer: COASTAL_FLOORS.indexOf(other), wall: !other });
        }
      }
      for (let j = 0; j < samples; j++) {
        for (let i = 0; i < samples; i++) {
          const u = (i + 0.5) * step - CELL_SIZE / 2;
          const v = (j + 0.5) * step - CELL_SIZE / 2;
          const x = cx * CELL_SIZE + u;
          const z = cz * CELL_SIZE + v;
          const patch = floorPatch(x, z);
          const grain = floorGrain(x, z);
          const sx = u + (patch - 0.5) * 0.74 + (grain - 0.5) * 0.22;
          const sz = v + (valueNoise(z, x + 17) - 0.5) * 0.72;
          const weights = [0, 0, 0];
          let gap = CELL_SIZE;
          for (const { dx, dz, layer, wall } of nearby) {
            const ax = Math.abs(u - dx * CELL_SIZE) - CELL_SIZE / 2;
            const az = Math.abs(v - dz * CELL_SIZE) - CELL_SIZE / 2;
            if (wall) gap = Math.min(gap, Math.hypot(Math.max(0, ax), Math.max(0, az)));
            if (layer < 0) continue;
            const distance = Math.hypot(sx - dx * CELL_SIZE, sz - dz * CELL_SIZE);
            weights[layer] += 1 - smoothstep(0.25, CELL_SIZE, distance);
          }
          for (const pillar of pillars) {
            const radius = CELL_SIZE * (0.39 + 0.12 * grain);
            gap = Math.min(gap, Math.hypot(x - pillar.cx * CELL_SIZE, z - pillar.cz * CELL_SIZE) - radius);
          }
          const edge = 1 - smoothstep(0.08, 0.7 + patch * 0.65, gap);
          const gravel = edge * (0.25 + 0.65 * grain);
          const sum = weights[0] + weights[1] + weights[2] + gravel;
          const wet = edge * (0.38 + patch * 0.62) + (key === 'floor_sand' ? 0 : 0.22 * patch);
          const offset = 4 * (((cz - back) * samples + j) * width + (cx - left) * samples + i);
          packed[offset] = Math.round(255 * (weights[1] + gravel) / sum);
          packed[offset + 1] = Math.round(255 * weights[2] / sum);
          const pool = puddleMask(localPuddles, x, z, patch, grain);
          packed[offset + 2] = Math.round(255 * Math.max(0.5 * Math.min(1, wet), pool));
          packed[offset + 3] = Math.round(255 * weights[0] / sum);
        }
      }
    }
    const partners = COASTAL_FLOORS.slice(1).map(key => ({ key, tile: this.surfaceConfig(key).tile, color: this.surfaceColor(key, map) }));
    const weights = this.surfaceWeights(packed, width, height, (left - 0.5) * CELL_SIZE, (back - 0.5) * CELL_SIZE, step, step);
    this.cavePools.set(level, puddles);
    this.caveFloors.get(level).blend = { packed, width, origin: weights.origin, step, cells };
    weights.puddles = puddles;
    return { cells, key: COASTAL_FLOORS[0], partners, weights, coastal: true };
  },

  showCaveRing(on) {
    const show = Boolean(on);
    if (show === this.caveRingOn && !this.caveRingDirty) return;
    this.caveRingOn = show;
    this.caveRingDirty = false;
    for (const mesh of this.surfaces) {
      if (mesh && !mesh.isDisposed() && (mesh.name || '').startsWith('terrainCaveRing')) mesh.setEnabled(show);
    }
  },
  caveWallFaces() {
    const columns = columnsByCell(this.layout || {});
    const doorSides = new Set();
    for (const door of this.caveDoors(true)) {
      doorSides.add(`${door.level}|${door.cx},${door.cz}|${door.dx},${door.dz}`);
      doorSides.add(`${door.otherLevel}|${door.cx + door.dx},${door.cz + door.dz}|${-door.dx},${-door.dz}`);
    }
    const faces = [];
    for (const [id, planes] of columns) {
      const [cx, cz] = id.split(',').map(Number);
      for (const plane of planes) {
        if (plane.level >= 0 || !Number.isFinite(plane.ceil)) continue;
        for (const [dx, dz] of SIDES) {
          if (doorSides.has(`${plane.level}|${cx},${cz}|${dx},${dz}`)) continue;
          const wallX = cx + dx;
          const wallZ = cz + dz;
          if (this.cavePillars?.has(`${wallX},${wallZ}`)) continue;
          const adjacent = (columns.get(`${wallX},${wallZ}`) || []).find(other => other.level === plane.level);
          const ledge = adjacent && adjacent.lift - plane.lift > LEDGE_MIN && ![plane, adjacent].some(side => side.entries.some(cell => cell.chasm));
          if (adjacent && !ledge) {
            if (adjacent.entries.some(cell => cell.chasm) && !plane.entries.some(cell => cell.chasm)) {
              faces.push({ rim: true, top: plane.lift, bridge: plane.entries.some(cell => cell.brokenBridge),
                x: (cx + dx / 2) * CELL_SIZE, z: (cz + dz / 2) * CELL_SIZE,
                dx, dz, foot: plane.lift, level: plane.level, style: 'deep' });
            }
            continue;
          }
          const alongX = dx !== 0 ? 0 : 1;
          const alongZ = dx !== 0 ? 1 : 0;
          faces.push({
            cx: wallX,
            cz: wallZ,
            dx: -dx,
            dz: -dz,
            x: (cx + dx / 2) * CELL_SIZE,
            z: (cz + dz / 2) * CELL_SIZE,
            top: ledge ? adjacent.lift : plane.ceil,
            foot: plane.lift,
            lintel: false,
            inside: true,
            entranceDistance: this.coastalEntrance[3] ? Math.hypot(
              (cx + dx / 2) * CELL_SIZE - this.coastalEntrance[0],
              plane.lift - this.coastalEntrance[1],
              (cz + dz / 2) * CELL_SIZE - this.coastalEntrance[2],
            ) : Infinity,
            caveRock: plane.entries.find(entry => entry.caveRock)?.caveRock,
            caveDetails: plane.entries.flatMap(entry => entry.caveDetails || []).filter(detail => detail.dx === dx && detail.dz === dz),
            level: plane.level,
            style: plane.entries.find(entry => entry.caveSurface)?.caveSurface || 'stone',
            doorBefore: doorSides.has(`${plane.level}|${wallX - alongX},${wallZ - alongZ}|${-dx},${-dz}`),
            doorAfter: doorSides.has(`${plane.level}|${wallX + alongX},${wallZ + alongZ}|${-dx},${-dz}`),
          });
        }
      }
    }
    return faces;
  },
  liveSurfaces() {
    return this.surfaces.filter((mesh) => mesh && !mesh.isDisposed());
  },
  caveLightMap() {
    const columns = columnsByCell(this.layout || {});
    const caveCells = new Set();
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    let lowestVisible = Infinity;
    for (const [id, planes] of columns) {
      const [cx, cz] = id.split(',').map(Number);
      for (const plane of planes) {
        if (plane.level < 0 && Number.isFinite(plane.ceil)) lowestVisible = Math.min(lowestVisible, plane.lift);
      }
      minX = Math.min(minX, cx);
      maxX = Math.max(maxX, cx);
      minZ = Math.min(minZ, cz);
      maxZ = Math.max(maxZ, cz);
      if (planes.some((plane) => plane.level < 0 && Number.isFinite(plane.ceil))) caveCells.add(id);
    }
    const rockCells = new Set();
    for (const id of caveCells) {
      const [cx, cz] = id.split(',').map(Number);
      for (const [dx, dz] of SIDES) {
        const sideId = `${cx + dx},${cz + dz}`;
        if (caveCells.has(sideId)) continue;
        const ground = (columns.get(sideId) || []).find((plane) => plane.level === 0);
        if (ground && columns.get(id).some((plane) => plane.level < 0 && Number.isFinite(plane.ceil) && ground.lift >= plane.ceil && ground.lift - plane.ceil <= ROCK_MAX_ABOVE_CEILING)) rockCells.add(sideId);
      }
    }
    const outerSeeds = [];
    const faces = [];
    const innerSeeds = [];
    const doorFloors = [];
    const levelOf = (end) => (Number.isFinite(end.level) ? end.level : 0);
    for (const record of this.movementConnectors || []) {
      if (!record || !record.from || !record.to || levelOf(record.from) === levelOf(record.to)) continue;
      const outside = levelOf(record.from) === 0 ? record.from : (levelOf(record.to) === 0 ? record.to : null);
      if (!outside) continue;
      const inside = outside === record.from ? record.to : record.from;
      if (caveCells.has(`${outside.cx},${outside.cz}`)) continue;
      outerSeeds.push([outside.cx, outside.cz]);
      faces.push({ cx: outside.cx, cz: outside.cz, dx: outside.cx - inside.cx, dz: outside.cz - inside.cz });
      innerSeeds.push([inside.cx, inside.cz]);
      const insidePlane = (columns.get(`${inside.cx},${inside.cz}`) || []).find((plane) => plane.level === levelOf(inside));
      if (insidePlane) doorFloors.push(insidePlane.lift);
    }
    if (!caveCells.size) return null;
    minX -= OUTER_LIGHT_CELLS;
    maxX += OUTER_LIGHT_CELLS;
    minZ -= OUTER_LIGHT_CELLS;
    maxZ += OUTER_LIGHT_CELLS;
    const width = maxX - minX + 1;
    const height = maxZ - minZ + 1;
    const data = new Uint8Array(width * height * 4);
    const indexOf = (cx, cz) => (cz - minZ) * width + (cx - minX);
    for (let cz = minZ; cz <= maxZ; cz += 1) {
      for (let cx = minX; cx <= maxX; cx += 1) {
        if (!caveCells.has(`${cx},${cz}`)) data[indexOf(cx, cz) * 4 + 3] = 255;
      }
    }
    const ceilings = new Map();
    for (const id of caveCells) {
      const [cx, cz] = id.split(',').map(Number);
      for (const { level, ceil } of columns.get(id)) {
        if (level >= 0 || !Number.isFinite(ceil)) continue;
        if (!ceilings.has(level)) ceilings.set(level, new Map());
        const layer = ceilings.get(level);
        const code = revealCeilingCode(ceil);
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            const offset = indexOf(cx + dx, cz + dz) * 4 + 2;
            layer.set(offset, Math.max(layer.get(offset) || 0, code));
          }
        }
      }
    }
    const spread = (seeds, reach, channel, allowed) => {
      let frontier = seeds;
      const seen = new Set();
      let lit = 0;
      const nearestSeed = (cx, cz) => Math.min(...seeds.map(([sx, sz]) => Math.hypot(cx - sx, cz - sz)));
      for (let distance = 0; distance < Math.ceil(reach * 1.5) && frontier.length; distance += 1) {
        const next = [];
        for (const [cx, cz] of frontier) {
          const id = `${cx},${cz}`;
          if (seen.has(id) || cx < minX || cx > maxX || cz < minZ || cz > maxZ || !allowed(id)) continue;
          seen.add(id);
          const strength = 1 - nearestSeed(cx, cz) / reach;
          if (strength > 0) {
            data[indexOf(cx, cz) * 4 + channel] = Math.round(255 * strength);
            lit += 1;
          }
          next.push([cx + 1, cz], [cx - 1, cz], [cx, cz + 1], [cx, cz - 1]);
        }
        frontier = next;
      }
      return lit;
    };
    const outdoors = (id) => {
      if (caveCells.has(id) || rockCells.has(id)) return false;
      const ground = (columns.get(id) || []).find((plane) => plane.level === 0);
      if (!ground) return false;
      const [cx, cz] = id.split(',').map(Number);
      const water = this.waterAtCell(cx, cz);
      if (water !== null && ground.lift <= water) return false;
      return faces.some((face) => (cx - face.cx) * face.dx + (cz - face.cz) * face.dz >= 0);
    };
    const lit = spread(outerSeeds, OUTER_LIGHT_CELLS, 0, outdoors);
    const lowestDoor = doorFloors.length ? Math.min(...doorFloors) : null;
    for (const [id, planes] of columns) {
      const ground = planes.find((plane) => plane.level === 0);
      if (!ground) continue;
      const [cx, cz] = id.split(',').map(Number);
      const litAt = (x, z) => x >= minX && x <= maxX && z >= minZ && z <= maxZ && data[indexOf(x, z) * 4] > 0;
      if (litAt(cx, cz) || SIDES.some(([dx, dz]) => litAt(cx + dx, cz + dz))) lowestVisible = Math.min(lowestVisible, ground.lift);
    }
    spread(innerSeeds, INNER_LIGHT_CELLS, 1, (id) => caveCells.has(id));
    return { data, ceilings, width, height, minX, minZ, lit, floor: lowestDoor, lowestVisible, sunDoor: this.coastalDoor };
  },

  caveDoors(underground = false) {
    if (!this.doorLists.has(underground)) this.doorLists.set(underground, this.findCaveDoors(underground));
    return this.doorLists.get(underground);
  },

  findCaveDoors(underground) {
    const columns = columnsByCell(this.layout || {});
    const levelOf = (end) => (Number.isFinite(end.level) ? end.level : 0);
    const doors = new Map();
    const doorId = (cx, cz, dx, dz) => `${cx},${cz}|${dx},${dz}`;
    for (const record of this.movementConnectors || []) {
      if (!record || !record.from || !record.to || levelOf(record.from) === levelOf(record.to)) continue;
      const outside = levelOf(record.from) > levelOf(record.to) ? record.from : record.to;
      if (!underground && levelOf(outside) !== 0) continue;
      const inside = outside === record.from ? record.to : record.from;
      const dx = outside.cx - inside.cx;
      const dz = outside.cz - inside.cz;
      if (Math.abs(dx) + Math.abs(dz) !== 1) continue;
      const cave = (columns.get(`${inside.cx},${inside.cz}`) || []).find((plane) => plane.level === levelOf(inside));
      const ground = (columns.get(`${outside.cx},${outside.cz}`) || []).find((plane) => plane.level === levelOf(outside));
      if (!cave || !ground || !Number.isFinite(cave.ceil)) continue;
      const rocks = [
        [inside.cx, inside.cz],
        [inside.cx - dz, inside.cz + dx],
        [inside.cx + dz, inside.cz - dx],
        [outside.cx - dz, outside.cz + dx],
        [outside.cx + dz, outside.cz - dx],
      ];
      const entry = floorCellAt(this.layout || {}, inside.cx, inside.cz, levelOf(inside));
      const autoStyle = entry?.caveSurface || rocks.map(([cx, cz]) => (this.field ? this.field.cliffStyleAt(cx, cz) : null)).find(Boolean) || 'dirt';
      const frameStyle = doorFrameStyleOf(entry);
      doors.set(doorId(inside.cx, inside.cz, dx, dz), { cx: inside.cx, cz: inside.cz, dx, dz, level: levelOf(inside), otherLevel: levelOf(outside), floor: cave.lift, top: cave.ceil - DOOR_LINTEL_DEPTH, ground: ground.lift, style: frameStyle || autoStyle, autoStyle, frameStyle });
    }
    return [...doors.values()].map((door) => ({
      ...door,
      openLeft: doors.has(doorId(door.cx - door.dz, door.cz + door.dx, door.dx, door.dz)),
      openRight: doors.has(doorId(door.cx + door.dz, door.cz - door.dx, door.dx, door.dz)),
    }));
  },

  thresholdKeys(level) {
    const keys = new Map();
    const layout = this.layout || {};
    const levelOf = (end) => (end && Number.isFinite(end.level) ? end.level : 0);
    for (const record of this.movementConnectors || []) {
      const from = record && record.from;
      const to = record && record.to;
      if (!from || !to || levelOf(from) === levelOf(to)) continue;
      if (Math.abs(from.cx - to.cx) + Math.abs(from.cz - to.cz) !== 1) continue;
      for (const [near, far] of [[from, to], [to, from]]) {
        if (levelOf(near) !== level) continue;
        const entry = floorCellAt(layout, far.cx, far.cz, levelOf(far));
        if (!entry) continue;
        keys.set(`${near.cx},${near.cz}>${far.cx},${far.cz}`, entry.key || DEFAULT_FLOOR);
      }
    }
    return keys;
  },

  connectorInfo() {
    const layout = this.layout || {};
    const mouths = new Map();
    const levelOf = (end) => (end && Number.isFinite(end.level) ? end.level : 0);
    const mouthFor = (end, other, dx, dz) => {
      const entry = floorCellAt(layout, end.cx, end.cz, levelOf(end));
      if (!entry || !Number.isFinite(entry.ceilY)) return;
      const bottom = entry.liftY || 0;
      if (entry.ceilY <= bottom) return;
      mouths.set(`${end.cx},${end.cz}|${dx},${dz}`, { bottom, level: levelOf(other) });
    };
    const liftAt = (end, loose) => {
      const lift = layerLiftAt(layout, end.cx, end.cz, levelOf(end));
      if (lift !== null) return lift;
      if (!loose || !this.field) return null;
      const height = this.field.heightAt(end.cx * CELL_SIZE, end.cz * CELL_SIZE, levelOf(end));
      return Number.isFinite(height) ? height : null;
    };
    const records = this.effectiveConnectors();
    this.movementConnectors = records;
    for (const record of records) {
      const from = record && record.from;
      const to = record && record.to;
      if (!from || !to) continue;
      const vertical = from.cx === to.cx && from.cz === to.cz;
      const fromLift = liftAt(from, vertical);
      const toLift = liftAt(to, vertical);
      if (fromLift === null || toLift === null) continue;
      if (vertical) continue;
      const dx = Math.sign(to.cx - from.cx);
      const dz = Math.sign(to.cz - from.cz);
      mouthFor(from, to, dx, dz);
      mouthFor(to, from, -dx, -dz);
    }
    return { mouths };
  },

  effectiveConnectors() {
    const explicit = (this.layout && this.layout.connectors) || [];
    const records = explicit
      .filter((record) => record && record.from && record.to)
      .map((record) => ({ from: { ...record.from }, to: { ...record.to }, kind: record.kind }));
    const columns = columnsByCell(this.layout || {});
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [id, planes] of columns) {
      const [cx, cz] = id.split(',').map(Number);
      for (const plane of planes) {
        if (plane.level >= 0 || !Number.isFinite(plane.ceil)) continue;
        const caveLevel = plane.level;
        const caveFloor = plane.lift;
        for (const [dx, dz] of dirs) {
          const nplanes = columns.get(`${cx + dx},${cz + dz}`);
          if (!nplanes) continue;
          if (nplanes.some((np) => np.level === caveLevel)) continue;
          for (const np of nplanes) {
            if (!caveOpensInto(np, caveFloor)) continue;
            const here = (end) => end.cx === cx && end.cz === cz && (Number.isFinite(end.level) ? end.level : 0) === caveLevel;
            const there = (end) => end.cx === cx + dx && end.cz === cz + dz && (Number.isFinite(end.level) ? end.level : 0) === np.level;
            if (records.some((record) => (here(record.to) && there(record.from)) || (here(record.from) && there(record.to)))) continue;
            records.push({ from: { cx: cx + dx, cz: cz + dz, level: np.level }, to: { cx, cz, level: caveLevel }, kind: 'opening' });
          }
        }
      }
    }
    return records;
  },
};
