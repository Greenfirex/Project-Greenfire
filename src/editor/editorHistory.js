// Část editoru: historie úprav pro tlačítko Zpět — co se v mapě změnilo a jak to vrátit.
// Patří k EditorMode (sdílí jeho this); jen ho dělí, aby hlavní soubor zůstal přehledný.
import { PAINT_ALL } from '../data/catalogs/brushes.js';
import { cellKey } from '../utils/gridMath.js';
import { ENTRY_LAYERS } from '../data/maps/areaShape.js';
import { regionsOf } from '../data/maps/regionCells.js';
import { defaultSpawn } from '../data/catalogs/mapFile.js';
import { toWorld, parseCell } from './editorSettings.js';

const HISTORY_LIMIT = 100;

export default {
  pushHistory(parts) {
    if (!this.layout) return;
    if (this.history.length >= HISTORY_LIMIT) this.history.shift();
    this.history.push({ world: toWorld(this.layout), parts: parts || PAINT_ALL });
    this.pendingHistory = this.history.length - 1;
  },

  commitHistory() {
    const index = this.pendingHistory;
    if (index === null) return;
    this.pendingHistory = null;
    const entry = this.history[index];
    if (!entry || !entry.world) return;
    entry.patch = this.historyPatch(entry.world);
    delete entry.world;
  },

  historyPatch(before) {
    const changes = new Map();
    for (const layer of ENTRY_LAYERS) {
      const previous = before[layer] || [];
      const current = this.layout[layer] || [];
      if (previous.length === current.length && JSON.stringify(previous) === JSON.stringify(current)) continue;
      const was = this.cellEntries(previous);
      const now = this.cellEntries(current);
      for (const key of new Set([...was.keys(), ...now.keys()])) {
        const first = was.get(key) || [];
        if (JSON.stringify(first) === JSON.stringify(now.get(key) || [])) continue;
        if (!changes.has(key)) changes.set(key, { ...parseCell(key), entries: {} });
        changes.get(key).entries[layer] = first;
      }
    }
    const patch = { cells: [...changes.values()] };
    const wasSpawn = before.spawn && Number.isFinite(before.spawn.cx) ? { cx: before.spawn.cx, cz: before.spawn.cz } : null;
    const nowSpawn = this.spawnCell();
    if (!wasSpawn || !nowSpawn || wasSpawn.cx !== nowSpawn.cx || wasSpawn.cz !== nowSpawn.cz) patch.spawn = wasSpawn;
    const wasBridges = (before.bridges || []).map((entry) => ({ ...entry }));
    const nowBridges = this.layout.bridges || [];
    if (JSON.stringify(wasBridges) !== JSON.stringify(nowBridges)) patch.bridges = wasBridges;
    const wasBuildings = JSON.parse(JSON.stringify(before.buildings || []));
    if (JSON.stringify(wasBuildings) !== JSON.stringify(this.layout.buildings || [])) patch.buildings = wasBuildings;
    const wasConnectors = JSON.parse(JSON.stringify(before.connectors || []));
    if (JSON.stringify(wasConnectors) !== JSON.stringify(this.layout.connectors || [])) patch.connectors = wasConnectors;
    const wasWater = Number.isFinite(before.waterLevel) ? before.waterLevel : null;
    const nowWater = this.layout && Number.isFinite(this.layout.waterLevel) ? this.layout.waterLevel : null;
    if (wasWater !== nowWater) patch.waterLevel = wasWater;
    const wasLakes = (before.lakes || []).map((lake) => ({ ...lake }));
    if (JSON.stringify(wasLakes) !== JSON.stringify(this.layout.lakes || [])) patch.lakes = wasLakes;
    const wasRivers = JSON.parse(JSON.stringify(before.rivers || []));
    if (JSON.stringify(wasRivers) !== JSON.stringify(this.layout.rivers || [])) patch.rivers = wasRivers;
    const wasNames = { ...(before.floorNames || {}) };
    if (JSON.stringify(wasNames) !== JSON.stringify(this.layout.floorNames || {})) patch.floorNames = wasNames;
    const wasCaves = (before.caveNames || []).map((item) => ({ ...item }));
    if (JSON.stringify(wasCaves) !== JSON.stringify(this.layout.caveNames || [])) patch.caveNames = wasCaves;
    if (JSON.stringify(before.regions || {}) !== JSON.stringify(this.layout.regions || {})) patch.regions = regionsOf(before.regions);
    return patch;
  },

  cellEntries(entries) {
    const map = new Map();
    for (const entry of entries) {
      if (!entry || !Number.isFinite(entry.cx) || !Number.isFinite(entry.cz)) continue;
      const key = cellKey(entry.cx, entry.cz);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(entry);
    }
    return map;
  },

  applyHistoryPatch(patch) {
    if (!patch) return;
    for (const layer of ENTRY_LAYERS) {
      const replaced = new Set();
      const restored = [];
      for (const cell of patch.cells || []) {
        if (!(layer in cell.entries)) continue;
        replaced.add(cellKey(cell.cx, cell.cz));
        for (const entry of cell.entries[layer]) restored.push({ ...entry });
      }
      if (!replaced.size) continue;
      const kept = (this.layout[layer] || []).filter(entry => !entry || !replaced.has(cellKey(entry.cx, entry.cz)));
      this.layout[layer] = kept.concat(restored);
    }
    if ('bridges' in patch) this.layout.bridges = patch.bridges.map((entry) => ({ ...entry }));
    if ('buildings' in patch) this.layout.buildings = JSON.parse(JSON.stringify(patch.buildings));
    if ('connectors' in patch) this.layout.connectors = JSON.parse(JSON.stringify(patch.connectors));
    if ('spawn' in patch) this.layout.spawn = patch.spawn ? { ...patch.spawn } : defaultSpawn();
    if ('waterLevel' in patch) {
      if (patch.waterLevel === null) delete this.layout.waterLevel;
      else this.layout.waterLevel = patch.waterLevel;
    }
    if ('lakes' in patch) this.layout.lakes = patch.lakes.map((lake) => ({ ...lake }));
    if ('rivers' in patch) this.layout.rivers = JSON.parse(JSON.stringify(patch.rivers));
    if ('floorNames' in patch) this.layout.floorNames = { ...patch.floorNames };
    if ('caveNames' in patch) this.layout.caveNames = patch.caveNames.map((item) => ({ ...item }));
    if ('regions' in patch) this.layout.regions = regionsOf(patch.regions);
  },

  undo() {
    this.cancelHeightDraft();
    this.resetDraftDrag();
    this.resetJoin();
    this.resetBridge();
    if (this.draft) {
      this.draft.cells.clear();
      if (this.onDraftChange) this.onDraftChange(this.draft);
    }
    if (!this.history.length) return false;
    const step = this.history.pop();
    this.pendingHistory = null;
    if (step.patch) this.applyHistoryPatch(step.patch);
    else this.restoreLayout(step.world);
    this.repaint(step.parts);
    return true;
  },
};
