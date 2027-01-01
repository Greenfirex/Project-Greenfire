// Stavby ve světě — z mapy a katalogu staveb postaví kamennou základnu, zarostlé ruiny, lodní vrak, chýši z listí, přístřešek z plachty nebo podlahu na kůlech, stěny z klád s otvory,
// patro s místností a pavlačí, mezipatro se žebříkem, střechu, terasu se schody a pirátské věci, a místa, kde stavbu
// porůstá tráva a liány. Stavba se skládá v neotočené poloze kolem svého středu
// a celá se pak otočí podle mapy. Zná výšku podlah, po kterých se chodí, a stěny se zábradlím,
// které postavu zastaví, a dveře, které jdou otevřít. Skládá se ve vrstvách (přízemí, patro, střecha); když je postava uvnitř,
// vrstvy nad ní plynule zmizí.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Material } from '@babylonjs/core/Materials/material';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CELL_SIZE, cellKey, worldToCellCoords } from '../../utils/gridMath.js';
import { getBuilding, buildingSize } from '../../data/catalogs/buildings.js';
import { createRng, seedFor } from '../../utils/rng.js';
import { agePaint } from '../../utils/agePaint.js';
import { missesBody } from '../../utils/bodyClearance.js';
import { logEndTexture } from '../../utils/logEndTexture.js';
import { createBuffer, meshFromBuffer, pushLog, pushLogEnd, insideOutline } from '../../utils/buildingGeometry.js';
import buildingFloorParts from './buildingFloor.js';
import buildingWallsParts from './buildingWalls.js';
import buildingPorchParts from './buildingPorch.js';
import buildingUpperParts from './buildingUpper.js';
import buildingLoftParts from './buildingLoft.js';
import buildingPropsParts from './buildingProps.js';
import buildingRoofParts from './buildingRoof.js';
import buildingGrowthParts from './buildingGrowth.js';
import buildingDoorsParts from './buildingDoors.js';
import buildingFurnitureParts from './buildingFurniture.js';
import buildingPirateParts from './buildingPirate.js';
import buildingBaseParts from './buildingBase.js';
import buildingHullParts from './buildingHull.js';
import buildingHullDeckParts from './buildingHullDeck.js';
import buildingHullTrimParts from './buildingHullTrim.js';
import buildingHullCabinParts from './buildingHullCabin.js';
import buildingHullWearParts from './buildingHullWear.js';
import buildingRuinsParts from './buildingRuins.js';
import buildingRuinWallsParts from './buildingRuinWalls.js';
import buildingHutParts from './buildingHut.js';
import buildingTotemsParts from './buildingTotems.js';
import buildingBoardwalkParts from './buildingBoardwalk.js';
import { buildVillageHome } from './buildingVillageHome.js';
import { buildTreeHouse } from './buildingTreeHouse.js';
import { buildPyramid } from './buildingPyramid.js';
import { buildCrypt } from './buildingCrypt.js';
import { buildSecretPassage } from './buildingSecretPassage.js';
import { buildLeanTo } from './buildingLeanTo.js';
import { buildShack } from './buildingShack.js';
import { buildTower, towerShaft } from './buildingTower.js';
import buildingLifeParts from './buildingLife.js';

const GROUND_SAMPLE = 0.5;
const GROUND_INSET = 0.3;
const WALK_MARGIN = 0.05;
const STEP_UP = 0.7;
const LAYERS = ['lower', 'upper', 'roof'];
const LAYER_FADE_SECONDS = 0.4;
const LOWER_FEET_BELOW_UPPER = 1;
const ROOM_FEET_BELOW_UPPER = 0.5;
const ROOM_BOX_BELOW = 0.3;
const ROOM_BOX_ABOVE = 0.2;
const ENTRY_SLACK = 0.5;
const DOORWAY_STEP = 0.25;
const WALL_GAP_REACH = 2;
const VIEW_BLOCK_MIN = 0.6;

function worldBounds(world, boxes, margin) {
  const bounds = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  for (const { x0, x1, z0, z1 } of boxes) {
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) {
      const point = Vector3.TransformCoordinates(new Vector3(x, 0, z), world);
      bounds.x0 = Math.min(bounds.x0, point.x - margin);
      bounds.x1 = Math.max(bounds.x1, point.x + margin);
      bounds.z0 = Math.min(bounds.z0, point.z - margin);
      bounds.z1 = Math.max(bounds.z1, point.z + margin);
    }
  }
  return bounds;
}

function blockBox(block) {
  const slide = block.door ? block.to - block.from : 0;
  const half = Math.max(0, block.half);
  const along = [block.from - slide, block.to + slide];
  const across = [block.at - half, block.at + half];
  const [[x0, x1], [z0, z1]] = block.alongX ? [along, across] : [across, along];
  return { x0, x1, z0, z1 };
}

function outsideBounds(bounds, x, z) {
  return x < bounds.x0 || x > bounds.x1 || z < bounds.z0 || z > bounds.z1;
}

function missesLine(bounds, from, to) {
  return Math.max(from.x, to.x) < bounds.x0 || Math.min(from.x, to.x) > bounds.x1 || Math.max(from.z, to.z) < bounds.z0 || Math.min(from.z, to.z) > bounds.z1;
}

function floorBetween(rect, a, b) {
  if ((a.y > rect.y) === (b.y > rect.y)) return false;
  const t = (rect.y - a.y) / (b.y - a.y);
  const x = a.x + (b.x - a.x) * t;
  const z = a.z + (b.z - a.z) * t;
  return x >= rect.x0 && x <= rect.x1 && z >= rect.z0 && z <= rect.z1;
}

export default class BuildingSystem {

  constructor(scene) {
    this.s = scene;
    this.meshes = [];
    this.roots = [];
    this.anchors = [];
    this.grass = [];
    this.rocks = [];
    this.rockEdges = [];
    this.decks = [];
    this.doors = [];
    this.swings = [];
    this.flags = [];
    this.furnitureLights = [];
    this.life = [];
    this.openDoors = new Set();
    this.shutDoors = new Set();
    this.unbarred = new Set();
    this.hovered = null;
    this.doorShutLead = 0;
    this.onDoorShut = null;
    this.materials = new Map();
    this.floorKeys = new Map();
    this.groundHeightAt = null;
    this.seaLevel = null;
    this.groundCells = new Set();
    this.builtFrom = null;
    this.onMesh = null;
  }

  clear() {
    for (const root of this.roots) root.dispose(false, false);
    this.roots = [];
    this.meshes = [];
    this.anchors = [];
    this.grass = [];
    this.rocks = [];
    this.rockEdges = [];
    this.decks = [];
    this.doors = [];
    this.swings = [];
    this.flags = [];
    this.furnitureLights = [];
    this.life = [];
    this.hovered = null;
    this.floorKeys.clear();
  }

  build(layout) {
    this.clear();
    this.groundCells.clear();
    this.builtFrom = this.sourceMark(layout);
    this.seaLevel = layout ? layout.waterLevel : null;
    const entries = (layout && layout.buildings) || [];
    const walks = (entry) => Boolean(getBuilding(entry.key) && getBuilding(entry.key).boardwalk);
    for (const entry of entries.filter((entry) => !walks(entry))) {
      this.buildOne(entry);
    }
    for (const entry of entries.filter(walks)) {
      this.buildOne(entry);
      for (const deck of entry.decks || []) {
        if (!deck.home) continue;
        const [x0, z0, x1, z1] = deck.area;
        if (Math.min(x1 - x0, z1 - z0) >= 4.5) this.buildOne(entry, deck);
      }
    }
  }

  sourceMark(layout) {
    return JSON.stringify([(layout && layout.buildings) || [], layout ? layout.waterLevel : null]);
  }

  untouchedBy(layout, cells) {
    if (this.builtFrom !== this.sourceMark(layout)) return false;
    for (const id of cells) if (this.groundCells.has(id)) return false;
    return true;
  }

  groundUnder(x, z) {
    const { cx, cz } = worldToCellCoords(x, z);
    this.groundCells.add(`${cx},${cz}`);
    return this.groundHeightAt(x, z);
  }

  insideAt(x, z) {
    for (const deck of this.decks) {
      const p = Vector3.TransformCoordinates(new Vector3(x, 0, z), deck.inverse);
      if (insideOutline(deck.outline, p.x, p.z)) return true;
    }
    return false;
  }

  doorway(deck) {
    const at = (z) => Vector3.TransformCoordinates(new Vector3(0, 0, z), deck.world);
    const { inside, outside, wall = outside } = deck.exit;
    const steps = Math.floor((outside - wall) / DOORWAY_STEP);
    return { inside: at(inside), outside: Array.from({ length: steps + 1 }, (_, step) => at(outside - step * DOORWAY_STEP)) };
  }

  exitToward(x, z, toX, toZ) {
    for (const deck of this.decks) {
      if (!deck.exit) continue;
      const p = Vector3.TransformCoordinates(new Vector3(x, 0, z), deck.inverse);
      if (!insideOutline(deck.outline, p.x, p.z)) continue;
      const goal = Vector3.TransformCoordinates(new Vector3(toX, 0, toZ), deck.inverse);
      const { inside, half, wall = Infinity } = deck.exit;
      if (Math.hypot(p.x, p.z) > wall || (insideOutline(deck.outline, goal.x, goal.z) && Math.hypot(goal.x, goal.z) <= wall)) return null;
      const atDoor = p.z >= inside - half && Math.abs(p.x) <= half;
      const points = this.doorway(deck);
      return { outside: points.outside, inside: atDoor ? null : points.inside };
    }
    return null;
  }

  entryToward(x, z, toX, toZ) {
    for (const deck of this.decks) {
      if (!deck.exit) continue;
      const goal = Vector3.TransformCoordinates(new Vector3(toX, 0, toZ), deck.inverse);
      if (!insideOutline(deck.outline, goal.x, goal.z)) continue;
      const p = Vector3.TransformCoordinates(new Vector3(x, 0, z), deck.inverse);
      const { inside, outside, half, wall = Infinity } = deck.exit;
      if (Math.hypot(goal.x, goal.z) > wall) return null;
      const atDoor = Math.hypot(p.x, p.z - outside) <= ENTRY_SLACK;
      const indoors = insideOutline(deck.outline, p.x, p.z);
      if (indoors && p.z <= inside + half) return null;
      const points = this.doorway(deck);
      return {
        outside: atDoor || (indoors && Math.abs(p.x) <= half * 2) ? null : points.outside,
        inside: atDoor || indoors ? points.inside : null,
      };
    }
    return null;
  }

  hutSpots() {
    const spots = [];
    for (const deck of this.decks) {
      if (!deck.exit) continue;
      const at = (x, z) => Vector3.TransformCoordinates(new Vector3(x, 0, z), deck.world);
      const out = Vector3.TransformNormal(new Vector3(0, 0, 1), deck.world);
      const facing = Math.atan2(out.x, out.z);
      const door = at(0, deck.exit.outside);
      spots.push({ kind: 'door', key: `${deck.name}|door`, x: door.x, z: door.z, facing: facing + Math.PI });
      deck.beds.forEach((bed, index) => {
        const point = at(bed.x, bed.z);
        const along = Vector3.TransformNormal(new Vector3(Math.cos(bed.yaw), 0, Math.sin(bed.yaw)), deck.world);
        spots.push({ kind: 'bed', key: `${deck.name}|bed${index}`, x: point.x, z: point.z, facing: Math.atan2(along.x, along.z) });
      });
    }
    return spots;
  }

  counterSpots() {
    return this.decks.flatMap((deck) => deck.counters.map((counter, index) => {
      const at = Vector3.TransformCoordinates(new Vector3(counter.at[0], 0, counter.at[1]), deck.world);
      const hands = Vector3.TransformCoordinates(new Vector3(counter.hands[0], counter.height, counter.hands[1]), deck.world);
      const look = Vector3.TransformNormal(new Vector3(counter.face[0], 0, counter.face[1]), deck.world);
      return { kind: 'counter', key: `${deck.name}|counter${index}`, x: at.x, y: at.y, z: at.z, facing: Math.atan2(look.x, look.z), hands };
    }));
  }

  nearCell(x, z) {
    const cx = Math.round(x / CELL_SIZE);
    const cz = Math.round(z / CELL_SIZE);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        if (this.floorKeys.has(cellKey(cx + dx, cz + dz))) return true;
      }
    }
    return false;
  }

  floorKeyAt(cx, cz) {
    return this.floorKeys.get(cellKey(cx, cz)) || null;
  }

  walkHeightAt(x, z, fromY = Infinity) {
    const reach = fromY + STEP_UP;
    let best = null;
    for (const deck of this.decks) {
      if (outsideBounds(deck.walkBounds, x, z)) continue;
      const p = Vector3.TransformCoordinates(new Vector3(x, 0, z), deck.inverse);
      for (const rect of deck.rects) {
        if (p.x < rect.x0 - WALK_MARGIN || p.x > rect.x1 + WALK_MARGIN || p.z < rect.z0 - WALK_MARGIN || p.z > rect.z1 + WALK_MARGIN) continue;
        const y = deck.top + rect.y;
        if (y <= reach && (best === null || y > best)) best = y;
      }
    }
    return best;
  }

  deckAt(x, z, storey = null) {
    let best = null;
    for (const deck of this.decks) {
      const p = Vector3.TransformCoordinates(new Vector3(x, 0, z), deck.inverse);
      const upperFrom = Number.isFinite(deck.upperTop) ? deck.upperTop - ROOM_FEET_BELOW_UPPER : Infinity;
      for (const rect of deck.rects) {
        if (p.x < rect.x0 || p.x > rect.x1 || p.z < rect.z0 || p.z > rect.z1) continue;
        const level = rect.storey || (rect.y >= upperFrom ? 'upper' : 'lower');
        if (storey === 'lower' && level === 'upper') continue;
        const [sx, sz] = rect.plane || [0, 0];
        const y = deck.top + rect.y + sx * (p.x - (rect.x0 + rect.x1) / 2) + sz * (p.z - (rect.z0 + rect.z1) / 2);
        const up = rect.plane ? Vector3.TransformNormal(new Vector3(-sx, 1, -sz), deck.world).normalize() : null;
        if (!best || y > best.y) best = { y, storey: level, deck, up };
      }
    }
    return best;
  }

  deckOnRay(origin, direction, storey = null, cutAway = null) {
    if (direction.y > -1e-4) return null;
    let best = null;
    for (const deck of this.decks) {
      const upperFrom = Number.isFinite(deck.upperTop) ? deck.upperTop - ROOM_FEET_BELOW_UPPER : Infinity;
      for (const rect of deck.rects) {
        const level = rect.storey || (rect.y >= upperFrom ? 'upper' : 'lower');
        if (storey === 'lower' && level === 'upper') continue;
        if (deck.parts[level] && deck.parts[level].shown < 0.5) continue;
        const y = deck.top + rect.y;
        const t = (y - origin.y) / direction.y;
        if (t <= 0 || (best && t >= best.t)) continue;
        const x = origin.x + direction.x * t;
        const z = origin.z + direction.z * t;
        const p = Vector3.TransformCoordinates(new Vector3(x, 0, z), deck.inverse);
        if (p.x < rect.x0 || p.x > rect.x1 || p.z < rect.z0 || p.z > rect.z1) continue;
        if (cutAway && cutAway(x, y, z)) continue;
        best = { t, x, y, z, storey: level };
      }
    }
    return best;
  }

  storeyShownAt(x, z, storey) {
    const found = this.deckAt(x, z);
    const part = found ? found.deck.parts[storey] : null;
    return !part || part.shown >= 0.5;
  }

  updateInside(dt, position, eye, storey = null) {
    const step = Math.max(0, dt) / LAYER_FADE_SECONDS;
    let flipped = false;
    for (const deck of this.decks) {
      const hide = this.partsToHide(deck, position, eye, storey);
      for (const [key, part] of Object.entries(deck.parts)) {
        const target = hide.has(key) ? 0 : 1;
        if (part.shown === target) continue;
        const wasShown = part.shown >= 0.5;
        part.shown = target > part.shown ? Math.min(1, part.shown + step) : Math.max(0, part.shown - step);
        for (const mesh of part.meshes) this.showMesh(mesh);
        if ((part.shown >= 0.5) !== wasShown) flipped = true;
      }
    }
    return flipped ? this.hiddenGroups() : null;
  }

  storeyInside(deck, position) {
    if (!position) return null;
    const p = Vector3.TransformCoordinates(new Vector3(position.x, 0, position.z), deck.inverse);
    const feet = position.y - deck.top;
    const upper = deck.upperTop;
    const room = deck.room;
    if (insideOutline(deck.outline, p.x, p.z) && (!Number.isFinite(upper) || feet < upper - LOWER_FEET_BELOW_UPPER)) return 'lower';
    if (room && feet > upper - ROOM_FEET_BELOW_UPPER && p.x > room.x0 && p.x < room.x1 && p.z > room.z0 && p.z < room.z1) return 'upper';
    return null;
  }

  hammockNear(position, reach) {
    for (const deck of this.decks) {
      if (!deck.hammocks.length) continue;
      const storey = this.storeyInside(deck, position);
      const p = Vector3.TransformCoordinates(new Vector3(position.x, 0, position.z), deck.inverse);
      const near = deck.hammocks.find((hammock) => hammock.storey === storey
        && Math.hypot(p.x - Math.max(hammock.from, Math.min(hammock.to, p.x)), p.z - hammock.z) <= reach);
      if (near) return near;
    }
    return null;
  }

  hammockBed(hammock) {
    const deck = this.decks.find((item) => item.hammocks.includes(hammock));
    if (!deck) return null;
    const side = deck.room && deck.room.z1 - hammock.z < hammock.z - deck.room.z0 ? 1 : -1;
    const at = Vector3.TransformCoordinates(new Vector3((hammock.from + hammock.to) / 2, 0, hammock.z), deck.world);
    const inward = Vector3.TransformNormal(new Vector3(0, 0, side), deck.world).normalize();
    return { x: at.x, z: at.z, inward };
  }

  roomAt(position) {
    for (const deck of this.decks) {
      const storey = this.storeyInside(deck, position);
      if (storey) return `${deck.name}:${storey}`;
    }
    return null;
  }

  roomBox(room) {
    for (const deck of this.decks) {
      const storey = room === `${deck.name}:lower` ? 'lower' : room === `${deck.name}:upper` ? 'upper' : null;
      if (!storey) continue;
      const upper = storey === 'upper' && !deck.loft ? deck.room : null;
      const rect = upper || deck.wallRoom;
      if (!rect) return null;
      const base = upper ? upper.base : 0;
      const height = upper ? upper.height : (Number.isFinite(deck.upperTop) && !deck.loft ? deck.upperTop : deck.lowerTop);
      const center = Vector3.TransformCoordinates(new Vector3((rect.x0 + rect.x1) / 2, 0, (rect.z0 + rect.z1) / 2), deck.world);
      const axis = Vector3.TransformNormal(new Vector3(1, 0, 0), deck.world).normalize();
      return {
        x: center.x, z: center.z, halfX: (rect.x1 - rect.x0) / 2, halfZ: (rect.z1 - rect.z0) / 2, axisX: axis.x, axisZ: axis.z,
        bottom: deck.top + base - ROOM_BOX_BELOW, top: deck.top + base + height + ROOM_BOX_ABOVE,
      };
    }
    return null;
  }

  lowRoofAt(position) {
    return this.decks.some((deck) => deck.lowRoof && this.storeyInside(deck, position) !== null);
  }

  shelterAt(position) {
    return this.shelterKeyAt(position) !== null;
  }

  roofRectAt(position) {
    const deck = this.decks.find((item) => this.storeyInside(item, position) !== null);
    if (!deck) return null;
    if (deck.roofRect) return deck.roofRect;
    const rect = [Infinity, -Infinity, Infinity, -Infinity];
    const grow = (x, z) => {
      rect[0] = Math.min(rect[0], x);
      rect[1] = Math.max(rect[1], x);
      rect[2] = Math.min(rect[2], z);
      rect[3] = Math.max(rect[3], z);
    };
    for (const layer of ['upper', 'roof']) {
      for (const mesh of deck.parts[layer].meshes) {
        mesh.computeWorldMatrix(true);
        for (const corner of mesh.getBoundingInfo().boundingBox.vectorsWorld) {
          const p = Vector3.TransformCoordinates(corner, deck.inverse);
          grow(p.x, p.z);
        }
      }
    }
    if (!Number.isFinite(rect[0])) for (const point of deck.outline) grow(point.x ?? point[0], point.z ?? point[1]);
    if (!Number.isFinite(rect[0])) return null;
    const height = Number.isFinite(deck.upperTop) ? deck.upperTop : Number.isFinite(deck.lowerTop) ? deck.lowerTop : 0;
    deck.roofRect = { inverse: deck.inverse, rect, height };
    return deck.roofRect;
  }

  shelterKeyAt(position) {
    const deck = this.decks.find((item) => this.storeyInside(item, position) !== null);
    return deck ? deck.key : null;
  }

  partsToHide(deck, position, eye, storey = null) {
    const hide = new Set();
    const inside = storey || this.storeyInside(deck, position);
    if (position && eye && deck.tree) {
      const local = Vector3.TransformCoordinates(position, deck.inverse);
      if (Math.hypot(local.x, local.z) < 12) {
        const view = Vector3.TransformCoordinates(eye, deck.inverse);
        const dx = view.x - local.x;
        const dz = view.z - local.z;
        const t = -(local.x * dx + local.z * dz) / (dx * dx + dz * dz || 1);
        const miss = Math.hypot(local.x + dx * t, local.z + dz * t);
        if (t > 0 && miss < 3.8) hide.add('roof');
        if (t > 0 && miss < 2.8) hide.add('upper');
      }
    }
    if (inside === 'lower' && Number.isFinite(deck.upperTop)) hide.add('upper');
    if (inside) hide.add('roof');
    if (!inside || !eye) return hide;
    const view = Vector3.TransformCoordinates(eye, deck.inverse);
    const wallLayer = deck.loft ? 'lower' : inside;
    for (const [key, part] of Object.entries(deck.parts)) {
      if (part.layer !== wallLayer || !part.side) continue;
      const out = ((part.alongX ? view.z : view.x) - part.at) * part.outward;
      if (out > 0) hide.add(key);
    }
    return hide;
  }

  hiddenGroups() {
    const groups = new Set();
    for (const deck of this.decks) {
      for (const [key, part] of Object.entries(deck.parts)) {
        const layer = part.layer ? deck.parts[part.layer] : null;
        if (part.shown < 0.5 || (layer && layer.shown < 0.5)) groups.add(`${deck.name}:${key}`);
      }
    }
    return groups;
  }

  showMesh(mesh) {
    const { fadeLate: late, parts } = mesh.metadata;
    const shown = Math.min(...parts.map((part) => part.shown));
    const visibility = late ? Math.min(1, shown * 2) : Math.max(0, shown * 2 - 1);
    mesh.visibility = visibility;
    mesh.setEnabled(visibility > 0.001);
  }

  useLayer(plan, name) {
    plan.layer = name;
    this.usePart(plan, name);
  }

  useWallTop(plan, run) {
    const key = `${plan.layer}|${run.side}@${run.at}`;
    if (!plan.parts[key]) {
      plan.parts[key] = { meshes: [], shown: 1, layer: plan.layer, side: run.side, alongX: run.alongX, at: run.at, outward: run.outward };
    }
    this.usePart(plan, key);
  }

  usePart(plan, key) {
    if (!plan.buffers[key]) plan.buffers[key] = { logs: createBuffer(), ends: createBuffer(), planks: createBuffer(), painted: createBuffer(), stones: createBuffer(), ropes: createBuffer() };
    Object.assign(plan, plan.buffers[key]);
    plan.part = key;
  }

  mistAt(x, z) {
    let most = 0;
    for (const { mist, world } of this.decks) {
      if (!mist) continue;
      const center = world.getTranslation();
      const inside = Math.max(0, Math.min(1, 1 - (Math.hypot(x - center.x, z - center.z) - mist.reach) / mist.fade));
      most = Math.max(most, mist.amount * inside * inside * (3 - 2 * inside));
    }
    return most;
  }

  wallGapAt(x, z, feetY, throughDoors = false) {
    let best = Infinity;
    for (const deck of this.decks) {
      if (outsideBounds(deck.wallBounds, x, z)) continue;
      const p = Vector3.TransformCoordinates(new Vector3(x, 0, z), deck.inverse);
      const feet = feetY - deck.top;
      for (const block of deck.blocks) {
        if (block.door && ((throughDoors && block.door.kind === 'hinge') || this.doorGone(block.door))) continue;
        if (missesBody(block.bottom, block.top, feet)) continue;
        const shift = block.door ? this.doorShift(block.door) : 0;
        const along = (block.alongX ? p.x : p.z) - shift;
        const across = Math.abs((block.alongX ? p.z : p.x) - block.at);
        const past = Math.max(0, block.from - along, along - block.to);
        const gap = Math.hypot(past, Math.max(0, across - block.half));
        if (gap < best) best = gap;
      }
    }
    return best;
  }

  hidesView(from, to) {
    for (const deck of this.decks) {
      if (missesLine(deck.wallBounds, from, to) && missesLine(deck.walkBounds, from, to)) continue;
      const a = Vector3.TransformCoordinates(new Vector3(from.x, 0, from.z), deck.inverse);
      const b = Vector3.TransformCoordinates(new Vector3(to.x, 0, to.z), deck.inverse);
      a.y = from.y - deck.top;
      b.y = to.y - deck.top;
      if (deck.rects.some((rect) => !rect.plane && floorBetween(rect, a, b))) return true;
      if (deck.blocks.some((block) => this.blockHides(block, a, b))) return true;
    }
    return false;
  }

  blockHides(block, a, b) {
    const { door } = block;
    if (door && this.doorGone(door)) return false;
    if (Math.max(block.to - block.from, block.half * 2) < VIEW_BLOCK_MIN) return false;
    const shift = door ? this.doorShift(door) : 0;
    const [along, across] = block.alongX ? ['x', 'z'] : ['z', 'x'];
    let enter = 0;
    let leave = 1;
    for (const [axis, low, high] of [[along, block.from + shift, block.to + shift], [across, block.at - block.half, block.at + block.half], ['y', block.bottom, block.top]]) {
      const step = b[axis] - a[axis];
      if (Math.abs(step) < 1e-6) {
        if (a[axis] < low || a[axis] > high) return false;
        continue;
      }
      const first = (low - a[axis]) / step;
      const second = (high - a[axis]) / step;
      enter = Math.max(enter, Math.min(first, second));
      leave = Math.min(leave, Math.max(first, second));
      if (enter > leave) return false;
    }
    return true;
  }

  collisionShapes() {
    const shapes = [];
    const toWorld = (deck, [x, z]) => {
      const point = Vector3.TransformCoordinates(new Vector3(x, 0, z), deck.world);
      const ground = this.groundHeightAt ? this.groundHeightAt(point.x, point.z) : deck.top;
      return [point.x, Number.isFinite(ground) ? ground : deck.top, point.z];
    };
    for (const deck of this.decks) {
      for (const block of deck.blocks) {
        const half = Math.max(0, block.half);
        const corners = block.alongX
          ? [[block.from, block.at - half], [block.to, block.at - half], [block.to, block.at + half], [block.from, block.at + half]]
          : [[block.at - half, block.from], [block.at + half, block.from], [block.at + half, block.to], [block.at - half, block.to]];
        shapes.push({ kind: 'wall', points: [...corners, corners[0]].map((corner) => toWorld(deck, corner)) });
      }
      if (deck.outline.length) shapes.push({ kind: 'inside', points: [...deck.outline, deck.outline[0]].map((corner) => toWorld(deck, corner)) });
    }
    return shapes;
  }

  keepsClear(x, z, margin = 0) {
    for (const deck of this.decks) {
      const p = Vector3.TransformCoordinates(new Vector3(x, 0, z), deck.inverse);
      for (const box of deck.clear) {
        if (p.x > box.x0 - margin && p.x < box.x1 + margin && p.z > box.z0 - margin && p.z < box.z1 + margin) return true;
      }
    }
    return false;
  }

  addBlock(plan, place, from, to, bottom, top, half) {
    const start = place(0, 0, 0);
    const alongX = place(1, 0, 0)[0] !== start[0];
    const at = alongX ? start[2] : start[0];
    plan.blocks.push({ alongX, at, from: Math.min(from, to), to: Math.max(from, to), bottom, top, half });
  }

  vineAnchors() {
    return this.anchors;
  }

  grassSpots() {
    return this.grass;
  }

  waterRocks() {
    return this.rocks;
  }

  waterRockEdges() {
    return this.rockEdges;
  }

  addRock(plan, x, z, dry) {
    const point = Vector3.TransformCoordinates(new Vector3(x, 0, z), plan.world);
    this.rocks.push([point.x, point.z, dry]);
  }

  addRockEdge(plan, x, z, outX, outZ) {
    const point = Vector3.TransformCoordinates(new Vector3(x, 0, z), plan.world);
    const out = Vector3.TransformNormal(new Vector3(outX, 0, outZ), plan.world).normalize();
    this.rockEdges.push({ x: point.x, z: point.z, dirX: out.x, dirZ: out.z });
  }

  addGrassSpot(plan, x, y, z, species, size) {
    const point = Vector3.TransformCoordinates(new Vector3(x, y, z), plan.world);
    this.grass.push({ x: point.x, y: point.y, z: point.z, species, size });
  }

  texturedMaterial(name, texturePath, normalPath) {
    if (this.materials.has(name)) return this.materials.get(name);
    const material = new StandardMaterial(name, this.s);
    const color = new Texture(texturePath, this.s);
    color.wrapU = Texture.WRAP_ADDRESSMODE;
    color.wrapV = Texture.WRAP_ADDRESSMODE;
    color.anisotropicFilteringLevel = 4;
    material.diffuseTexture = color;
    if (normalPath) {
      const bump = new Texture(normalPath, this.s);
      bump.wrapU = Texture.WRAP_ADDRESSMODE;
      bump.wrapV = Texture.WRAP_ADDRESSMODE;
      bump.gammaSpace = false;
      material.bumpTexture = bump;
    }
    material.specularColor = new Color3(0.03, 0.03, 0.03);
    this.materials.set(name, material);
    return material;
  }

  paintMaterial(name) {
    if (this.materials.has(name)) return this.materials.get(name);
    const material = new StandardMaterial(name, this.s);
    material.specularColor = new Color3(0.04, 0.04, 0.04);
    this.materials.set(name, material);
    return material;
  }

  drawnMaterial(name, draw, cutout) {
    if (this.materials.has(name)) return this.materials.get(name);
    const material = new StandardMaterial(name, this.s);
    material.diffuseTexture = draw();
    material.specularColor = new Color3(0.02, 0.02, 0.02);
    if (cutout) {
      material.diffuseTexture.hasAlpha = true;
      material.useAlphaFromDiffuseTexture = true;
      material.transparencyMode = Material.MATERIAL_ALPHATEST;
      material.alphaCutOff = 0.4;
      material.backFaceCulling = false;
      material.twoSidedLighting = true;
    }
    this.materials.set(name, material);
    return material;
  }

  groundSpan(x0, x1, z0, z1) {
    let low = Infinity;
    let high = -Infinity;
    for (let x = x0 + GROUND_INSET; x <= x1 - GROUND_INSET + 1e-6; x += GROUND_SAMPLE) {
      for (let z = z0 + GROUND_INSET; z <= z1 - GROUND_INSET + 1e-6; z += GROUND_SAMPLE) {
        const y = this.groundHeightAt ? this.groundUnder(x, z) : 0;
        if (!Number.isFinite(y)) continue;
        low = Math.min(low, y);
        high = Math.max(high, y);
      }
    }
    return Number.isFinite(low) ? { low, high } : { low: 0, high: 0 };
  }

  addVineAnchor(plan, x, y, z, dirX, dirZ, drop, chance, look = 'hang', shape = null) {
    const point = Vector3.TransformCoordinates(new Vector3(x, y, z), plan.world);
    const dir = Vector3.TransformNormal(new Vector3(dirX, 0, dirZ), plan.world);
    const anchor = { x: point.x, y: point.y, z: point.z, dirX: Math.round(dir.x), dirZ: Math.round(dir.z), drop, chance, look, group: `${plan.name}:${plan.part}` };
    if (shape) {
      const along = Vector3.TransformNormal(new Vector3(shape.alongX, 0, shape.alongZ), plan.world);
      Object.assign(anchor, { shape: shape.kind, alongX: along.x, alongZ: along.z, span: shape.span, out: shape.out || 0 });
    }
    this.anchors.push(anchor);
  }

  addLog(plan, log, place, base, capFrom = true, capTo = true) {
    const walls = plan.walls;
    const paint = (x, y, z, up) => plan.paint(base, x, y, z, up, 0, walls.weather);
    const rings = pushLog(plan.logs, log, place, paint, walls.tile);
    if (capFrom) pushLogEnd(plan.ends, rings[0], log.sides, plan.rng() * Math.PI * 2, -1, place, paint);
    if (capTo) pushLogEnd(plan.ends, rings[rings.length - 1], log.sides, plan.rng() * Math.PI * 2, 1, place, paint);
    return rings;
  }

  logShade(plan) {
    const shade = 1 + (plan.rng() - 0.5) * plan.walls.shadeSpread;
    return plan.walls.tint.map((value) => value * shade);
  }

  buildingSpot(entry) {
    const def = getBuilding(entry && entry.key);
    const size = buildingSize(entry);
    if (!def || !size || !(def.base || def.ruins || def.hull || def.hut || def.boardwalk || def.floor || def.leanTo)) return null;
    if (def.boardwalk) return { def, size, top: 0, yaw: 0, x: entry.cx * CELL_SIZE, z: entry.cz * CELL_SIZE };
    const half = CELL_SIZE / 2;
    const x0 = entry.cx * CELL_SIZE - half + (entry.offsetX || 0);
    const z0 = entry.cz * CELL_SIZE - half + (entry.offsetZ || 0);
    const worldWidth = size.width * CELL_SIZE;
    const worldDepth = size.depth * CELL_SIZE;
    const ground = this.groundSpan(x0, x0 + worldWidth, z0, z0 + worldDepth);
    const top = ground.high + (def.base || def.ruins || def.hull || def.hut || def.floor || def.leanTo).lift;
    const yaw = ((((entry.rotation || 0) % 4) + 4) % 4) * (Math.PI / 2);
    const shift = def.shift || [0, 0];
    const turned = Vector3.TransformNormal(new Vector3(shift[0], 0, shift[1]), Matrix.RotationY(yaw));
    return { def, size, top, yaw, x: x0 + worldWidth / 2 + turned.x, z: z0 + worldDepth / 2 + turned.z };
  }

  rootNameOf(entry) {
    return `building_${entry.key}_${entry.cx}_${entry.cz}`;
  }

  previewMove(from, entry) {
    const root = this.roots.find((node) => node.name === this.rootNameOf(from));
    const spot = this.buildingSpot(entry);
    if (!root || !spot) return;
    root.rotation.y = spot.yaw;
    root.position.set(spot.x, spot.top, spot.z);
    for (const mesh of root.getChildMeshes(true)) {
      if (mesh.isWorldMatrixFrozen) mesh.freezeWorldMatrix();
    }
  }

  buildOne(entry, homeDeck = null) {
    const spot = this.buildingSpot(entry);
    if (!spot) return;
    if (homeDeck) {
      const [x0, z0, x1, z1] = homeDeck.area;
      const offset = Vector3.TransformNormal(new Vector3((x0 + x1) / 2, homeDeck.y, (z0 + z1) / 2), Matrix.RotationY(spot.yaw));
      spot.x += offset.x;
      spot.z += offset.z;
      spot.top += offset.y;
      spot.yaw += homeDeck.home.turn * Math.PI / 2;
    }
    const { def, top } = spot;
    const name = this.rootNameOf(entry) + (homeDeck ? '_' + homeDeck.home.role : '');

    const root = new TransformNode(name, this.s);
    root.rotation.y = spot.yaw;
    root.position.set(spot.x, top, spot.z);
    this.roots.push(root);
    const world = root.computeWorldMatrix(true);

    const seed = seedFor(0, homeDeck ? name : entry.key, entry.cx, entry.cz);
    const plan = {
      key: entry.key,
      name,
      root,
      world,
      top,
      seaLevel: this.seaLevel,
      width: def.width * CELL_SIZE,
      depth: def.depth * CELL_SIZE,
      rng: createRng(seed),
      paint: agePaint(def.age, seed),
      walls: def.walls || def.logs,
      growth: def.growth || null,
      netColors: def.props ? def.props.netColors : null,
      porchDepth: def.porch ? def.porch.depth : 0,
      keepClear: [],
      buffers: {},
      parts: Object.fromEntries(LAYERS.map((layer) => [layer, { meshes: [], shown: 1, layer: null }])),
      sheets: [],
      swings: [],
      walk: [],
      blocks: [],
      doorList: [],
    };
    plan.groundAt = (x, z) => {
      const point = Vector3.TransformCoordinates(new Vector3(x, 0, z), world);
      const y = this.groundHeightAt ? this.groundUnder(point.x, point.z) : top;
      return (Number.isFinite(y) ? y : top) - top;
    };

    this.useLayer(plan, 'lower');
    plan.shaft = def.tower ? towerShaft(def.tower) : null;
    if (def.base) this.buildBase(plan, def.base);
    if (def.ruins?.pyramid) buildPyramid(this, plan, def.ruins);
    else if (def.ruins) this.buildRuins(plan, def.ruins);
    if (def.ruins?.crypt) buildCrypt(this, plan, def.ruins.crypt);
    if (def.ruins?.passage) buildSecretPassage(this, plan, def.ruins.passage);
    if (def.hull) this.buildHull(plan, def.hull);
    if (def.hut) this.buildHut(plan, def.hut);
    if (def.totems) def.totems.forEach((totem, index) => this.buildTotem(plan, totem, index));
    if (homeDeck) buildVillageHome(this, plan, homeDeck);
    else if (def.treeHouse) buildTreeHouse(this, plan, def.treeHouse);
    else if (def.leanTo) buildLeanTo(this, plan, def.leanTo);
    else if (def.shack) buildShack(this, plan, def.shack, def.floor);
    else if (def.tower) buildTower(this, plan, def.tower, def.floor);
    else if (def.floor) this.buildFloor(plan, def.floor);
    else if (def.boardwalk) this.buildBoardwalk(plan, { ...def.boardwalk, decks: entry.decks || [], stairs: entry.stairs || [], bollards: entry.bollards || [], ropes: entry.ropes || [] });
    if (def.walls) this.buildWalls(plan, def.walls);
    if (def.upper) this.buildUpper(plan, def.upper, def.floor);
    if (def.loft) this.buildLoft(plan, def.loft, def.floor);
    this.useLayer(plan, 'lower');
    if (def.porch) this.buildPorch(plan, def.porch, def.floor);
    if (def.roof) {
      this.useLayer(plan, 'roof');
      this.buildRoof(plan, def.roof);
      this.useLayer(plan, 'lower');
    }
    if (def.props) this.buildProps(plan, def.props);
    if (def.furniture) this.buildFurniture(plan, def.furniture);
    if (def.growth) this.overgrow(plan, def.growth);

    const planks = def.floor || (def.hull && def.hull.planks) || (def.boardwalk && def.boardwalk.floor);
    const logs = plan.walls || (def.hull && def.hull.logs) || (def.hut && def.hut.sticks);
    const plankMat = planks ? this.texturedMaterial(`buildingPlankMat_${entry.key}`, planks.texture, null) : null;
    const logMat = logs ? this.texturedMaterial(`buildingLogMat_${entry.key}`, logs.texture, logs.normal) : null;
    const endMat = plan.walls ? this.drawnMaterial(`buildingLogEndMat_${entry.key}`, () => logEndTexture(this.s, `buildingLogEnd_${entry.key}`, plan.walls.ends), false) : null;
    const stone = def.base || def.ruins || (def.shack && def.shack.stone);
    const stoneMat = stone ? this.texturedMaterial(`buildingStoneMat_${entry.key}`, stone.texture, stone.normal) : null;
    const paintMat = this.paintMaterial(`buildingPaintMat_${entry.key}`);
    const rope = def.hull && def.hull.rope;
    const ropeMat = rope ? this.texturedMaterial(`buildingRopeMat_${entry.key}`, rope.texture, null) : null;
    for (const [key, buffers] of Object.entries(plan.buffers)) {
      const suffix = key.replace('|', '_');
      this.addMesh(plan, `planks_${suffix}`, buffers.planks, plankMat, key, true);
      this.addMesh(plan, `logs_${suffix}`, buffers.logs, logMat, key);
      this.addMesh(plan, `logEnds_${suffix}`, buffers.ends, endMat, key);
      this.addMesh(plan, `stones_${suffix}`, buffers.stones, stoneMat, key);
      this.addMesh(plan, `painted_${suffix}`, buffers.painted, paintMat, key);
      this.addMesh(plan, `ropes_${suffix}`, buffers.ropes, ropeMat, key);
    }
    for (const sheet of plan.sheets) {
      const mesh = this.addMesh(plan, sheet.suffix, sheet.buffer, sheet.material, sheet.part || 'lower');
      if (sheet.hammock) sheet.hammock.mesh = mesh;
      if (sheet.cloth) this.attachFlag(plan, sheet, mesh);
    }
    this.finishSwings(plan, paintMat);
    this.finishDoors(plan, { planks: plankMat, stone: stoneMat, paint: this.paintMaterial(`buildingPaintMat_${entry.key}`) });

    const deck = {
      name,
      key: entry.key,
      inverse: world.clone().invert(),
      world,
      top,
      rects: plan.walk,
      furnitureModels: def.furniture?.models,
      walkBounds: worldBounds(world, plan.walk, WALK_MARGIN * 2),
      blocks: plan.blocks,
      wallBounds: worldBounds(world, plan.blocks.map(blockBox), WALL_GAP_REACH),
      clear: plan.keepClear,
      parts: plan.parts,
      outline: plan.outline || [],
      exit: plan.exit || null,
      beds: plan.beds || [],
      hammocks: plan.hammocks || [],
      counters: plan.counters || [],
      upperTop: plan.upperTop,
      lowerTop: plan.lowerTop,
      wallRoom: plan.wallRoom || null,
      room: plan.upperRoom || plan.loftRoom || null,
      loft: Boolean(plan.loftRoom),
      lowRoof: Boolean(def.hut),
      tree: Boolean(def.treeHouse),
      mist: def.mist || null,
    };
    this.decks.push(deck);
    const floor = def.base || def.ruins || def.hull || def.hut || def.floor || (def.boardwalk && def.boardwalk.floor);
    if (floor) this.markFloorCells(deck, floor.stepKey);
  }

  markFloorCells(deck, stepKey) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const rect of deck.rects) {
      for (const [x, z] of [[rect.x0, rect.z0], [rect.x1, rect.z0], [rect.x0, rect.z1], [rect.x1, rect.z1]]) {
        const point = Vector3.TransformCoordinates(new Vector3(x, 0, z), deck.world);
        minX = Math.min(minX, point.x);
        maxX = Math.max(maxX, point.x);
        minZ = Math.min(minZ, point.z);
        maxZ = Math.max(maxZ, point.z);
      }
    }
    for (let cx = Math.round(minX / CELL_SIZE); cx <= Math.round(maxX / CELL_SIZE); cx++) {
      for (let cz = Math.round(minZ / CELL_SIZE); cz <= Math.round(maxZ / CELL_SIZE); cz++) {
        if (this.walkHeightAt(cx * CELL_SIZE, cz * CELL_SIZE) !== null) this.floorKeys.set(cellKey(cx, cz), stepKey);
      }
    }
  }

  addMesh(plan, suffix, buffer, material, part = 'lower', late = false) {
    const mesh = meshFromBuffer(`${plan.name}_${suffix}`, buffer, this.s);
    if (!mesh) return null;
    mesh.parent = plan.root;
    mesh.freezeWorldMatrix();
    const def = getBuilding(plan.key);
    if ((def.boardwalk || def.treeHouse) && material) material.metadata = { ...material.metadata, surfaceSight: true };
    mesh.material = material;
    mesh.isPickable = false;
    this.addPartMesh(plan, mesh, part, late);
    return mesh;
  }

  addPartMesh(plan, mesh, key, late = false) {
    const part = plan.parts[key];
    const parts = part.layer ? [part, plan.parts[part.layer]] : [part];
    mesh.receiveShadows = true;
    mesh.metadata = { building: true, fadeLate: late, parts };
    this.meshes.push(mesh);
    for (const owner of parts) owner.meshes.push(mesh);
    this.showMesh(mesh);
    if (this.onMesh) this.onMesh(mesh);
  }
}

Object.assign(BuildingSystem.prototype, buildingLifeParts, buildingFloorParts, buildingWallsParts, buildingUpperParts, buildingLoftParts, buildingRoofParts, buildingPorchParts, buildingPropsParts, buildingGrowthParts, buildingDoorsParts, buildingFurnitureParts, buildingPirateParts, buildingBaseParts, buildingHullParts, buildingHullDeckParts, buildingHullTrimParts, buildingHullCabinParts, buildingHullWearParts, buildingRuinsParts, buildingRuinWallsParts, buildingHutParts, buildingTotemsParts, buildingBoardwalkParts);
