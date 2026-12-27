// Část herní scény: šero pod korunami — čím víc hustých korun je kolem postavy (pod útesem nebo nad ním slaběji), tím víc se ztlumí
// světlo oblohy a zezelená a ztmavne tráva; mezi stromy padají paprsky slunce a nad zemí se převaluje opar (hustší za šera a v noci).
// Bažina je oblast, kde je v širokém okolí hodně půdy se swampMist; uvnitř je opar vždycky a počasí přidá mlhu.
// Oblast se spočítá jednou z mapy, takže střídání půd uvnitř bažiny mlhou nehýbe. Stejnou mlhu mají kolem sebe stavby s `mist` v katalogu (ruiny).
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { between } from '../utils/noise.js';
import { worldToCell, cellToWorldCoords, CELL_SIZE } from '../utils/gridMath.js';
import { getDecoration } from '../data/catalogs/decorations.js';
import { cellNoise } from '../utils/decoPlacement.js';
import { reachDistance } from '../utils/heightReach.js';

const SHADE_REACH = 3;
const SHADE_FADE_SECONDS = 1.5;
const CANOPY_LOOK = {
  sky: 0.65,
  sun: 0.3,
  grass: 0.5,
  skyTint: [0.8, 1.0, 0.72],
  groundTint: [0.55, 0.75, 0.45],
  fogTint: [0.32, 0.42, 0.3],
  fogMix: 0.5,
};
const SHAFTS = { reach: 10, chance: 0.12, nearTree: 2, width: [1.6, 3.2], light: [0.5, 1.0], dayFrom: 0.25, dayFull: 0.6 };
const SWAMP = { reach: 8, from: 0.12, full: 0.35, patch: 0.5 };
const MIST = { reach: 12, chance: 0.22, ruinChance: 0.45, size: [4, 7.5], lift: [0.35, 0.9], density: [0.55, 1], slope: 0.6, day: 0.55, swamp: 0.8, fog: 0.6 };

function shadeOf(key) {
  const def = getDecoration(key);
  return def && def.canopyShade ? def.canopyShade : 0;
}

function swampOf(key) {
  const def = getDecoration(key);
  return def && def.swampMist ? def.swampMist : 0;
}

export default {
  updateCanopyShade(dt) {
    if (this.isLoading) return;
    const root = this.playerSystem ? this.playerSystem.root : null;
    const outside = root && !this.editor.active && this.playerSystem.level === 0;
    const cx = root ? worldToCell(root.position.x) : 0;
    const cz = root ? worldToCell(root.position.z) : 0;
    const target = outside ? this.canopyShadeAt(cx, cz, root.position.y) : 0;
    if (root) this.refreshShaftSpots(cx, cz);
    const now = this.canopyShade || 0;
    const step = Math.max(0, dt) / SHADE_FADE_SECONDS;
    const next = target > now ? Math.min(target, now + step) : Math.max(target, now - step);
    const mistGoal = outside ? Math.max(this.swampAt(root.position.x, root.position.z), this.buildingSystem.mistAt(root.position.x, root.position.z)) : 0;
    const mistNow = this.mistShare || 0;
    const mistShare = mistGoal > mistNow ? Math.min(mistGoal, mistNow + step) : Math.max(mistGoal, mistNow - step);
    if (mistShare !== mistNow) {
      this.mistShare = mistShare;
      this.applyWeather();
    }
    const day = this.waterDayness();
    const sun = this.dayNightSystem.sunLight;
    const daylight = Math.max(0, Math.min(1, (day - SHAFTS.dayFrom) / (SHAFTS.dayFull - SHAFTS.dayFrom)));
    this.sunShafts.update(next * daylight, sun ? sun.direction : null, this.camera ? this.camera.globalPosition : null);
    this.audioSystem.setJungle(next);
    const mist = Math.max(next * (MIST.day + (1 - MIST.day) * (1 - day)), mistShare * MIST.swamp, this.weatherSystem.mix().fog * MIST.fog);
    this.groundMist.update(dt, mist, root ? root.position : null);
    if (next === now && this.canopyShadeSent) return;
    this.canopyShade = next;
    this.canopyShadeSent = true;
    this.dayNightSystem.setShade(next, CANOPY_LOOK);
    this.floraSystem.setCanopyShade(next * CANOPY_LOOK.grass);
  },

  canopyShadeAt(cx, cz, y) {
    const cell = `${cx},${cz}`;
    if (this.canopyShadeCell === cell) return this.canopyShadeTarget;
    const reach = SHADE_REACH * CELL_SIZE;
    let sum = 0;
    let weight = 0;
    for (let dx = -SHADE_REACH; dx <= SHADE_REACH; dx += 1) {
      for (let dz = -SHADE_REACH; dz <= SHADE_REACH; dz += 1) {
        const ground = this.terrainSystem.heightAtCell(cx + dx, cz + dz);
        const distance = reachDistance(Math.hypot(dx, dz) * CELL_SIZE, y, ground);
        if (distance > reach) continue;
        const near = 1 - distance / (reach + CELL_SIZE);
        sum += near * shadeOf(this.terrainSystem.floorKeyAt(cx + dx, cz + dz));
        weight += near;
      }
    }
    this.canopyShadeCell = cell;
    this.canopyShadeTarget = weight ? sum / weight : 0;
    return this.canopyShadeTarget;
  },

  swampField() {
    const floor = (this.terrainSystem.layout && this.terrainSystem.layout.floor) || [];
    if (this.swamp && this.swamp.floor === floor && this.swamp.count === floor.length) return this.swamp;
    const cells = floor.filter((entry) => !(entry.level < 0) && swampOf(entry.key));
    const field = { floor, count: floor.length, values: null, minX: 0, minZ: 0, width: 0, height: 0 };
    this.swamp = field;
    if (!cells.length) return field;
    const pad = SWAMP.reach + 1;
    field.minX = Math.min(...cells.map((entry) => entry.cx)) - pad;
    field.minZ = Math.min(...cells.map((entry) => entry.cz)) - pad;
    field.width = Math.max(...cells.map((entry) => entry.cx)) - field.minX + pad + 1;
    field.height = Math.max(...cells.map((entry) => entry.cz)) - field.minZ + pad + 1;
    const { width, height } = field;
    const sums = new Float32Array((width + 1) * (height + 1));
    for (const entry of cells) sums[(entry.cz - field.minZ + 1) * (width + 1) + entry.cx - field.minX + 1] = swampOf(entry.key);
    for (let z = 1; z <= height; z += 1) {
      for (let x = 1; x <= width; x += 1) {
        const at = z * (width + 1) + x;
        sums[at] += sums[at - 1] + sums[at - width - 1] - sums[at - width - 2];
      }
    }
    const total = (x0, z0, x1, z1) => sums[z1 * (width + 1) + x1] - sums[z0 * (width + 1) + x1] - sums[z1 * (width + 1) + x0] + sums[z0 * (width + 1) + x0];
    const side = SWAMP.reach * 2 + 1;
    field.values = new Float32Array(width * height);
    for (let z = 0; z < height; z += 1) {
      for (let x = 0; x < width; x += 1) {
        const x0 = Math.max(0, x - SWAMP.reach);
        const z0 = Math.max(0, z - SWAMP.reach);
        const x1 = Math.min(width, x + SWAMP.reach + 1);
        const z1 = Math.min(height, z + SWAMP.reach + 1);
        const share = total(x0, z0, x1, z1) / (side * side);
        const t = Math.max(0, Math.min(1, (share - SWAMP.from) / (SWAMP.full - SWAMP.from)));
        field.values[z * width + x] = t * t * (3 - 2 * t);
      }
    }
    return field;
  },

  swampAt(x, z) {
    const field = this.swampField();
    if (!field.values) return 0;
    const fx = x / CELL_SIZE - field.minX;
    const fz = z / CELL_SIZE - field.minZ;
    const x0 = Math.floor(fx);
    const z0 = Math.floor(fz);
    const at = (ix, iz) => (ix < 0 || iz < 0 || ix >= field.width || iz >= field.height ? 0 : field.values[iz * field.width + ix]);
    const tx = fx - x0;
    const tz = fz - z0;
    const top = at(x0, z0) + (at(x0 + 1, z0) - at(x0, z0)) * tx;
    const bottom = at(x0, z0 + 1) + (at(x0 + 1, z0 + 1) - at(x0, z0 + 1)) * tx;
    return top + (bottom - top) * tz;
  },

  refreshShaftSpots(cx, cz) {
    const cell = `${cx},${cz}`;
    if (this.shaftCell === cell) return;
    this.shaftCell = cell;
    const spots = [];
    const reach = SHAFTS.reach;
    for (let dx = -reach; dx <= reach; dx += 1) {
      for (let dz = -reach; dz <= reach; dz += 1) {
        const distance = Math.hypot(dx, dz);
        if (distance > reach) continue;
        const x = cx + dx;
        const z = cz + dz;
        if (cellNoise(x, z, 83) > SHAFTS.chance) continue;
        if (!shadeOf(this.terrainSystem.floorKeyAt(x, z)) || !this.treeNear(x, z)) continue;
        const center = cellToWorldCoords(x, z);
        const px = center.x + (cellNoise(x, z, 84) - 0.5) * CELL_SIZE;
        const pz = center.z + (cellNoise(x, z, 85) - 0.5) * CELL_SIZE;
        const edge = 1 - Math.max(0, Math.min(1, (distance - reach * 0.7) / (reach * 0.3)));
        const light = (SHAFTS.light[0] + (SHAFTS.light[1] - SHAFTS.light[0]) * cellNoise(x, z, 86)) * edge;
        const width = SHAFTS.width[0] + (SHAFTS.width[1] - SHAFTS.width[0]) * cellNoise(x, z, 87);
        spots.push({ x: px, y: this.terrainSystem.heightAt(px, pz), z: pz, width, light });
      }
    }
    this.sunShafts.setSpots(spots);
    this.groundMist.setPatches(this.mistPatches(cx, cz), MIST.reach * CELL_SIZE);
  },

  mistPatches(cx, cz) {
    const patches = [];
    const reach = MIST.reach;
    for (let dx = -reach; dx <= reach; dx += 1) {
      for (let dz = -reach; dz <= reach; dz += 1) {
        if (Math.hypot(dx, dz) > reach) continue;
        const x = cx + dx;
        const z = cz + dz;
        const center = cellToWorldCoords(x, z);
        const ruin = Math.min(1, this.buildingSystem.mistAt(center.x, center.z));
        if (cellNoise(x, z, 91) > MIST.chance + (MIST.ruinChance - MIST.chance) * ruin) continue;
        if (ruin < SWAMP.patch && !shadeOf(this.terrainSystem.floorKeyAt(x, z)) && this.swampAt(center.x, center.z) < SWAMP.patch) continue;
        const px = center.x + (cellNoise(x, z, 92) - 0.5) * CELL_SIZE;
        const pz = center.z + (cellNoise(x, z, 93) - 0.5) * CELL_SIZE;
        const size = between(MIST.size, cellNoise(x, z, 94));
        const surfaceAt = (sx, sz) => this.terrainSystem.heightAt(sx, sz) + Math.max(0, this.waterDepthAt(sx, sz));
        const ground = surfaceAt(px, pz);
        const half = size / 2;
        const around = [[half, 0], [-half, 0], [0, half], [0, -half]].map(([ox, oz]) => surfaceAt(px + ox, pz + oz));
        if (around.some((height) => Math.abs(height - ground) > MIST.slope)) continue;
        patches.push({
          x: px,
          z: pz,
          y: Math.max(ground, ...around) + between(MIST.lift, cellNoise(x, z, 95)),
          size,
          density: between(MIST.density, cellNoise(x, z, 96)),
          phase: cellNoise(x, z, 97) * Math.PI * 2,
        });
      }
    }
    return patches;
  },

  treeNear(cx, cz) {
    const near = SHAFTS.nearTree;
    for (let dx = -near; dx <= near; dx += 1) {
      for (let dz = -near; dz <= near; dz += 1) {
        if (this.decoSystem.treeCells.has(`${cx + dx},${cz + dz}`)) return true;
      }
    }
    return false;
  },
};
