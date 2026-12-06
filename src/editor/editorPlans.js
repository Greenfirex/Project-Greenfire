// Část editoru: značky pro Clauda — vybarvené buňky, kam má něco přijít (stavba, cesta…).
// Ukládají se s mapou (`plans`), do hry se nekreslí; patří k EditorMode (sdílí jeho this).
import { bresenham } from './editorSettings.js';

function planLevel(cell) {
  return cell.level || 0;
}

export default {
  planCells() {
    return ((this.layout && this.layout.plans) || []).filter((cell) => planLevel(cell) === this.paintLevel);
  },

  hasPlanAt(cx, cz) {
    return this.planCells().some((cell) => cell.cx === cx && cell.cz === cz);
  },

  beginPlanStroke(cx, cz) {
    if (!this.layout) return;
    this.pushHistory([]);
    this.planStroke = { erase: this.hasPlanAt(cx, cz), last: { cx, cz } };
    this.setPlanCell(cx, cz, !this.planStroke.erase);
  },

  extendPlanStroke(cx, cz) {
    const stroke = this.planStroke;
    if (!stroke) return;
    for (const [x, z] of bresenham(stroke.last.cx, stroke.last.cz, cx, cz)) this.setPlanCell(x, z, !stroke.erase);
    stroke.last = { cx, cz };
  },

  endPlanStroke() {
    if (!this.planStroke) return false;
    this.planStroke = null;
    this.repaint([]);
    return true;
  },

  removePlanAt(cx, cz) {
    if (!this.hasPlanAt(cx, cz)) return false;
    this.pushHistory([]);
    this.setPlanCell(cx, cz, false);
    this.repaint([]);
    return true;
  },

  setPlanCell(cx, cz, on) {
    const level = this.paintLevel;
    const list = this.layout.plans || [];
    const here = (cell) => cell.cx === cx && cell.cz === cz && planLevel(cell) === level;
    if (on === list.some(here)) return;
    this.layout.plans = on ? [...list, level ? { cx, cz, level } : { cx, cz }] : list.filter((cell) => !here(cell));
  },
};
