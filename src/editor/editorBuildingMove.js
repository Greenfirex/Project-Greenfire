// Část editoru: přenášení goblinských chýší štětcem Přesun. Klik chýši zvedne, chýše jde za myší, R ji natočí o 45°,
// další klik ji položí do mapy a Esc nebo pravé tlačítko ji vrátí. Patří k EditorMode (sdílí jeho this).
import { getBuilding, buildingSize } from '../data/catalogs/buildings.js';
import { PAINT_DECORATIONS } from '../data/catalogs/brushes.js';
import { CELL_SIZE } from '../utils/gridMath.js';
import { BUILDING_PICK_SLACK } from './editorSettings.js';

const PLACE_KEYS = ['cx', 'cz', 'offsetX', 'offsetZ', 'rotation'];

const round2 = (value) => Math.round(value * 100) / 100;
const centerReach = (cells) => ((cells - 1) * CELL_SIZE) / 2;

function placeOf(entry) {
  return Object.fromEntries(PLACE_KEYS.map((key) => [key, entry[key]]));
}

function setPlace(entry, place) {
  for (const key of PLACE_KEYS) {
    if (place[key] === undefined || (key.startsWith('offset') && !place[key])) delete entry[key];
    else entry[key] = place[key];
  }
}

export default {
  movableBuilding(entry) {
    const def = getBuilding(entry && entry.key);
    return Boolean(def && def.hut);
  },

  buildingAt(point, centerOf) {
    if (!point || !this.layout) return null;
    let best = null;
    let bestDistance = Infinity;
    for (const entry of this.layout.buildings || []) {
      if (!this.movableBuilding(entry)) continue;
      const center = centerOf(entry);
      if (!center) continue;
      const distance = Math.hypot(center.x - point.x, center.z - point.z);
      const size = buildingSize(entry);
      if (distance > (Math.min(size.width, size.depth) * CELL_SIZE) / 2 + BUILDING_PICK_SLACK || distance >= bestDistance) continue;
      best = entry;
      bestDistance = distance;
    }
    return best;
  },

  pickUpBuilding(entry) {
    this.buildingCarry = { entry, place: placeOf(entry) };
    return entry;
  },

  carriedBuilding() {
    const carry = this.buildingCarry;
    return carry ? { ...carry.entry, ...carry.place } : null;
  },

  carryBuildingTo(point) {
    const carry = this.buildingCarry;
    if (!carry || !point) return false;
    const size = buildingSize(this.carriedBuilding());
    const x = point.x - centerReach(size.width);
    const z = point.z - centerReach(size.depth);
    const cx = Math.round(x / CELL_SIZE);
    const cz = Math.round(z / CELL_SIZE);
    carry.place = { ...carry.place, cx, cz, offsetX: round2(x - cx * CELL_SIZE), offsetZ: round2(z - cz * CELL_SIZE) };
    return true;
  },

  turnBuildingCarry(direction) {
    const carry = this.buildingCarry;
    if (!carry) return false;
    carry.place = { ...carry.place, rotation: round2((carry.place.rotation || 0) + direction * 0.5) };
    return true;
  },

  dropBuilding() {
    const carry = this.buildingCarry;
    if (!carry) return null;
    this.buildingCarry = null;
    this.pushHistory([PAINT_DECORATIONS]);
    setPlace(carry.entry, carry.place);
    this.repaint([PAINT_DECORATIONS]);
    return carry.entry;
  },

  cancelBuildingCarry() {
    const carry = this.buildingCarry;
    this.buildingCarry = null;
    return carry ? carry.entry : null;
  },
};
