// Část herní scény: šero pod korunami — čím víc půdy s hustými korunami je kolem postavy
// (půda pod útesem nebo nad ním se počítá slaběji),
// tím víc se ztlumí světlo oblohy, zezelená a ztmavne i tráva; mezi stromy padají paprsky slunce
// a nad zemí se převaluje opar (hustší za šera a v noci).
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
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
const MIST = { reach: 12, chance: 0.22, size: [4, 7.5], lift: [0.35, 0.9], density: [0.55, 1], slope: 0.6, day: 0.55 };

function shadeOf(key) {
  const def = getDecoration(key);
  return def && def.canopyShade ? def.canopyShade : 0;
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
    const day = this.waterDayness();
    const sun = this.dayNightSystem.sunLight;
    const daylight = Math.max(0, Math.min(1, (day - SHAFTS.dayFrom) / (SHAFTS.dayFull - SHAFTS.dayFrom)));
    this.sunShafts.update(next * daylight, sun ? sun.direction : null, this.camera ? this.camera.globalPosition : null);
    this.audioSystem.setJungle(next);
    this.groundMist.update(dt, next * (MIST.day + (1 - MIST.day) * (1 - day)), root ? root.position : null);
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
    const between = ([low, high], t) => low + (high - low) * t;
    for (let dx = -reach; dx <= reach; dx += 1) {
      for (let dz = -reach; dz <= reach; dz += 1) {
        if (Math.hypot(dx, dz) > reach) continue;
        const x = cx + dx;
        const z = cz + dz;
        if (cellNoise(x, z, 91) > MIST.chance) continue;
        if (!shadeOf(this.terrainSystem.floorKeyAt(x, z))) continue;
        const center = cellToWorldCoords(x, z);
        const px = center.x + (cellNoise(x, z, 92) - 0.5) * CELL_SIZE;
        const pz = center.z + (cellNoise(x, z, 93) - 0.5) * CELL_SIZE;
        const size = between(MIST.size, cellNoise(x, z, 94));
        const ground = this.terrainSystem.heightAt(px, pz);
        const half = size / 2;
        const around = [[half, 0], [-half, 0], [0, half], [0, -half]].map(([ox, oz]) => this.terrainSystem.heightAt(px + ox, pz + oz));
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
