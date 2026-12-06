// Část řízení editoru: štětec Dřevěné lávky — tah myší natáhne novou plošinu, klik ji vybere, tah za okraj
// vybrané ji roztáhne, tah zevnitř posune; klávesy a okénko mění výšku a zábradlí. Patří k MapEditor (sdílí jeho this).
import { formatMeters } from '../data/maps/layoutStore.js';
import { WALK_SNAP, WALK_HEIGHT_STEP, WALK_HEIGHT_BIG_STEP, WALK_LIFT, WALK_EDGE_GRAB, WALK_START_DRAG } from './editorSettings.js';

const EDGES = ['x0', 'x1', 'z0', 'z1'];

const snap = (value) => Math.round(value / WALK_SNAP) * WALK_SNAP;
const snapY = (value) => Math.round(value / WALK_HEIGHT_STEP) * WALK_HEIGHT_STEP;
const rectOf = (deck) => ({ x0: deck.x0, z0: deck.z0, x1: deck.x1, z1: deck.z1, y: deck.y, rails: deck.rails });
const sameRect = (a, b) => EDGES.every((key) => Math.abs(a[key] - b[key]) < 1e-6) && Math.abs(a.y - b.y) < 1e-6 && a.rails === b.rails;
const meters = (value) => String(Math.round(value * 100) / 100).replace('.', ',');

function grabbedEdge(deck, x, z) {
  const reach = Math.min(WALK_EDGE_GRAB, (deck.x1 - deck.x0) / 4, (deck.z1 - deck.z0) / 4);
  const gaps = { x0: x - deck.x0, x1: deck.x1 - x, z0: z - deck.z0, z1: deck.z1 - z };
  const edge = EDGES.reduce((best, key) => (gaps[key] < gaps[best] ? key : best), 'x0');
  return gaps[edge] <= reach ? edge : null;
}

function spanOf(from, to) {
  if (Math.abs(to - from) < 1e-6) return [from, from + WALK_SNAP];
  return [Math.min(from, to), Math.max(from, to)];
}

export default {
  openWalkTool() {
    this.brushPanel.close();
    this.walkDrag = null;
    this.walkHover = null;
    this.walkPanel.show(this.walkPanelView());
    this.showWalkReadout();
    this.refreshWalkOverlay();
  },

  walkPanelView() {
    const picked = this.pickedWalk();
    return {
      picked: picked ? `${meters(picked.x1 - picked.x0)} × ${meters(picked.z1 - picked.z0)} m` : null,
      height: picked ? formatMeters(picked.y) : null,
      rails: picked ? picked.rails : false,
      canMatch: Boolean(this.walkMatchTarget()),
      newRails: this.walkNewRails,
      erasing: this.erasing,
      undoEnabled: this.mode.canUndo,
    };
  },

  walkMatchTarget() {
    const picked = this.pickedWalk();
    if (!picked) return null;
    return this.mode.walkNeighbors(picked)
      .filter((deck) => Math.abs(deck.y - picked.y) > 1e-6)
      .sort((a, b) => Math.abs(a.y - picked.y) - Math.abs(b.y - picked.y))[0] || null;
  },

  pickedWalk() {
    return this.mode.findWalkDeck(this.walkPick);
  },

  walkDeckOnRay(ray) {
    if (!ray || ray.direction.y > -1e-4) return null;
    let best = null;
    for (const deck of this.mode.walkDecks()) {
      const t = (deck.y - ray.origin.y) / ray.direction.y;
      if (t <= 0 || (best && t >= best.t)) continue;
      const x = ray.origin.x + ray.direction.x * t;
      const z = ray.origin.z + ray.direction.z * t;
      if (x < deck.x0 || x > deck.x1 || z < deck.z0 || z > deck.z1) continue;
      best = { deck, t, x, z };
    }
    return best;
  },

  walkPlanePoint(y) {
    const ray = this.s.editorPointerRay();
    if (!ray || Math.abs(ray.direction.y) < 1e-4) return null;
    const t = (y - ray.origin.y) / ray.direction.y;
    if (t <= 0) return null;
    return { x: ray.origin.x + ray.direction.x * t, z: ray.origin.z + ray.direction.z * t };
  },

  startWalk(cell) {
    const hit = this.walkDeckOnRay(this.s.editorPointerRay());
    if (this.erasing) {
      if (!hit) {
        this.hud.setReadout('Pod myší není žádná lávka');
        return;
      }
      this.mode.removeWalkDeck(hit.deck);
      this.walkPick = null;
      this.walkHover = null;
      this.afterWalkChange('Lávka smazána');
      return;
    }
    const picked = this.pickedWalk();
    if (hit && picked && hit.deck.entry === picked.entry && hit.deck.index === picked.index) {
      const edge = grabbedEdge(picked, hit.x, hit.z);
      this.walkDrag = { kind: edge ? 'edge' : 'move', edge, ref: picked, from: { x: hit.x, z: hit.z }, base: rectOf(picked), rect: rectOf(picked) };
      return;
    }
    if (!hit && !cell.point) return;
    const from = hit ? { x: hit.x, z: hit.z } : { x: cell.point.x, z: cell.point.z };
    const y = hit ? hit.deck.y : snapY(cell.point.y + WALK_LIFT);
    this.walkDrag = { kind: 'new', y, from, start: { x: snap(from.x), z: snap(from.z) }, onDeck: hit ? hit.deck : null, rect: null };
  },

  hoverWalk() {
    const drag = this.walkDrag;
    if (!drag) {
      this.hoverWalkErase();
      return;
    }
    const point = this.walkPlanePoint(drag.kind === 'new' ? drag.y : drag.base.y);
    if (!point) return;
    if (drag.kind === 'new') {
      if (!drag.rect && Math.hypot(point.x - drag.from.x, point.z - drag.from.z) < WALK_START_DRAG) return;
      const [x0, x1] = spanOf(drag.start.x, snap(point.x));
      const [z0, z1] = spanOf(drag.start.z, snap(point.z));
      drag.rect = { x0, z0, x1, z1, y: drag.y, rails: this.walkNewRails };
    } else if (drag.kind === 'move') {
      const dx = snap(point.x - drag.from.x);
      const dz = snap(point.z - drag.from.z);
      drag.rect = { ...drag.base, x0: drag.base.x0 + dx, x1: drag.base.x1 + dx, z0: drag.base.z0 + dz, z1: drag.base.z1 + dz };
    } else {
      const along = drag.edge[0] === 'x' ? point.x : point.z;
      const low = drag.edge[1] === '0';
      const other = drag.base[`${drag.edge[0]}${low ? '1' : '0'}`];
      const value = low ? Math.min(snap(along), other - WALK_SNAP) : Math.max(snap(along), other + WALK_SNAP);
      drag.rect = { ...drag.base, [drag.edge]: value };
    }
    this.showWalkReadout(drag.rect);
    this.refreshWalkOverlay();
  },

  hoverWalkErase() {
    const hit = this.erasing ? this.walkDeckOnRay(this.s.editorPointerRay()) : null;
    const next = hit ? { entry: hit.deck.entry, index: hit.deck.index } : null;
    const same = next && this.walkHover ? next.entry === this.walkHover.entry && next.index === this.walkHover.index : next === this.walkHover;
    if (same) return;
    this.walkHover = next;
    this.refreshWalkOverlay();
  },

  endWalk() {
    const drag = this.walkDrag;
    if (!drag) return;
    this.walkDrag = null;
    if (drag.kind === 'new') {
      if (!drag.rect) {
        this.walkPick = drag.onDeck ? { entry: drag.onDeck.entry, index: drag.onDeck.index } : null;
        this.showWalkReadout();
        this.refreshWalkOverlay();
        return;
      }
      this.walkPick = this.mode.addWalkDeck(drag.rect);
      this.afterWalkChange('Nová lávka');
      return;
    }
    if (sameRect(drag.rect, drag.base)) {
      this.refreshWalkOverlay();
      return;
    }
    this.walkPick = this.mode.setWalkDeck(drag.ref, drag.rect);
    this.afterWalkChange(drag.kind === 'move' ? 'Lávka posunuta' : 'Lávka roztažena');
  },

  cancelWalk() {
    if (this.walkDrag) {
      this.walkDrag = null;
      this.showWalkReadout();
      this.refreshWalkOverlay();
      return true;
    }
    if (!this.walkPick) return false;
    this.walkPick = null;
    this.showWalkReadout();
    this.refreshWalkOverlay();
    return true;
  },

  walkKey(evt) {
    if (evt.key === 'Escape') return this.cancelWalk();
    const picked = this.pickedWalk();
    if (!picked || this.walkDrag) return false;
    const key = evt.key.toLowerCase();
    if (key === 'q' || key === 'e') return this.raiseWalk((evt.shiftKey ? WALK_HEIGHT_BIG_STEP : WALK_HEIGHT_STEP) * (key === 'q' ? -1 : 1));
    if (key === 't') return this.toggleWalkRails();
    if (evt.key === 'Delete' || evt.key === 'Backspace') return this.deleteWalk();
    return false;
  },

  raiseWalk(step) {
    const picked = this.pickedWalk();
    if (!picked) return false;
    const y = snapY(picked.y + step);
    this.walkPick = this.mode.setWalkDeck(picked, { ...rectOf(picked), y });
    this.afterWalkChange(`Výška lávky ${formatMeters(y)}`);
    return true;
  },

  toggleWalkRails() {
    const picked = this.pickedWalk();
    if (!picked) return false;
    this.walkPick = this.mode.setWalkDeck(picked, { ...rectOf(picked), rails: !picked.rails });
    this.afterWalkChange(picked.rails ? 'Zábradlí vypnuto' : 'Zábradlí zapnuto');
    return true;
  },

  matchWalkHeight() {
    const picked = this.pickedWalk();
    const target = this.walkMatchTarget();
    if (!picked || !target) return false;
    this.walkPick = this.mode.setWalkDeck(picked, { ...rectOf(picked), y: target.y });
    this.afterWalkChange(`Výška srovnána se sousední lávkou (${formatMeters(target.y)})`);
    return true;
  },

  deleteWalk() {
    const picked = this.pickedWalk();
    if (!picked) return false;
    this.mode.removeWalkDeck(picked);
    this.walkPick = null;
    this.afterWalkChange('Lávka smazána');
    return true;
  },

  setWalkNewRails(on) {
    this.walkNewRails = Boolean(on);
    this.showWalkReadout(null, on ? 'Nové lávky se zábradlím' : 'Nové lávky bez zábradlí');
    this.refreshWalkOverlay();
  },

  afterWalkChange(note) {
    this.refreshUndoButton();
    this.showWalkReadout(null, note);
    this.refreshWalkOverlay();
  },

  showWalkReadout(rect = null, note = null) {
    const shown = rect || this.pickedWalk();
    const lead = note ? `${note} · ` : '';
    if (!shown) {
      this.hud.setReadout(`${lead}Dřevěné lávky: táhni myší novou lávku · klik lávku vybere · nápověda je v okénku`);
      return;
    }
    const size = `${meters(shown.x1 - shown.x0)} × ${meters(shown.z1 - shown.z0)} m`;
    const rails = shown.rails === false ? 'ne' : 'ano';
    this.hud.setReadout(`${lead}Lávka ${size} · výška ${formatMeters(shown.y)} · zábradlí ${rails}`);
  },

  refreshWalkOverlay() {
    if (!this.mode.active || !this.mode.isWalkBrush) {
      this.walkHologram.clear();
      this.walkPanel.hide();
      return;
    }
    if (this.walkPanel.isOpen) this.walkPanel.update(this.walkPanelView());
    const hover = this.erasing && !this.walkDrag ? this.walkHover : null;
    const drag = this.walkDrag;
    const picked = this.pickedWalk();
    const moving = drag && drag.kind !== 'new' ? drag.ref : null;
    const rects = this.mode.walkDecks()
      .filter((deck) => !moving || deck.entry !== moving.entry || deck.index !== moving.index)
      .map((deck) => {
        const at = (ref) => ref && deck.entry === ref.entry && deck.index === ref.index;
        return { ...deck, kind: at(hover) ? 'erase' : at(picked) ? 'picked' : 'deck' };
      });
    if (drag && drag.rect) rects.push({ ...drag.rect, kind: drag.kind === 'new' ? 'draft' : 'picked' });
    else if (moving) rects.push({ ...drag.base, kind: 'picked' });
    this.walkHologram.show(rects);
  },
};
