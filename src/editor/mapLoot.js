// Část řízení editoru: obsah kontejnerů — štítky nad truhlami, koši a kostlivci a okénko s obsahem vybraného kusu.
// Patří k MapEditor (sdílí jeho this); do mapy zapisuje editorLoot.js.
import { getDecoration } from '../data/catalogs/decorations.js';
import { LOCKS, getLock } from '../data/catalogs/locks.js';
import { CELL_SIZE } from '../utils/gridMath.js';
import { lootRefOf } from './editorLoot.js';
import { floorName } from './floorPanel.js';

const LOOT_MARK_LIFT = 1.1;

function lootName(entry) {
  const def = getDecoration(entry.key);
  return def && def.displayName ? def.displayName : entry.key;
}

export default {
  syncLootMarks() {
    if (!this.mode.active || !this.mode.isLootBrush) {
      this.lootLabels.clear();
      this.closeLootPanel();
      return;
    }
    this.lootLabels.show(this.mode.lootBoxes().map((entry) => {
      const { custom, table, grade } = this.mode.lootContents(entry);
      const gradeText = table && grade !== table.defaultGrade ? ` · ${table.grades[grade].label}` : '';
      return {
        x: entry.cx * CELL_SIZE + (entry.offsetX || 0),
        y: this.s.decoEntryHeight(entry) + LOOT_MARK_LIFT,
        z: entry.cz * CELL_SIZE + (entry.offsetZ || 0),
        dir: custom ? 'loot-custom' : 'loot',
        text: `${lootName(entry)}${custom ? ' ✎' : gradeText}${getLock(entry.lock) ? ` · ${getLock(entry.lock).label}` : ''}`,
      };
    }));
    if (this.lootRef) this.showLootPanel();
  },

  openLootTool() {
    this.brushPanel.close();
    const count = this.mode.lootBoxes().length;
    this.hud.setReadout(count
      ? `Obsah kontejnerů: ${count} v tomhle patře · klikni na kus a uprav jeho obsah · ✎ = vlastní obsah`
      : 'V tomhle patře žádná truhla, koš ani kostlivec není');
    this.syncLootMarks();
  },

  pickLootBox(cell) {
    const entry = this.mode.lootBoxAt(this.s.editorPlaceSpot(cell));
    if (!entry) {
      this.hud.setReadout('Tady žádná truhla, koš ani kostlivec není');
      return;
    }
    this.lootRef = lootRefOf(entry);
    this.showLootPanel();
  },

  showLootPanel() {
    const entry = this.mode.findLootEntry(this.lootRef);
    if (!entry) {
      this.closeLootPanel();
      return;
    }
    const { items, custom, table, grade } = this.mode.lootContents(entry);
    const floor = this.lootRef.level ? ` · ${floorName(this.lootRef.level, ((this.mode.layout || {}).floorNames || {})[this.lootRef.level])}` : '';
    const grades = table ? Object.entries(table.grades).map(([key, value]) => ({ key, label: value.label })) : null;
    const locks = getDecoration(entry.key).lockable ? Object.entries(LOCKS).map(([key, { label }]) => ({ key, label })) : null;
    this.lootPanel.show({ title: lootName(entry), where: `${entry.cx}, ${entry.cz}${floor}`, items, custom, grades, grade, locks, lock: entry.lock || '' });
  },

  changeLoot(items) {
    const entry = this.mode.findLootEntry(this.lootRef);
    if (!entry || !this.mode.setLootContents(entry, items)) return;
    this.refreshUndoButton();
    this.hud.setReadout(items === null ? `${lootName(entry)}: vrácen výchozí obsah` : `${lootName(entry)}: obsah upraven`);
    this.syncLootMarks();
  },

  changeLootGrade(grade) {
    const entry = this.mode.findLootEntry(this.lootRef);
    if (!entry || !this.mode.setLootGrade(entry, grade)) return;
    this.refreshUndoButton();
    const { table } = this.mode.lootContents(entry);
    this.hud.setReadout(`${lootName(entry)}: kvalita ${table.grades[grade].label.toLowerCase()}`);
    this.syncLootMarks();
  },

  changeLootLock(lock) {
    const entry = this.mode.findLootEntry(this.lootRef);
    if (!entry || !this.mode.setLootLock(entry, lock)) return;
    this.refreshUndoButton();
    this.hud.setReadout(`${lootName(entry)}: ${entry.lock ? getLock(entry.lock).label.toLowerCase() : 'bez zámku'}`);
    this.syncLootMarks();
  },

  closeLootPanel() {
    this.lootRef = null;
    this.lootPanel.hide();
  },
};
