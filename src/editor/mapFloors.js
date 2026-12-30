// Část řízení editoru: patra a jeskyně — výběr patra, začátek kopání u útesu, rám vchodu, značky a popisky.
// Patří k MapEditor (sdílí jeho this); do mapy zapisuje editorFloors.js.
import { formatMeters } from '../data/maps/layoutStore.js';
import { brushAboveGroundOnly } from '../data/catalogs/brushes.js';
import { NO_FLOOR_PICK_HEIGHT } from '../scenes/sceneSettings.js';
import { floorName } from './floorPanel.js';
import { MIN_CLEARANCE, nextDoorFrame } from './editorFloors.js';
import { CAVE_OPEN_STEP } from '../data/maps/areaShape.js';
import { CAVE_NAME_MAX } from '../data/maps/caveNames.js';
import { SIDES, MARK_COLORS } from './editorSettings.js';
import { ZONE } from './mapOverlays.js';
import { CELL_SIZE, cellKey, worldToCellCoords } from '../utils/gridMath.js';

const FRAME_NAMES = { stone: 'kamenný', dirt: 'hliněný' };
const NEAR_FLOOR_REACH = 12;
const GUIDE_FAR_ROCK = 8;
const GUIDE_BANDS = ['open', 'near', 'deep', 'far'];
const GUIDE_DIM = 0.5;
const GUIDE_POST_EVERY = 4;
const GUIDE_POST_MIN = 0.3;
const GUIDE_COLORS = { open: MARK_COLORS.door, near: MARK_COLORS.thin, deep: MARK_COLORS.guideDeep, far: MARK_COLORS.guideFar };

function guideBand(edge, y) {
  const low = Number.isFinite(edge.foot) ? edge.foot : edge.top;
  if (Math.abs(low - y) <= CAVE_OPEN_STEP) return 'open';
  if (y > low) return 'near';
  const rock = low - y;
  if (rock < MIN_CLEARANCE) return 'near';
  return rock < GUIDE_FAR_ROCK ? 'deep' : 'far';
}

function dim(color) {
  return color.map((part) => part * GUIDE_DIM);
}

function guidePosts(edges, y) {
  const corners = new Map();
  for (const edge of edges) {
    const axis = edge.dx ? 'z' : 'x';
    for (const side of [-1, 1]) {
      const px = edge.cx * 2 + edge.dx - edge.dz * side;
      const pz = edge.cz * 2 + edge.dz + edge.dx * side;
      const key = `${px},${pz}`;
      let corner = corners.get(key);
      if (!corner) {
        corner = { px, pz, axes: new Set(), top: -Infinity, band: guideBand(edge, y) };
        corners.set(key, corner);
      }
      corner.axes.add(axis);
      if (edge.top > corner.top) {
        corner.top = edge.top;
        corner.band = guideBand(edge, y);
      }
    }
  }
  const posts = Object.fromEntries(GUIDE_BANDS.map((band) => [band, []]));
  for (const corner of corners.values()) {
    const turns = corner.axes.size > 1;
    const spaced = (((corner.px - 1) / 2 + (corner.pz - 1) / 2) % GUIDE_POST_EVERY + GUIDE_POST_EVERY) % GUIDE_POST_EVERY === 0;
    if (!turns && !spaced) continue;
    if (Math.abs(corner.top - y) < GUIDE_POST_MIN) continue;
    posts[corner.band].push({ x: (corner.px * CELL_SIZE) / 2, z: (corner.pz * CELL_SIZE) / 2, from: y, to: corner.top });
  }
  return posts;
}

function rise(meters) {
  if (Math.abs(meters) < 0.01) return 've stejné výšce';
  return meters > 0 ? `o ${formatMeters(meters)} výš` : `o ${formatMeters(-meters)} níž`;
}

function guideText(edge, y) {
  if (!Number.isFinite(edge.foot)) return `břeh ostrova: povrch ${formatMeters(edge.top)} (${rise(edge.top - y)})`;
  return `útes na povrchu: pata ${formatMeters(edge.foot)} (${rise(edge.foot - y)}), vršek ${formatMeters(edge.top)}`;
}

function guideSpan(cave) {
  if (Math.abs(cave.top - cave.bottom) < 0.01) return formatMeters(cave.bottom);
  return `${formatMeters(cave.bottom)} až ${formatMeters(cave.top)}`;
}

function frameLabel(style, autoStyle) {
  if (!style && autoStyle === 'coastal') return 'podle jeskyně (pobřežní skála)';
  if (!style) return `podle útesu (${FRAME_NAMES[autoStyle] || autoStyle})`;
  return FRAME_NAMES[style] || style;
}

export default {
  floorPlane(x, z, picking = false) {
    if (!this.mode.active || !this.mode.undergroundView) return null;
    const level = this.mode.floorLevel;
    const navigation = this.s.navigation;
    if (navigation.isWalkableAt(x, z, level)) return this.s.terrainSystem.heightAt(x, z, level);
    return this.nearestFloorHeight(x, z, level, picking);
  },

  nearestFloorHeight(x, z, level, picking) {
    const { layout } = this.mode;
    if (this.nearFloors?.layout !== layout || this.nearFloors.level !== level) {
      const lava = this.s.terrainSystem.lava.pool;
      const lifts = new Map(this.mode.floorEntries(level).map((entry) => [cellKey(entry.cx, entry.cz),
        entry.chasm && lava?.level === level ? lava.top : entry.liftY || 0]));
      this.nearFloors = { layout, level, lifts, found: new Map() };
    }
    const { lifts, found } = this.nearFloors;
    const { cx, cz } = worldToCellCoords(x, z);
    const id = cellKey(cx, cz);
    if (picking && lifts.size) return lifts.get(id) ?? NO_FLOOR_PICK_HEIGHT;
    if (!found.has(id)) {
      let best = Infinity;
      let height = this.mode.floorHeight;
      for (let reach = 0; reach <= NEAR_FLOOR_REACH && reach <= best; reach += 1) {
        for (let dx = -reach; dx <= reach; dx += 1) {
          for (let dz = -reach; dz <= reach; dz += Math.abs(dx) === reach ? 1 : Math.max(1, reach * 2)) {
            const lift = lifts.get(cellKey(cx + dx, cz + dz));
            const distance = Math.hypot(dx, dz);
            if (lift === undefined || distance >= best) continue;
            best = distance;
            height = lift;
          }
        }
      }
      found.set(id, height);
    }
    return found.get(id);
  },

  floorView() {
    return this.mode.floorView();
  },

  syncFloorView() {
    this.nearFloors = null;
    const underground = this.mode.active && this.mode.undergroundView;
    this.s.revealSystem.setEditorMap(underground ? this.mode.floorViewMap() : null);
    this.s.gridSystem.setOverlaysOnTop(underground);
    this.showFloorGuides(underground && this.guidesShown);
    this.syncLootMarks();
    this.refreshBrushMarks();
    this.refreshCreatureMarks();
    this.showFloorEdges(this.mode.getAreaSelection());
    if (this.mode.active) this.hud.setFloors(this.mode.floorList(), this.mode.floorLevel, this.guidesShown);
    const below = this.mode.floorLevel < 0;
    this.hud.setUnderground(below);
    if (below && brushAboveGroundOnly(this.mode.brushKey)) this.mode.setBrush(null);
    if (this.mode.active && this.mode.mode === 'floors') {
      this.refreshFloorPanel();
      this.refreshZoneOverlay();
    }
  },

  showFloorGuides(on) {
    this.surfaceGuides = null;
    if (!on) {
      this.s.gridSystem.clearGuides();
      this.guideLabels.clear();
      return;
    }
    const y = this.mode.floorHeight;
    const guides = this.mode.floorGuides();
    const bands = Object.fromEntries(GUIDE_BANDS.map((band) => [band, []]));
    this.surfaceGuides = new Map();
    for (const edge of [...guides.coast, ...guides.cliffs]) {
      bands[guideBand(edge, y)].push(edge);
      for (const key of [cellKey(edge.cx, edge.cz), cellKey(edge.cx + edge.dx, edge.cz + edge.dz)]) {
        if (!this.surfaceGuides.has(key)) this.surfaceGuides.set(key, []);
        this.surfaceGuides.get(key).push(edge);
      }
    }
    const posts = guidePosts([...guides.coast, ...guides.cliffs], y);
    this.s.gridSystem.showGuides([
      ...GUIDE_BANDS.map((band) => ({ edges: bands[band], color: dim(GUIDE_COLORS[band]), y })),
      ...GUIDE_BANDS.map((band) => ({ edges: bands[band], color: GUIDE_COLORS[band], y: (edge) => edge.top, posts: posts[band] })),
      { edges: guides.caves.flatMap((cave) => cave.outline), color: MARK_COLORS.guideCave, y },
    ]);
    const names = (this.mode.layout && this.mode.layout.floorNames) || {};
    this.guideLabels.show(guides.caves.map((cave) => ({
      x: cave.label.cx * CELL_SIZE,
      y,
      z: cave.label.cz * CELL_SIZE,
      dir: 'guide',
      text: `${floorName(cave.level, names[cave.level])} · ${guideSpan(cave)}`,
    })));
  },

  selectFloor(level) {
    this.mode.selectFloor(level);
    this.mode.clearDraft();
    this.syncFloorView();
    this.announceBrushFloor();
    this.s.handleHover(this.s.hoverCell);
  },

  stepFloorHeight(delta) {
    this.mode.stepFloorHeight(delta);
    this.syncFloorView();
    this.showAreaPreview(this.mode.getAreaSelection());
    this.s.handleHover(this.s.hoverCell);
  },

  currentFloorReport() {
    return this.mode.floorReport(this.s.terrainSystem.movementConnectors);
  },

  floorPanelView() {
    const selection = this.mode.getAreaSelection();
    return {
      floors: this.mode.floorList(),
      level: this.mode.floorLevel,
      guidesShown: this.guidesShown,
      tool: this.mode.areaTool,
      surface: this.mode.areaSurface,
      height: this.mode.floorHeight,
      clearance: this.mode.floorClearance,
      count: selection ? selection.cells.length : 0,
      undoEnabled: this.mode.canUndo,
      report: this.mode.undergroundFloor ? this.currentFloorReport() : null,
      edgeCounts: this.floorEdgeCounts,
      caveTarget: this.mode.caveTarget,
    };
  },

  refreshFloorPanel() {
    this.floorPanel.update(this.floorPanelView());
  },

  showFloorMarks() {
    if (!this.mode.undergroundFloor) {
      this.s.gridSystem.clearZones();
      return;
    }
    const report = this.currentFloorReport();
    this.floorMarksReport = report;
    this.s.gridSystem.showZones([
      { cells: report.doors, color: ZONE.door, glow: ZONE.door, alpha: 0.6, lift: 0.06 },
      { cells: [...report.low, ...report.pierced, ...report.steep], color: ZONE.problem, glow: ZONE.problem, alpha: 0.45, lift: 0.05 },
    ], (cx, cz) => this.s.cellSurfaceAt(cx, cz));
  },

  showFloorEdges(selection) {
    const preview = this.mode.floorEdgePreview(selection);
    this.floorEdgeCounts = { door: preview.door.length, thin: preview.thin.length, pierced: preview.pierced.length };
    const edges = [
      ...preview.door.map((edge) => ({ ...edge, color: MARK_COLORS.door })),
      ...preview.thin.map((edge) => ({ ...edge, color: MARK_COLORS.thin })),
    ];
    for (const cell of preview.pierced) {
      for (const [dx, dz] of SIDES) edges.push({ ...cell, dx, dz, color: MARK_COLORS.problem });
    }
    this.s.gridSystem.showEdges(edges);
  },

  askFloorName(floor) {
    this.s.dialog.ask({
      title: 'Přejmenovat patro',
      text: 'Prázdné pole vrátí původní název. Název se uloží s mapou.',
      input: { value: floor.name || '', placeholder: floorName(floor.level), maxLength: 32 },
      confirmLabel: 'Uložit',
      onConfirm: (name) => {
        this.mode.renameFloor(floor.level, name);
        this.syncFloorView();
        this.refreshUndoButton();
        this.refreshFloorPanel();
      },
    });
  },

  askCaveName(cell) {
    const level = this.mode.floorLevel;
    const dug = this.mode.floorEntries(level).some((entry) => entry.cx === cell.cx && entry.cz === cell.cz);
    if (!dug) {
      this.hud.setReadout('Klikni na vykopanou jeskyni v tomhle patře');
      return;
    }
    this.s.dialog.ask({
      title: 'Pojmenovat jeskyni',
      text: 'Jméno platí pro celou souvislou jeskyni v tomhle patře, nebo jen pro její část, pokud už má vlastní jméno. Hráč ho uvidí na mapě a v oznámení Objeveno. Prázdné pole jméno smaže.',
      input: { value: this.mode.caveNameOf(level, cell.cx, cell.cz) || '', placeholder: this.caveFloorLabel(level), maxLength: CAVE_NAME_MAX },
      confirmLabel: 'Uložit',
      onConfirm: (name) => {
        if (!this.mode.renameCave(level, cell.cx, cell.cz, name)) return;
        this.refreshUndoButton();
        this.refreshFloorPanel();
        this.markDirty();
        const text = String(name || '').trim();
        this.hud.setReadout(text ? `Jeskyně se jmenuje „${text}“` : 'Jméno jeskyně smazáno');
      },
    });
  },

  showCaveStart(plan) {
    if (!plan) {
      this.s.gridSystem.showEdges([]);
      this.s.tooltipPanel.show('Povrch', 'Najeď na stěnu útesu a klikni — začneš kopat jeskyni');
      return;
    }
    const door = this.doorAtPlan(plan);
    const color = door ? MARK_COLORS.door : plan.missing ? MARK_COLORS.problem : plan.overlap ? MARK_COLORS.thin : MARK_COLORS.door;
    this.s.gridSystem.showEdges([{ cx: plan.cx, cz: plan.cz, dx: plan.dx, dz: plan.dz, y: plan.floor, color }]);
    if (door) {
      const next = frameLabel(nextDoorFrame(door.frameStyle), door.autoStyle);
      this.s.tooltipPanel.show('Vchod do jeskyně', `Rám: ${frameLabel(door.frameStyle, door.autoStyle)} · klikni → ${next}`);
      return;
    }
    if (plan.missing) {
      this.s.tooltipPanel.show('Sem jeskyně nepůjde', `Útes je moc nízký, chybí ${formatMeters(plan.missing)}`);
      return;
    }
    const where = this.caveFloorLabel(plan.level);
    const warning = plan.overlap ? ` · pozor: v patře ${where} tu už jeskyně je, nová se s ní spojí` : '';
    this.s.tooltipPanel.show('Vykopat jeskyni', `Klikni · vchod ve výšce ${formatMeters(plan.floor)} · ${where}${warning}`);
  },

  caveFloorLabel(level) {
    const names = this.mode.getMap().floorNames || {};
    return floorName(level, names[level]);
  },

  doorAtPlan(plan) {
    if (!plan) return null;
    return this.s.terrainSystem.caveDoors().find((door) => (
      door.cx === plan.cx && door.cz === plan.cz && door.dx === plan.dx && door.dz === plan.dz
    )) || null;
  },

  startCave(cell) {
    const plan = this.mode.caveStartAt(cell);
    if (!plan) {
      this.hud.setReadout('Klikni na stěnu útesu, tam začne vchod do jeskyně');
      return;
    }
    const door = this.doorAtPlan(plan);
    if (door) {
      const next = this.mode.cycleDoorFrame(door);
      if (next === undefined) return;
      this.refreshUndoButton();
      this.hud.setReadout(`Rám vchodu: ${frameLabel(next, door.autoStyle)}`);
      this.s.handleHover(this.s.hoverCell);
      return;
    }
    if (plan.missing) {
      this.hud.setReadout(`Útes je moc nízký, chybí ${formatMeters(plan.missing)}`);
      return;
    }
    this.mode.beginCave(plan);
    this.syncFloorView();
    const joined = plan.overlap ? ' · napojí se na jeskyni, která tu v patře už je' : '';
    this.hud.setReadout(`${this.caveFloorLabel(plan.level)}: táhni výběr do skály a potvrď Aplikovat${joined}`);
  },

  showFloorHoverReadout(cell) {
    this.hud.setCursorValue(null);
    if (!this.mode.undergroundView) {
      this.showCaveStart(this.mode.caveStartAt(cell));
      return;
    }
    if (this.mode.mode !== 'zone' && this.mode.areaTool === 'name') {
      const level = this.mode.floorLevel;
      const dug = this.mode.floorEntries(level).some((entry) => entry.cx === cell.cx && entry.cz === cell.cz);
      const name = dug ? this.mode.caveNameOf(level, cell.cx, cell.cz) : null;
      this.s.tooltipPanel.show(dug ? (name || 'Jeskyně bez jména') : 'Tady jeskyně není', dug ? `Klikni a napiš jméno · bez jména se použije „${this.caveFloorLabel(level)}“` : `${cell.cx}, ${cell.cz}`);
      return;
    }
    const zone = this.mode.mode === 'zone';
    const state = zone ? 'kreslím předměty' : (this.mode.areaTool === 'erase' ? 'zasypávám' : 'kopu');
    const report = zone ? null : this.floorMarksReport;
    const has = (list) => Boolean(report) && list.some(([cx, cz]) => cx === cell.cx && cz === cell.cz);
    let mark = '';
    if (report && has(report.doors)) mark = ' · vchod';
    else if (report && has(report.pierced)) mark = ' · strop prorazil povrch';
    else if (report && has(report.low)) mark = ' · nízký strop';
    else if (report && has(report.steep)) mark = ' · příliš strmé';
    const dug = this.mode.floorEntries(this.mode.floorLevel).find((entry) => entry.cx === cell.cx && entry.cz === cell.cz);
    const floorText = dug ? `podlaha ${formatMeters(dug.liftY || 0)}` : `nová podlaha ${formatMeters(this.mode.floorHeight)}`;
    const guide = this.surfaceGuideAt(cell);
    this.s.tooltipPanel.show(`Patro — ${state}`, `${cell.cx}, ${cell.cz} · ${floorText}${mark}${guide ? ` · ${guideText(guide, this.mode.floorHeight)}` : ''}`);
  },

  surfaceGuideAt(cell) {
    const edges = this.surfaceGuides ? this.surfaceGuides.get(cellKey(cell.cx, cell.cz)) : null;
    if (!edges) return null;
    const y = this.mode.floorHeight;
    const lowOf = (edge) => (Number.isFinite(edge.foot) ? edge.foot : edge.top);
    return edges.reduce((best, edge) => (Math.abs(lowOf(edge) - y) < Math.abs(lowOf(best) - y) ? edge : best));
  },
};
