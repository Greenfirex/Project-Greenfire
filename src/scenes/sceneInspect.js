// Část herní scény: nástroj Vybrat v editoru — myš reaguje na truhly, rozcestníky, dveře a zařízení jako ve hře, odkudkoli.
// Jen ukazuje: nic se nevezme, nezapíše do deníku ani neuloží. Patří ke GameScene (sdílí její this).
import { READINGS } from '../data/catalogs/readings.js';
import { getLock } from '../data/catalogs/locks.js';
import { ITEM_TYPES } from '../data/catalogs/items.js';
import { freshLoot, lootOf } from '../utils/lootContents.js';

const BOX_REACH = 1.2;
const BOX_HEIGHT = 1.6;

function capital(text) {
  return `${text.charAt(0).toLocaleUpperCase('cs')}${text.slice(1)}`;
}

function lockText({ def, entry }) {
  if (def.keyLock) return `zamčeno, chce to ${ITEM_TYPES[def.keyLock.key].displayName}`;
  const lock = getLock(entry.lock);
  return lock ? lock.label.toLocaleLowerCase('cs') : '';
}

export default {
  inspectTarget(cell) {
    if (!cell || !this.editor.mode.isInspectBrush) return null;
    const level = this.editor.mode.paintLevel;
    const { pointerX, pointerY } = this.s;
    const board = this.signpostSystem.boardAt(pointerX, pointerY, null, level);
    if (board) return { id: 'signpost', ref: board, detail: this.signText(board), note: true, inReach: true, inspect: true };
    const box = this.boxUnderPointer(level);
    if (box) return this.inspectedBoxTarget(box);
    const door = level === 0 ? this.buildingSystem.doorAt(pointerX, pointerY, cell.point) : null;
    if (door && door.kind !== 'hatch') {
      return { id: 'door', ref: door, detail: capital(this.buildingSystem.doorHint(door, false)), inReach: true, inspect: true };
    }
    const station = this.stationSystem.at(pointerX, pointerY, cell.point, level);
    if (!station) {
      const near = this.boxNear(cell, level);
      return near ? this.inspectedBoxTarget(near) : null;
    }
    const readable = station.use.kind === 'read';
    return { id: 'station', ref: station, detail: capital(this.stationSystem.hint(station, station) || ''), note: !readable, inReach: true, inspect: true };
  },

  inspectedBoxTarget(box) {
    const lock = lockText(box);
    return { id: 'loot', ref: box, detail: `${box.def.displayName}${lock ? ` (${lock})` : ''}: ukázat obsah`, inReach: true, inspect: true };
  },

  boxUnderPointer(level) {
    const owners = new Map();
    for (const box of this.lootSystem.boxes) {
      if (box.level !== level || box.node.isDisposed()) continue;
      for (const mesh of box.node.getChildMeshes(false)) owners.set(mesh, box);
    }
    const hit = this.s.pick(this.s.pointerX, this.s.pointerY, (mesh) => owners.has(mesh) && mesh.isEnabled());
    return hit && hit.hit ? owners.get(hit.pickedMesh) : null;
  },

  boxNear(cell, level) {
    const spot = this.editorPlaceSpot(cell);
    if (!spot) return null;
    let best = null;
    let bestGap = BOX_REACH;
    for (const box of this.lootSystem.boxes) {
      if (box.level !== level || Math.abs(box.y - spot.y) > BOX_HEIGHT) continue;
      const gap = Math.hypot(box.x - spot.x, box.z - spot.z);
      if (gap > bestGap) continue;
      best = box;
      bestGap = gap;
    }
    return best;
  },

  inspectAt(cell) {
    const target = this.inspectTarget(cell);
    if (!target) {
      this.closeInspected();
      return null;
    }
    if (target.id === 'loot') this.previewBox(target.ref);
    else if (target.id === 'door') this.buildingSystem.previewDoor(target.ref);
    else if (target.id === 'station' && target.ref.use.kind === 'read') this.previewReading(target.ref.use.reading);
    return target.detail;
  },

  previewBox(box) {
    if (this.inspectedBox !== box) this.closeInspected();
    const { table } = lootOf(box.entry, box.def);
    const items = Object.entries(freshLoot(box.entry, box.def)).map(([itemKey, amount]) => ({ itemKey, amount }));
    const lock = lockText(box);
    const notes = [
      lock ? capital(lock) : '',
      table ? 'Obsah je náhodný, tohle je jeden z možných. Další klik na truhlu vylosuje jiný.' : '',
      items.length ? '' : 'Je prázdná.',
    ].filter(Boolean);
    this.inspectedBox = box;
    this.lootSystem.swing(box);
    this.lootWindow.show(box.def.displayName, items, notes.join(' · ') || 'Obsah podle mapy');
  },

  previewReading(key) {
    const reading = READINGS[key];
    if (!reading) return;
    this.closeInspected();
    this.readingWindow.show({ title: reading.title, text: reading.text, image: reading.image });
  },

  shutInspectedBox() {
    if (!this.inspectedBox) return;
    this.lootSystem.shut(this.inspectedBox);
    this.inspectedBox = null;
  },

  closeInspected() {
    const open = this.lootWindow.open || this.readingWindow.open;
    if (this.lootWindow.open) this.lootWindow.close();
    this.readingWindow.close();
    return open;
  },

  endInspect() {
    this.closeInspected();
    this.buildingSystem.endDoorPreview();
    this.setHoverHint(null);
  },
};
