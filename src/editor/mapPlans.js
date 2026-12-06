// Část řízení editoru: značky pro Clauda — vybarvení buněk tažením a jejich zobrazení v mapě.
// Patří k MapEditor (sdílí jeho this); do mapy zapisuje editorPlans.js.
import { ZONE } from './mapOverlays.js';
import { cellCount } from './editorSettings.js';

const PLAN_LIFT = 0.06;

export default {
  openPlanTool() {
    this.brushPanel.close();
    this.showPlanCount();
    this.refreshZoneOverlay();
  },

  showPlanCount() {
    const count = this.mode.planCells().length;
    this.hud.setReadout(count
      ? `Značka pro Clauda: ${cellCount(count)} v tomhle patře · tah ze značky maže, pravé tlačítko smaže buňku`
      : 'Značka pro Clauda: tažením vybarvi buňky, kam má něco přijít');
  },

  startPlanStroke(cell) {
    this.mode.beginPlanStroke(cell.cx, cell.cz);
    this.refreshZoneOverlay();
  },

  movePlanStroke(cell) {
    this.mode.extendPlanStroke(cell.cx, cell.cz);
    this.refreshZoneOverlay();
  },

  endPlanStroke() {
    if (this.mode.endPlanStroke()) this.afterPlanChange();
  },

  removePlanAt(cell) {
    if (this.mode.removePlanAt(cell.cx, cell.cz)) this.afterPlanChange();
  },

  afterPlanChange() {
    this.refreshUndoButton();
    this.showPlanCount();
    this.refreshZoneOverlay();
  },

  planZone() {
    if (!this.mode.active || !this.mode.isPlanBrush) return null;
    return {
      cells: this.mode.planCells().map((cell) => [cell.cx, cell.cz]),
      color: ZONE.plan,
      glow: ZONE.planGlow,
      alpha: 0.55,
      lift: PLAN_LIFT,
    };
  },
};
