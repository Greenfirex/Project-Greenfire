// Část herní scény: kompas a mapa — kreslí ostrov shora, odkrývá místa, kudy hráč chodí, ohlašuje objevené jeskyně a stavby, hlídá křížky
// a ukazuje, kam vede úkol. V editoru plní minimapu a přenáší pohled, kam se na ní klikne. Podle místa (přístav, hospoda) hlásí zvukům, jakou hudbu a kulisu pustit.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { getDecoration } from '../data/catalogs/decorations.js';
import { getBuilding, getMapSite, buildingCells, buildingCellKeys } from '../data/catalogs/buildings.js';
import { levelOfEntry } from '../data/maps/areaShape.js';
import { caveNameAt, caveNameIndex } from '../data/maps/caveNames.js';
import { regionGrid } from '../data/maps/regionCells.js';
import { REGIONS } from '../data/catalogs/regions.js';
import { worldToCellCoords, cellToWorld } from '../utils/gridMath.js';
import { MAP_FOUND_XP } from './sceneSettings.js';

const MAP_REVEAL_RADIUS = 8;
const MAP_DEBUG_SHOW_ALL = false;
const MAP_WATER_DEPTH = 0.05;
const MAP_MOUTH_REACH = 1.2;
const MAP_MOUTH_RISE = 1.5;
const MAP_BUILDING_REACH = 5;
const MAP_BUILDING_RISE = 3;
const MAP_SITE_GAP = 6;
const PLACE_NAME_REACH = 2;
const PLACE_NAME_SECONDS = 1;
const MAP_FOUND_TITLE = 'Objeveno';
const MAP_CAVE_NAME = 'Jeskyně';
const MAP_SIDES = [[1, 1, 0], [2, -1, 0], [4, 0, 1], [8, 0, -1]];
const COMPASS_GOAL_NEAR = 3;
const PLACE_SOUND_SECONDS = 0.5;

export default {
  updatePlaceSound(dt) {
    this.placeSoundClock = (this.placeSoundClock || 0) + dt;
    if (this.placeSoundClock < PLACE_SOUND_SECONDS) return;
    this.placeSoundClock = 0;
    this.audioSystem.setPlace(this.soundPlaceAt());
  },

  soundPlaceAt() {
    const root = this.playerSystem.root;
    if (!root || this.editor.active || (this.playerSystem.level || 0) !== 0) return null;
    const room = getBuilding(this.buildingSystem.shelterKeyAt(root.position));
    if (room && room.sound) return room.sound.place;
    const { cx, cz } = worldToCellCoords(root.position.x, root.position.z);
    for (const site of this.siteBoxes(this.mapLayout || {})) {
      const sound = site.group ? getMapSite(site.group).sound : null;
      if (!sound) continue;
      if (cx >= site.minCx - sound.reach && cx <= site.maxCx + sound.reach && cz >= site.minCz - sound.reach && cz <= site.maxCz + sound.reach) return sound.place;
    }
    return null;
  },

  prepareMap() {
    const picture = this.mapGrid();
    if (!picture) return false;
    const { minCx, maxCx, minCz, maxCz } = picture.bounds;
    this.exploration.setBounds(minCx, maxCx, minCz, maxCz);
    this.exploration.setRevealAll(MAP_DEBUG_SHOW_ALL);
    this.mapWindow.setTerrain(picture.grid, this.exploration.bounds);
    this.mapFogVersion = -1;
    return true;
  },

  mapGrid() {
    const surface = new Map();
    let minCx = Infinity;
    let maxCx = -Infinity;
    let minCz = Infinity;
    let maxCz = -Infinity;
    for (const entry of (this.mapLayout && this.mapLayout.floor) || []) {
      if (!entry || levelOfEntry(entry) !== 0) continue;
      surface.set(`${entry.cx},${entry.cz}`, entry);
      minCx = Math.min(minCx, entry.cx);
      maxCx = Math.max(maxCx, entry.cx);
      minCz = Math.min(minCz, entry.cz);
      maxCz = Math.max(maxCz, entry.cz);
    }
    if (!surface.size) return null;
    const width = maxCx - minCx + 1;
    const height = maxCz - minCz + 1;
    const kind = new Uint8Array(width * height);
    const lift = new Float32Array(width * height);
    const depth = new Float32Array(width * height);
    const hard = new Uint8Array(width * height);
    const palette = [null];
    const paletteIndex = new Map();
    for (let cz = minCz; cz <= maxCz; cz++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const at = (maxCz - cz) * width + (cx - minCx);
        const cell = surface.get(`${cx},${cz}`);
        const water = this.waterDepthAt(cellToWorld(cx), cellToWorld(cz));
        lift[at] = cell ? cell.liftY || 0 : -Infinity;
        depth[at] = cell ? water : Infinity;
        if (cell) hard[at] = MAP_SIDES.reduce((mask, [bit, dx, dz]) => (this.terrainSystem.hardEdgeAt(cx, cz, dx, dz) ? mask | bit : mask), 0);
        if (!cell || water > MAP_WATER_DEPTH) continue;
        if (!paletteIndex.has(cell.key)) {
          const def = getDecoration(cell.key);
          paletteIndex.set(cell.key, palette.length);
          palette.push((def && def.surface && def.surface.mapColor) || null);
        }
        kind[at] = paletteIndex.get(cell.key);
      }
    }
    return { grid: { width, height, kind, lift, depth, palette, hard }, bounds: { minCx, maxCx, minCz, maxCz } };
  },

  updateEditorMinimap() {
    const minimap = this.editor.minimap;
    if (!minimap.open || !this.camera) return;
    if (minimap.stale && !this.rebuildRunning) {
      const picture = this.mapGrid();
      if (picture) minimap.setTerrain(picture.grid, picture.bounds);
    }
    const root = this.playerSystem.root;
    const cell = cellToWorld(1);
    minimap.setView(this.editorViewCorners(), root ? { cx: root.position.x / cell, cz: root.position.z / cell } : null);
  },

  editorViewCorners() {
    const camera = this.camera;
    const center = this.cameraSystem.viewCenter();
    const cell = cellToWorld(1);
    const fx = -Math.cos(camera.alpha);
    const fz = -Math.sin(camera.alpha);
    const wide = camera.orthoRight;
    const deep = camera.orthoTop / Math.max(0.2, Math.cos(camera.beta));
    return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([along, across]) => ({
      cx: (center.x + fx * deep * along + fz * wide * across) / cell,
      cz: (center.z + fz * deep * along - fx * wide * across) / cell,
    }));
  },

  jumpEditorCamera(cx, cz) {
    const x = cellToWorld(cx);
    const z = cellToWorld(cz);
    this.cameraSystem.snapTo(x, z, this.terrainSystem.walkHeightAt(x, z));
  },

  lamplighterAt(station) {
    if (station.level < 0) return null;
    const { cx, cz } = worldToCellCoords(station.x, station.z);
    for (const site of this.siteBoxes(this.mapLayout || {})) {
      const plan = site.group ? getMapSite(site.group).lamplighter : null;
      if (!plan) continue;
      if (cx >= site.minCx - plan.reach && cx <= site.maxCx + plan.reach && cz >= site.minCz - plan.reach && cz <= site.maxCz + plan.reach) return plan;
    }
    return null;
  },

  mapSites() {
    const layout = this.mapLayout || {};
    const buildings = this.siteBoxes(layout);
    const indoors = buildingCellKeys(layout.buildings);
    const index = caveNameIndex(layout);
    const floorNames = layout.floorNames || {};
    const caveCells = new Set();
    for (const entry of layout.floor || []) {
      const level = entry ? levelOfEntry(entry) : 0;
      if (level !== 0) caveCells.add(`${level}|${entry.cx},${entry.cz}`);
    }
    const caveOf = (level, cx, cz) => {
      const named = caveNameAt(index, level, cx, cz);
      return named ? { name: named.name, id: `cave:${named.id}` } : { name: floorNames[level] || MAP_CAVE_NAME, id: `cave:${level}` };
    };
    const mouths = [];
    for (const link of this.navigation.connectorsOf() || []) {
      const ends = [link && link.from, link && link.to];
      const side = ends.find((end) => end && (end.level || 0) === 0);
      const below = ends.find((end) => end && (end.level || 0) !== 0);
      if (!side || !below) continue;
      const indoor = indoors.has(`${side.cx},${side.cz}`);
      const cave = caveOf(below.level, below.cx, below.cz);
      const near = mouths.find((mouth) => mouth.cave.id === cave.id && mouth.indoor === indoor && mouth.cells.some(([cx, cz]) => Math.abs(cx - side.cx) <= 1 && Math.abs(cz - side.cz) <= 1));
      if (near) near.cells.push([side.cx, side.cz]);
      else mouths.push({ level: below.level, indoor, cave, cells: [[side.cx, side.cz]] });
    }
    return { buildings, mouths, caveOf, caveCells };
  },

  siteBoxes(layout) {
    const buildings = [];
    for (const entry of layout.buildings || []) {
      const cells = buildingCells(entry);
      const def = getBuilding(entry.key);
      if (!cells.length || !def || !(def.mapSite || def.mapIcon)) continue;
      const xs = cells.map((cell) => cell[0]);
      const zs = cells.map((cell) => cell[1]);
      const box = { minCx: Math.min(...xs), maxCx: Math.max(...xs), minCz: Math.min(...zs), maxCz: Math.max(...zs) };
      const group = def.mapSite ? getMapSite(def.mapSite) : null;
      const gap = (site) => Math.max(site.minCx - box.maxCx, box.minCx - site.maxCx, site.minCz - box.maxCz, box.minCz - site.maxCz);
      const near = group && buildings.find((site) => site.group === def.mapSite && gap(site) <= MAP_SITE_GAP);
      if (near) {
        near.minCx = Math.min(near.minCx, box.minCx);
        near.maxCx = Math.max(near.maxCx, box.maxCx);
        near.minCz = Math.min(near.minCz, box.minCz);
        near.maxCz = Math.max(near.maxCz, box.maxCz);
        continue;
      }
      const shown = group || def;
      buildings.push({
        id: group ? `site:${def.mapSite}@${entry.cx},${entry.cz}` : `building:${entry.key}@${entry.cx},${entry.cz}`,
        key: entry.key,
        group: def.mapSite || null,
        label: shown.displayName,
        icon: shown.mapIcon,
        ...box,
      });
    }
    return buildings;
  },

  mouthFound(mouth) {
    return mouth.cells.some(([cx, cz]) => this.exploration.discovered(`mouth:${cx},${cz}`));
  },

  mapMarkers() {
    const layout = this.mapLayout || {};
    const { buildings, mouths } = this.mapSites();
    const markers = [];
    for (const site of buildings) {
      if (!this.exploration.revealAll && !this.exploration.discovered(site.id)) continue;
      markers.push({
        kind: 'building',
        icon: site.icon,
        cx: (site.minCx + site.maxCx) / 2,
        cz: (site.minCz + site.maxCz) / 2,
        width: site.maxCx - site.minCx + 1,
        depth: site.maxCz - site.minCz + 1,
        label: site.label,
      });
    }
    for (const entry of layout.decorations || []) {
      if (!entry || getDecoration(entry.key)?.kind !== 'campfire' || levelOfEntry(entry) !== 0) continue;
      if (this.exploration.isRevealed(entry.cx, entry.cz)) markers.push({ kind: 'campfire', cx: entry.cx, cz: entry.cz, label: 'Táborák' });
    }
    for (const mouth of mouths) {
      if (!this.exploration.revealAll && !this.mouthFound(mouth)) continue;
      const cx = mouth.cells.reduce((sum, cell) => sum + cell[0], 0) / mouth.cells.length;
      const cz = mouth.cells.reduce((sum, cell) => sum + cell[1], 0) / mouth.cells.length;
      markers.push({ kind: 'cave', cx, cz, label: `Vchod — ${mouth.cave.name}` });
    }
    markers.push(...this.heardMarkers());
    const goal = this.questGoal();
    if (goal) markers.push({ kind: 'quest', cx: goal.cx, cz: goal.cz, label: goal.label });
    for (const area of this.foeAreas()) markers.push({ kind: 'quest', ...area });
    return markers;
  },

  announceFound(label) {
    this.toasts.push({ caption: MAP_FOUND_TITLE, title: label, tone: 'place' });
    this.audioSystem.play('areaDiscover');
    this.log.add(`Objeveno: ${label} (+${MAP_FOUND_XP} zkušeností)`, 'gain');
    this.gainXp(MAP_FOUND_XP);
  },

  announceCave(cave) {
    if (this.exploration.discover(cave.id)) this.announceFound(cave.name);
  },

  discoverMouth(mouth) {
    for (const [cx, cz] of mouth.cells) this.exploration.discover(`mouth:${cx},${cz}`);
    this.announceCave(mouth.cave);
  },

  sameHeight(y, cx, cz, rise) {
    return Math.abs(y - this.terrainSystem.walkHeightAt(cellToWorld(cx), cellToWorld(cz), 0)) <= rise;
  },

  discoverNear({ buildings, mouths }, cx, cz, y) {
    for (const site of buildings) {
      const nx = Math.min(Math.max(cx, site.minCx), site.maxCx);
      const nz = Math.min(Math.max(cz, site.minCz), site.maxCz);
      if ((nx - cx) ** 2 + (nz - cz) ** 2 > MAP_BUILDING_REACH * MAP_BUILDING_REACH) continue;
      if (!this.sameHeight(y, nx, nz, MAP_BUILDING_RISE)) continue;
      if (!this.exploration.discover(site.id)) continue;
      this.announceFound(site.label);
      this.settleQuests();
    }
    for (const mouth of mouths) {
      if (mouth.indoor || this.mouthFound(mouth)) continue;
      const close = mouth.cells.some(([mx, mz]) => (mx - cx) ** 2 + (mz - cz) ** 2 <= MAP_MOUTH_REACH * MAP_MOUTH_REACH && this.sameHeight(y, mx, mz, MAP_MOUTH_RISE));
      if (close) this.discoverMouth(mouth);
    }
  },

  regionAt(cx, cz) {
    const regions = (this.mapLayout && this.mapLayout.regions) || null;
    if (regions !== this.regionSource) {
      this.regionSource = regions;
      this.regionCells = regionGrid(regions);
    }
    return this.regionCells ? this.regionCells.get(`${cx},${cz}`) || null : null;
  },

  placeNameAt({ buildings, caveOf, caveCells }, level, cx, cz, y) {
    if (level !== 0) return caveCells.has(`${level}|${cx},${cz}`) ? caveOf(level, cx, cz).name : null;
    let best = null;
    for (const site of buildings) {
      const nx = Math.min(Math.max(cx, site.minCx), site.maxCx);
      const nz = Math.min(Math.max(cz, site.minCz), site.maxCz);
      const away = Math.max(Math.abs(nx - cx), Math.abs(nz - cz));
      if (away > PLACE_NAME_REACH || (away && !this.sameHeight(y, nx, nz, MAP_BUILDING_RISE))) continue;
      if (!best || away < best.away) best = { away, label: site.label };
    }
    if (best) return best.label;
    const region = REGIONS[this.regionAt(cx, cz)];
    return region ? region.displayName : null;
  },

  tickPlaceName(tick) {
    if (this.editor.active || !this.placeName || this.placeName === this.placeNameShown) {
      this.placeNameClock = 0;
      return;
    }
    this.placeNameClock = (this.placeNameClock || 0) + tick;
    if (this.placeNameShown && this.placeNameClock < PLACE_NAME_SECONDS) return;
    this.placeNameShown = this.placeName;
    this.hud.setClockPlace(this.placeName);
  },

  discoverCave({ mouths, caveOf, caveCells }, level, cx, cz) {
    if (!caveCells.has(`${level}|${cx},${cz}`)) return;
    const cave = caveOf(level, cx, cz);
    for (const mouth of mouths) {
      if (mouth.indoor && mouth.cave.id === cave.id) this.discoverMouth(mouth);
    }
    this.announceCave(cave);
  },

  tickExploration() {
    const root = this.playerSystem.root;
    if (!this.loaded || this.editor.active || !root) return;
    const level = this.playerSystem.level || 0;
    const { cx, cz } = worldToCellCoords(root.position.x, root.position.z);
    const key = `${level}|${cx},${cz}|${Math.round(root.position.y)}`;
    if (key === this.mapRevealedAt) return;
    this.mapRevealedAt = key;
    const sites = this.mapSites();
    this.placeName = this.placeNameAt(sites, level, cx, cz, root.position.y) || this.placeName;
    if (level !== 0) {
      this.discoverCave(sites, level, cx, cz);
      return;
    }
    this.exploration.reveal(cx, cz, MAP_REVEAL_RADIUS);
    this.discoverNear(sites, cx, cz, root.position.y);
    this.reachQuestSpots(cx, cz);
  },

  refreshMapWindow() {
    const ex = this.exploration;
    if (this.mapFogVersion !== ex.version) {
      this.mapFogVersion = ex.version;
      this.mapWindow.setFog(ex.shownMask(), ex.width, ex.height);
      this.mapWindow.setMarkers(this.mapMarkers());
      this.mapWindow.setPins(ex.pins);
    }
    const root = this.playerSystem.root;
    if (root) this.mapWindow.setPlayer(root.position.x / cellToWorld(1), root.position.z / cellToWorld(1), this.playerSystem.facing || 0);
  },

  updateMapHud() {
    const camera = this.camera;
    this.compassBar.setVisible(!this.editor.active);
    if (camera) this.compassBar.setHeading(Math.atan2(-Math.cos(camera.alpha), -Math.sin(camera.alpha)));
    const root = this.playerSystem.root;
    this.compassBar.setGoals(root && this.loaded && !this.editor.active ? this.compassGoals(root.position) : []);
    if (this.mapWindow.open) this.refreshMapWindow();
    this.updateEditorMinimap();
  },

  compassGoals(position) {
    const goal = this.questGoal();
    const spots = this.nearestFoes(position).map((spot) => ({ ...spot, foe: true }));
    if (goal) spots.push({ dx: cellToWorld(goal.cx) - position.x, dz: cellToWorld(goal.cz) - position.z, foe: false });
    return spots
      .filter(({ dx, dz }) => Math.hypot(dx, dz) > COMPASS_GOAL_NEAR)
      .map(({ dx, dz, foe }) => ({ angle: Math.atan2(dx, dz), foe }));
  },

  islandPicture() {
    this.prepareMap();
    this.refreshMapWindow();
    return { sheet: this.mapWindow.sheet, bounds: this.mapWindow.bounds };
  },

  toggleMapWindow() {
    if (this.mapWindow.open) {
      this.mapWindow.close();
      return;
    }
    this.prepareMap();
    this.mapRevealedAt = null;
    this.tickExploration();
    this.mapWindow.show();
    this.refreshMapWindow();
    const root = this.playerSystem.root;
    if (root) this.mapWindow.centerOn(root.position.x / cellToWorld(1), root.position.z / cellToWorld(1));
    this.audioSystem.play('windowOpen');
    this.mapButton.setActive(true);
  },

  clickMapPin(cx, cz, reach) {
    const changed = this.exploration.removePinNear(cx, cz, reach) || this.exploration.addPin(cx, cz);
    if (!changed) return;
    this.audioSystem.play('itemDrop');
    this.refreshMapWindow();
  },
};
