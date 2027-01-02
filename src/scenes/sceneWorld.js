// Část herní scény: stavba světa po částech, načtení mapy a přestavby po úpravě v editoru.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { whenModelsIdle, preloadModel, loadModel, releaseFrame } from '../utils/assetLoader.js';
import { decorationModelUrl } from '../utils/decoTemplate.js';
import { grassModelUrls } from '../data/catalogs/grass.js';
import { getMap } from '../data/catalogs/maps.js';
import { mapFileFromLayout, layoutFromMapFile, isMapFile, MAP_VERSION, quantizeMapFileHeights, defaultSpawn } from '../data/catalogs/mapFile.js';
import { describeWorld, stagePieces } from '../data/catalogs/worldStages.js';
import { loadingLine } from '../data/catalogs/loadingLines.js';
import { PAINT_TERRAIN, PAINT_DECORATIONS, PAINT_CREATURES, PAINT_FISH, PAINT_SMALL_ANIMALS, PAINT_WATER_PLANTS, PAINT_ALL } from '../data/catalogs/brushes.js';
import { getDecoration } from '../data/catalogs/decorations.js';
import { fillLakes } from '../utils/lakeFill.js';
import { riverCells, riverFalls } from '../utils/riverPlan.js';
import { CELL_SIZE, cellKey, cellToWorldCoords, worldToCellCoords } from '../utils/gridMath.js';
import { nestSpots } from '../utils/nestGuard.js';
import { levelOfEntry } from '../data/maps/areaShape.js';
import { addCaveHearth } from '../effects/caveHearth.js';
import { spreadCells } from '../systems/terrain/terrainChange.js';

const BUNDLED_MAPS = import.meta.glob('../data/maps/*/map.json', { query: '?url', import: 'default', eager: true });
const WORLD_BATCH = 30;
const WORLD_BATCH_BULK = 1500;
const STAGE_LEAD_FRAMES = 2;
const MODEL_LANES = 4;
const LOAD_RETRIES = 2;
const VIEW_WARMUP_MS = 2500;
const WATER_REACH = 2;
const BOULDER_CLEAR = 1.5;
const BOULDER_DOOR_CLEAR = 4;
const BOULDER_MIN_CLIFF = 1;
const REBUILD_HEIGHTS = 'heights';
const RESEAT_DECORATIONS = 'reseat';
const REBUILD_LABELS = [
  { part: PAINT_TERRAIN, label: 'terén' },
  { part: REBUILD_HEIGHTS, label: 'výšky' },
  { part: PAINT_DECORATIONS, label: 'dekorace' },
  { part: RESEAT_DECORATIONS, label: 'dekorace' },
  { part: PAINT_CREATURES, label: 'tvory' },
  { part: PAINT_FISH, label: 'ryby' },
  { part: PAINT_SMALL_ANIMALS, label: 'drobná zvířata' },
  { part: PAINT_WATER_PLANTS, label: 'lekníny' },
];

export default {
  buildWorld(stages) {
    if (stages.length) return this.buildWorldStages(stages);
    return this.buildWorldAtOnce();
  },

  async buildWorldAtOnce() {
    this.loader.openStage('Stavím svět');
    this.loader.stageTotal(this.decoSystem.blocksPlaced());
    await this.decoSystem.settle();
    this.decoSystem.finishStages();
    this.gatherSystem.syncFromDeco();
    this.loader.stageProgress(this.decoSystem.blocksPlaced());
    this.loader.endStage();
    this.loader.endWorld();
  },

  async waitForWorld() {
    for (let i = 0; i < 3000; i += 1) {
      if (this.loader.allDone) break;
      await whenModelsIdle();
      await releaseFrame();
    }
    this.gatherSystem.syncFromDeco();
    this.prepareMap();
    await this.warmWorldViews();
    this.loader.finish();
  },

  async warmWorldViews() {
    const root = this.playerSystem.root;
    if (!root || document.hidden) return;
    const start = this.cameraSystem.target.clone();
    let entrance = null;
    let nearest = this.viewCircle().radius * 2;
    if (this.playerSystem.level === 0) {
      for (const door of this.caveDoorsAround()) {
        const { x, z } = cellToWorldCoords(door.cx, door.cz);
        const distance = Math.hypot(start.x - x, start.z - z);
        if (distance >= nearest || door.sunk) continue;
        nearest = distance;
        entrance = { x, z, y: door.floor };
      }
    }
    if (entrance) {
      try {
        this.cameraSystem.snapTo(entrance.x, entrance.z, entrance.y);
        this.warmingCave = this.cameraSystem.target;
        await this.warmVisibleView();
      } finally {
        this.warmingCave = null;
        this.cameraSystem.snapTo(start.x, start.z, start.y);
      }
    }
    await this.warmVisibleView();
  },

  async warmVisibleView() {
    const view = this.viewCircle();
    this.decoSystem.updateView(view);
    this.cliffDressSystem.updateView(view);
    this.caveDressSystem.updateView(view);
    this.boulderDressSystem.updateView(view);
    this.cliffVineSystem.updateView(view);
    this.floraSystem.updateView(view);
    let quietFrames = 0;
    const compiling = this.engine.onBeforeShaderCompilationObservable.add(() => { quietFrames = 0; });
    await new Promise(resolve => {
      const finish = () => {
        clearTimeout(timeout);
        this.s.onAfterRenderObservable.remove(rendered);
        this.engine.onBeforeShaderCompilationObservable.remove(compiling);
        resolve();
      };
      const timeout = setTimeout(finish, VIEW_WARMUP_MS);
      const rendered = this.s.onAfterRenderObservable.add(() => {
        if (this.engine.programsPending) quietFrames = 0;
        if (++quietFrames >= 4 || document.hidden) finish();
      });
    });
  },

  refreshTerrain() {
    this.floatingNumbers.clear();
    this.bodyCache = null;
    for (const step of this.terrainSystem.createSteps(this.mapKey, this.mapFile) || []) this.timed(step.kind, () => step.run());
    this.editor.mode.assignRealCells(this.terrainSystem.realCells);
    this.navigation.resetArea();
    this.creatureSystem.clearPathCache();
    this.timed('shadows', () => this.refreshShadowCasters());
    this.timed('water', () => this.renderWater(this.terrainSystem.change));
  },

  waterKeeps(change, mark) {
    if (!change || change.shape || mark !== this.waterMark) return false;
    const sea = Number.isFinite(this.mapLayout.waterLevel) ? this.mapLayout.waterLevel : -Infinity;
    if (change.lowestBefore < sea) return false;
    const bodies = this.waterBodies().cells;
    for (const id of spreadCells(change.near, WATER_REACH)) {
      const [cx, cz] = id.split(',').map(Number);
      if (bodies.has(cellKey(cx, cz)) || !this.terrainSystem.floorKeyAt(cx, cz)) return false;
      if (this.terrainSystem.heightAtCell(cx, cz) < sea) return false;
    }
    return true;
  },

  timed(label, run) {
    const start = performance.now();
    const result = run();
    console.info(`[terén] ${label}: ${((performance.now() - start) / 1000).toFixed(2)} s`);
    return result;
  },

  async setupTerrain() {
    this.bodyCache = null;
    const floor = this.mapFile?.floor || [];
    await Promise.all([this.caveDressSystem.loadCaveDetails(floor), this.terrainSystem.loadCoastalPillar(floor)]);
    const steps = this.terrainSystem.createSteps(this.mapKey, this.mapFile) || [];
    this.loader.beginTerrain(steps.length + 1);
    for (const step of steps) {
      await this.terrainStep(step.kind, () => step.run());
    }
    if (steps.length && this.terrainSystem.surfaces.length) this.s.clearColor = this.mapColor(this.mapKey, 'sky');
    this.editor.mode.assignRealCells(this.terrainSystem.realCells);
    this.navigation.resetArea();
    this.creatureSystem.clearPathCache();
    await this.terrainStep('water', () => this.renderWater());
    this.loader.endTerrain();
  },

  async terrainStep(kind, run) {
    this.loader.terrainLabel(loadingLine(kind, 'terrain'));
    await this.announceStage();
    this.timed(kind, run);
    this.loader.terrainProgress();
  },

  wireDecoReady() {
    this.gatherSystem.clear();
    this.decoSystem.onDecoReady = (anchor, node, def, entry) => this.onDecoPlaced(anchor, node, def, entry);
  },

  onDecoPlaced(anchor, node, def, entry) {
    const underWater = this.underWaterLevel(anchor.position);
    for (const child of node.getChildMeshes()) {
      if (def.cliffSurface && child.material?.name === def.cliffSurface) {
        child.material = this.terrainSystem.caveFrameMaterial('stone', child.material);
      }
      child.isPickable = false;
      if (def.castsShadow && !underWater && !child.metadata?.castsNoShadow) this.addShadowCaster(child, anchor.parent);
    }
    this.decoHighlight.add(entry, node, def);
    this.gatherSystem.ensureEntry(anchor);
    this.campfireSystem.add(entry, def, anchor);
    if (entry.key === 'campfire' && levelOfEntry(entry) < 0) {
      addCaveHearth(anchor, def.flame, (x, z) => this.terrainSystem.heightAt(x, z, entry.level));
    }
    this.stationSystem.add(anchor, node, def, entry);
    this.signpostSystem.add(anchor, node, def, entry);
    const pieceId = [entry.key, entry.cx, entry.cz, entry.deck || '', entry.offsetX || 0, entry.offsetZ || 0].join('|');
    if (def.seating) this.seatPieces.set(node, { seating: def.seating, level: levelOfEntry(entry), id: pieceId });
    this.lootSystem.add(entry, def, node, anchor.position);
    if (def.loot) this.syncLootHighlights();
    if (def.bedding) {
      const mark = this.gridSystem.addBedMark(node, def.bedding);
      mark.setEnabled(this.editor.active);
      this.bedPieces.set(node, { bedding: def.bedding, level: levelOfEntry(entry), id: pieceId, mark });
    }
  },

  showBedMarks(on) {
    for (const piece of this.bedPieces.values()) piece.mark.setEnabled(on);
  },

  underWaterLevel(position) {
    const { cx, cz } = worldToCellCoords(position.x, position.z);
    const level = this.waterLevelAtCell(cx, cz);
    return level !== null && position.y < level;
  },

  waterBodies() {
    const terrain = this.terrainSystem;
    if (!terrain.field || !terrain.groundCells) return { list: [], cells: new Map(), falls: [] };
    if (!this.bodyCache) {
      const layout = this.mapLayout || {};
      const present = new Set(terrain.groundCells.map(([cx, cz]) => cellKey(cx, cz)));
      const riverKeys = this.riverCellKeys(present);
      const lakes = fillLakes(layout.lakes, present, (cx, cz) => terrain.heightAtCell(cx, cz), riverKeys);
      const list = lakes.list.map((lake) => ({
        kind: 'lake',
        index: lake.index,
        cells: lake.cells.map(([cx, cz]) => ({ cx, cz, level: lake.level })),
      }));
      const cells = new Map();
      for (const body of list) for (const cell of body.cells) cells.set(cellKey(cell.cx, cell.cz), { kind: body.kind, level: cell.level });
      for (const [index, river] of (layout.rivers || []).entries()) {
        const own = riverCells(river, present).filter((cell) => !cells.has(cellKey(cell.cx, cell.cz)));
        if (!own.length) continue;
        for (const cell of own) cells.set(cellKey(cell.cx, cell.cz), { kind: 'river', level: cell.level });
        list.push({ kind: 'river', index, cells: own });
      }
      const falls = (layout.rivers || []).flatMap((river) => riverFalls(river));
      this.bodyCache = { list, cells, falls };
    }
    return this.bodyCache;
  },

  refreshBoulders() {
    const water = this.waterSystem;
    const hulls = this.buildingSystem.waterRocks();
    const seaDepthAt = (x, z) => {
      if (water.isDryLand(x, z) || water.bodyAt(x, z) || this.buildingSystem.keepsClear(x, z, BOULDER_CLEAR)) return null;
      if (hulls.some(([hullX, hullZ]) => Math.hypot(hullX - x, hullZ - z) < BOULDER_CLEAR)) return null;
      return water.level - this.terrainSystem.heightAt(x, z);
    };
    const clear = [...this.waterBodies().falls, ...this.terrainSystem.caveDoors()]
      .map(({ cx, cz, dx, dz }) => [(cx + dx / 2) * CELL_SIZE, (cz + dz / 2) * CELL_SIZE]);
    const awayFromDoors = (x, z) => clear.every(([doorX, doorZ]) => Math.hypot(x - doorX, z - doorZ) > BOULDER_DOOR_CLEAR);
    const hasSea = Number.isFinite(water.level) && Boolean(water.isDryLand);
    const faces = !hasSea ? [] : this.terrainSystem.cliffFaces().filter((face) => (
      !face.lintel && face.foot < water.level && face.top > water.level + BOULDER_MIN_CLIFF
      && awayFromDoors(face.x, face.z)));
    const shallows = hasSea ? {
      cells: this.terrainSystem.groundCells,
      depthAt: (x, z) => (awayFromDoors(x, z) ? seaDepthAt(x, z) : null),
      seaDirAt: (x, z) => {
        const { x: dirX, z: dirZ } = water.waveDirAt(x, z);
        const length = Math.hypot(dirX, dirZ) || 1;
        return { x: dirX / length, z: dirZ / length };
      },
    } : null;
    water.setBoulders(this.boulderDressSystem.createBoulders(faces, water.level, seaDepthAt,
      (style, mossy, source) => this.terrainSystem.cliffDressMaterial(style, mossy, source), shallows));
  },

  waterfallCells() {
    const cells = new Set();
    for (const fall of this.waterBodies().falls) {
      const half = Math.floor((fall.width - 1) / 2);
      for (let step = -half; step <= half; step += 1) {
        const cx = fall.cx - fall.dz * step;
        const cz = fall.cz + fall.dx * step;
        cells.add(`${cx},${cz}`);
        cells.add(`${cx + fall.dx},${cz + fall.dz}`);
      }
    }
    return cells;
  },

  riverCellKeys(present) {
    const keys = new Set();
    for (const river of (this.mapLayout && this.mapLayout.rivers) || []) {
      for (const cell of riverCells(river, present)) keys.add(cellKey(cell.cx, cell.cz));
    }
    return keys;
  },

  refreshWaterBodies() {
    this.bodyCache = null;
    this.renderHeights();
  },

  waterBodyAtCell(cx, cz) {
    return this.waterBodies().cells.get(cellKey(cx, cz)) || null;
  },

  waterLevelAtCell(cx, cz) {
    const body = this.waterBodyAtCell(cx, cz);
    if (body) return body.level;
    const sea = this.mapLayout ? this.mapLayout.waterLevel : null;
    return Number.isFinite(sea) ? sea : null;
  },

  async buildWorldStages(stages) {
    const layout = this.mapFile || {};
    let models = null;
    for (const stage of stages) {
      const entries = stagePieces(layout, stage);
      if (!entries.length) continue;
      const blocks = this.stageBlocks(entries);
      if (blocks <= 0) continue;
      this.loader.openStage(stage.label);
      this.loader.stageTotal(blocks);
      await this.announceStage();
      models = await this.loadStageModels(entries, models);
      await this.placeStage(stage, entries);
      this.loader.endStage();
      this.loader.logPhase(`Etapa ${stage.kind} (${entries.length} kusů)`);
    }
    this.decoSystem.finishStages();
    this.loader.endWorld();
  },

  async announceStage() {
    for (let i = 0; i < STAGE_LEAD_FRAMES; i += 1) await releaseFrame();
  },

  async loadStageModels(entries, cache) {
    const known = cache || new Map();
    const missing = [];
    for (const entry of entries) {
      if (known.has(entry.key) || !this.decoSystem.hasModel(entry.key)) continue;
      known.set(entry.key, null);
      if (!decorationModelUrl(getDecoration(entry.key))) continue;
      missing.push(entry.key);
    }
    if (!missing.length) return known;
    let done = 0;
    const total = missing.length;
    this.loader.note(`Připravuji 0 z ${total} modelů`);
    const queue = missing.map((key) => ({ key, left: LOAD_RETRIES }));
    const worker = async () => {
      while (queue.length) {
        const item = queue.shift();
        const root = await preloadModel(this.s, decorationModelUrl(getDecoration(item.key)));
        if (root) {
          known.set(item.key, root);
          done += 1;
        } else if (item.left > 1) {
          item.left -= 1;
          queue.push(item);
        } else {
          done += 1;
        }
        this.loader.note(`Připravuji ${done} z ${total} modelů`);
        await releaseFrame();
      }
    };
    const lanes = [];
    for (let i = 0; i < MODEL_LANES && i < total; i += 1) lanes.push(worker());
    await Promise.all(lanes);
    await releaseFrame();
    return known;
  },

  stageBlocks(entries) {
    let total = 0;
    for (const entry of entries) total += this.decoSystem.blockCount(entry);
    return total;
  },

  sectionFor(kind) {
    if (kind === 'path') return 'path';
    if (kind === 'floor' || kind === 'ground') return kind;
    return 'deco';
  },

  stageHasModels(entries) {
    for (const entry of entries) {
      if (this.decoSystem.hasModel(entry.key)) return true;
    }
    return false;
  },

  async placeStage(stage, entries) {
    const section = this.sectionFor(stage.kind);
    const batch = this.stageHasModels(entries) ? WORLD_BATCH : WORLD_BATCH_BULK;
    let cleared = 0;
    let blocks = 0;
    for (const entry of entries) {
      blocks += this.decoSystem.blockCount(entry);
      this.decoSystem.placePiece(entry, section);
      cleared += 1;
      if (cleared >= batch) {
        await this.flushPlaced(blocks);
        cleared = 0;
        blocks = 0;
      }
    }
    if (cleared > 0) await this.flushPlaced(blocks);
  },

  async flushPlaced(blocks) {
    await this.decoSystem.settle();
    await releaseFrame();
    this.loader.stageProgress(blocks);
  },

  setupDecorations() {
    this.gatherSystem.syncFromDeco();
    this.campfireSystem.sync(this.mapFile.decorations || []);
    this.stationSystem.sync();
    this.signpostSystem.sync();
    this.lootSystem.sync(this.mapFile.decorations || []);

    this.editor.connect();
  },

  renderMapLayout(parts) {
    const list = Array.isArray(parts) ? parts : PAINT_ALL;
    if (!this.rebuildParts) this.rebuildParts = new Set();
    for (const part of list) this.rebuildParts.add(part);
    this.rebuildPending = true;
    if (this.rebuildRunning) return;
    this.runMapRebuild();
  },

  async runMapRebuild() {
    if (this.rebuildRunning) return;
    this.rebuildRunning = true;
    try {
      while (this.rebuildPending) {
        this.rebuildPending = false;
        const parts = this.takeRebuildParts();
        if (parts.size) {
          this.showRebuildBusy(parts);
          await this.nextFrame();
        }
        await this.rebuildWorld(parts);
      }
    } catch (error) {
      console.error('[debug] rebuildDecorations ERROR:', error);
      this.reportRebuildError(error);
    } finally {
      this.rebuildRunning = false;
      this.hideRebuildBusy();
      if (this.rebuildPending) this.runMapRebuild();
    }
  },

  takeRebuildParts() {
    const parts = this.rebuildParts || new Set(PAINT_ALL);
    this.rebuildParts = null;
    return parts;
  },

  nextFrame() {
    if (document.hidden) return Promise.resolve();
    return new Promise((resolve) => requestAnimationFrame(() => resolve()));
  },

  async rebuildWorld(parts) {
    const start = performance.now();
    await this.rebuildWorldParts(parts);
    this.editor.minimap.markStale();
    this.editor.refreshBrushMarks(true);
    console.info(`[terén] Aplikovat celkem: ${((performance.now() - start) / 1000).toFixed(2)} s`);
  },

  async rebuildWorldParts(parts) {
    this.adoptEditorMap();
    this.markMapDirty();
    const terrain = parts.has(PAINT_TERRAIN);
    const heightsOnly = !terrain && parts.has(REBUILD_HEIGHTS);
    if (terrain) {
      this.gatherSystem.clear();
      this.refreshTerrain();
      await this.terrainSystem.whenReady();
    }
    if (heightsOnly) {
      this.refreshTerrain();
      await this.terrainSystem.whenReady();
    }
    const change = terrain || heightsOnly ? this.terrainSystem.change : null;
    const decorations = parts.has(PAINT_DECORATIONS);
    const reseat = !decorations && (heightsOnly || parts.has(RESEAT_DECORATIONS));
    if (this.decorShaping && (decorations || reseat)) {
      this.decorStale = decorations || this.decorStale === 'full' ? 'full' : 'reseat';
      if (terrain || heightsOnly) this.refreshVines();
    } else if (decorations) await this.rebuildDecorations(change);
    else if (reseat) this.timed('reseat', () => this.reseatDecorations(change));
    else if (terrain) this.refreshVines();
    if (parts.has(PAINT_CREATURES)) {
      await this.refreshCreatures();
      this.handleHover(this.hoverCell);
    }
    if (!terrain && parts.has(PAINT_FISH)) this.refreshFish();
    if (!terrain && (decorations || parts.has(PAINT_SMALL_ANIMALS))) this.refreshSmallAnimals();
    if (parts.has(PAINT_WATER_PLANTS)) this.waterSystem.refreshPlants();
    if (!this.decorShaping && this.decorHidden) this.hideDecor(false);
  },

  setDecorShaping(on) {
    const next = on === true;
    if (next === Boolean(this.decorShaping)) return;
    this.decorShaping = next;
    if (next) {
      this.hideDecor(true);
      return;
    }
    const stale = this.decorStale;
    this.decorStale = null;
    if (stale) this.renderMapLayout([stale === 'full' ? PAINT_DECORATIONS : RESEAT_DECORATIONS]);
    else this.hideDecor(false);
  },

  hideDecor(hidden) {
    this.decorHidden = hidden;
    this.decoSystem.setHidden(hidden);
    this.applyGrassVisibility();
  },

  showRebuildBusy(parts) {
    if (!this.editor.active) return;
    const labels = REBUILD_LABELS.filter((entry) => parts.has(entry.part)).map((entry) => entry.label);
    this.editor.hud.setBusy(labels.length ? `Přepočítávám: ${labels.join(' · ')}` : 'Přepočítávám mapu…');
  },

  hideRebuildBusy() {
    if (this.rebuildRunning || this.editorWarming) return;
    this.editor.hud.setBusy(null);
  },

  renderHeights() {
    this.renderMapLayout([REBUILD_HEIGHTS]);
  },

  gatherFireflies() {
    const flies = this.buildingSystem.life.filter((spot) => spot.kind === 'firefly').map((spot) => spot.points[0]);
    this.fireflySpots = [...flies, ...this.swampFlies];
  },

  buildBuildings(change = null) {
    const layout = this.mapFile || {};
    if (!change && this.buildingGround === this.terrainSystem.groundCells && this.buildingSystem.untouchedBy(layout, [])) return false;
    if (!change || !this.buildingSystem.untouchedBy(layout, change.near)) {
      this.buildingSystem.build(layout);
      this.placeLife.build(this.buildingSystem.life);
      this.gatherFireflies();
    }
    this.buildLadders();
    this.waterSystem.setRocks(this.buildingSystem.waterRocks(), this.buildingSystem.waterRockEdges());
    this.refreshBoulders();
    this.waveSpray.build(this.waterSystem);
    this.cliffVineSystem.hideGroups(this.buildingSystem.hiddenGroups());
    this.fireLights.refreshCasters();
    this.refreshVines();
    this.buildingGround = this.terrainSystem.groundCells;
    return true;
  },

  reseatDecorations(change = null) {
    const layout = this.mapFile || {};
    this.decoSystem.beginHeights(layout, getMap(this.mapKey).colors);
    this.buildBuildings(change);
    this.decoSystem.reseatHeights();
    this.floraSystem.reseatHeights(change && change.near);
    this.campfireSystem.reseatHeights((entry) => this.decoSystem.entryHeight(entry), layout.decorations);
    this.gatherSystem.syncFromDeco();
    this.syncFelling();
    this.syncHarvest();
    this.refreshShadowCasters();
    this.handleHover(this.hoverCell);
    this.reportRebuild();
  },

  async rebuildDecorations(change = null) {
    const layout = this.mapFile || {};
    const stages = describeWorld(layout);
    let models = null;
    const old = this.decoSystem.beginSync(layout, getMap(this.mapKey).colors);
    if (!old) this.decoHighlight.clear();
    this.decoSystem.buildPath();
    const rebuildDecks = this.buildBuildings(change);
    for (const stage of stages) {
      const section = this.sectionFor(stage.kind);
      const entries = stagePieces(layout, stage).filter((entry) => !this.decoSystem.keepPiece(entry, section, old, rebuildDecks));
      if (!entries.length) continue;
      models = await this.loadStageModels(entries, models);
      await this.placeStage(stage, entries);
    }
    for (const anchor of this.decoSystem.leftovers(old)) {
      const entry = anchor.metadata.entry;
      this.decoHighlight.remove(entry.cx, entry.cz, anchor);
    }
    this.decoSystem.finishSync(old);
    this.decoSystem.finishStages();
    this.finishRebuild();
    this.creatureSystem.setNests(nestSpots(this.mapLayout));
  },

  grassLook() {
    const map = getMap(this.mapKey);
    return {
      shade: this.terrainSystem.grassShade(map),
      ground: this.terrainSystem.groundCells,
    };
  },

  async loadGrassModels() {
    if (!this.grassTemplates) this.grassTemplates = new Map();
    const list = [];
    for (const item of grassModelUrls()) {
      let template = this.grassTemplates.get(item.url);
      if (!template) {
        template = await loadModel(this.s, item.url);
        if (template) this.grassTemplates.set(item.url, template);
      }
      if (template) list.push({ species: item.species, template });
    }
    return list;
  },

  rebuildGrass() {
    return this.withBusy('Přepočítávám trávu…', async () => {
      this.grassModelList = await this.loadGrassModels();
      this.floraSystem.create(this.decoSystem, this.options.grass, () => this.viewCircle(), this.grassModelList, this.grassLook());
      this.sowAnchoredGrass();
      this.floraSystem.updateView(this.viewCircle());
      this.refreshReflectionExclusions();
    });
  },

  async withBusy(text, work) {
    this.busyNotice.show(text);
    try {
      await this.nextFrame();
      await this.nextFrame();
      await work();
    } finally {
      this.busyNotice.hide();
    }
  },

  finishRebuild() {
    this.floraSystem.create(this.decoSystem, this.options.grass, () => this.viewCircle(), this.grassModelList, this.grassLook());
    this.sowAnchoredGrass();
    this.floraSystem.updateView(this.viewCircle());
    this.refreshReflectionExclusions();
    this.gatherSystem.syncFromDeco();
    this.syncFelling();
    this.syncHarvest();
    this.campfireSystem.sync((this.mapFile || {}).decorations || []);
    this.stationSystem.sync();
    this.signpostSystem.sync();
    this.lootSystem.sync((this.mapFile || {}).decorations || []);
    this.refreshShadowCasters();
    this.refreshDeckDecorations();
    this.handleHover(this.hoverCell);
    this.reportRebuild();
  },

  reportRebuildError(error) {
    const reason = error && error.message ? error.message : 'neznámá chyba';
    console.error('[mapa] Skládání světa selhalo:', error);
    this.editor.hud.setReadout(`Mapu se nepodařilo postavit — ${reason}`);
  },

  reportRebuild() {
    const broken = this.decoSystem.brokenCount || 0;
    const placed = this.decoSystem.placedCount();
    if (!this.editor.active) return;
    if (broken === 0) {
      this.editor.hud.setReadout(`Aplikováno — postaveno ${placed} objektů.`);
      return;
    }
    const label = broken === 1 ? '1 objekt se nepostavil' : `${broken} objektů se nepostavilo`;
    this.editor.hud.setReadout(`Aplikováno ${placed} objektů, ale ${label} — chybí model.`);
  },

  readMapFile() {
    if (!import.meta.env.DEV) return fetch(BUNDLED_MAPS[`../data/maps/${this.mapKey}/map.json`]);
    return fetch(`/_map/${encodeURIComponent(this.mapKey)}`, {
      method: 'POST',
      headers: { 'X-Map-Read': '1', 'Cache-Control': 'no-store' },
      cache: 'no-store',
    });
  },

  async loadMapFile() {
    try {
      const response = await this.readMapFile();
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const file = await response.json();
      if (!isMapFile(file)) throw new Error('neplatný tvar souboru');
      return file;
    } catch (error) {
      console.warn(`[mapa] Mapu ${this.mapKey} nejde přečíst ze souboru — ${error.message}`);
      return { version: MAP_VERSION, mapKey: this.mapKey, seed: getMap(this.mapKey).seed, spawn: defaultSpawn(), floor: [], path: [], decorations: [] };
    }
  },

  buildMapLayout(mapFile) {
    quantizeMapFileHeights(mapFile);
    this.mapFile = mapFile;
    this.mapLayout = layoutFromMapFile(mapFile, getMap(this.mapKey).seed);
    this.editor.useLayout(this.mapLayout);
    this.playerSystem.spawnCell = this.mapLayout.spawn;
    return this.mapFile;
  },

  adoptEditorMap() {
    const layout = this.editor.getMap();
    if (!layout) return;
    this.mapLayout = layout;
    this.mapFile = mapFileFromLayout(this.mapKey, layout) || this.mapFile;
    this.lootSystem.adopt(this.mapFile.decorations);
  },
};
