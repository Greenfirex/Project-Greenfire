// Část řízení editoru: štětec Dřevěné lávky — nástroje Lávky (tah natáhne plošinu, klik vybere, tah za okraj roztáhne,
// tah zevnitř posune), Schody (klik na okraj lávky postaví schody k lávce naproti nebo na zem) a Kůly (klik postaví
// uvazovací kůl). Mazání maže, co patří k vybranému nástroji. Patří k MapEditor (sdílí jeho this).
import { formatMeters } from '../data/maps/layoutStore.js';
import {
  WALK_SNAP, WALK_HEIGHT_STEP, WALK_HEIGHT_BIG_STEP, WALK_LIFT, WALK_EDGE_GRAB, WALK_START_DRAG, WALK_TOUCH,
  STAIR_WIDTH, STAIR_SLOPE, STAIR_STEEP, STAIR_REACH, STAIR_MIN_DROP, BOLLARD_REACH, BOLLARD_PICK,
} from './editorSettings.js';

const EDGES = ['x0', 'x1', 'z0', 'z1'];
const BOLLARD_MARK = 0.2;
const STAIR_PICK_SLACK = 0.2;
const TOOL_NAMES = { decks: 'lávky', stairs: 'schody', bollards: 'kůly' };
const ERASE_NOTES = { decks: 'klikni na lávku', stairs: 'klikni na schody', bollards: 'klikni na kůl' };

const snap = (value) => Math.round(value / WALK_SNAP) * WALK_SNAP;
const snapHalf = (value) => Math.round(value / (WALK_SNAP / 2)) * (WALK_SNAP / 2);
const snapY = (value) => Math.round(value / WALK_HEIGHT_STEP) * WALK_HEIGHT_STEP;
const round2 = (value) => Math.round(value * 100) / 100;
const rectOf = (deck) => ({ x0: deck.x0, z0: deck.z0, x1: deck.x1, z1: deck.z1, y: deck.y, rails: deck.rails });
const sameRect = (a, b) => EDGES.every((key) => Math.abs(a[key] - b[key]) < 1e-6) && Math.abs(a.y - b.y) < 1e-6 && a.rails === b.rails;
const meters = (value) => String(Math.round(value * 100) / 100).replace('.', ',');
const sameRef = (a, b) => (a && b ? a.type === b.type && a.entry === b.entry && a.index === b.index : a === b);

function grabbedEdge(deck, x, z) {
  const reach = Math.min(WALK_EDGE_GRAB, (deck.x1 - deck.x0) / 4, (deck.z1 - deck.z0) / 4);
  const gaps = { x0: x - deck.x0, x1: deck.x1 - x, z0: z - deck.z0, z1: deck.z1 - z };
  const edge = EDGES.reduce((best, key) => (gaps[key] < gaps[best] ? key : best), 'x0');
  return gaps[edge] <= reach ? edge : null;
}

function nearestEdge(deck, x, z) {
  const gaps = { x0: x - deck.x0, x1: deck.x1 - x, z0: z - deck.z0, z1: deck.z1 - z };
  return EDGES.reduce((best, key) => (gaps[key] < gaps[best] ? key : best), 'x0');
}

function spanOf(from, to) {
  if (Math.abs(to - from) < 1e-6) return [from, from + WALK_SNAP];
  return [Math.min(from, to), Math.max(from, to)];
}

function stairRect(flight, startY, endY) {
  const [a, b] = flight.across;
  const low = Math.min(flight.start, flight.end);
  const high = Math.max(flight.start, flight.end);
  const lowY = flight.start <= flight.end ? startY : endY;
  const highY = flight.start <= flight.end ? endY : startY;
  if (flight.alongX) return { x0: low, x1: high, z0: a, z1: b, y: Math.max(lowY, highY), ys: [lowY, highY, highY, lowY] };
  return { x0: a, x1: b, z0: low, z1: high, y: Math.max(lowY, highY), ys: [lowY, lowY, highY, highY] };
}

function distanceToRect(rect, x, z) {
  const dx = Math.max(rect.x0 - x, 0, x - rect.x1);
  const dz = Math.max(rect.z0 - z, 0, z - rect.z1);
  return Math.hypot(dx, dz);
}

export default {
  openWalkTool() {
    this.brushPanel.close();
    this.walkDrag = null;
    this.walkHover = null;
    this.walkPartDraft = null;
    this.walkPanel.show(this.walkPanelView());
    this.hud.dock(this.walkPanel.root);
    this.showWalkReadout();
    this.refreshWalkOverlay();
  },

  setWalkTool(tool) {
    if (!TOOL_NAMES[tool] || tool === this.walkTool) return;
    this.walkTool = tool;
    this.walkDrag = null;
    this.walkPick = null;
    this.walkHover = null;
    this.walkPartDraft = null;
    this.showWalkReadout(null, `Nástroj: ${TOOL_NAMES[tool]}`);
    this.refreshWalkOverlay();
  },

  walkPanelView() {
    const picked = this.walkTool === 'decks' ? this.pickedWalk() : null;
    return {
      tool: this.walkTool,
      picked: picked ? `${meters(picked.x1 - picked.x0)} × ${meters(picked.z1 - picked.z0)} m` : null,
      height: picked ? formatMeters(picked.y) : null,
      rails: picked ? picked.rails : false,
      canMatch: Boolean(this.walkMatchTarget()),
      newRails: this.walkNewRails,
      newPoles: this.walkNewPoles,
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

  walkGroundAt(x, z) {
    return this.s.terrainSystem.heightAt(x, z, 0);
  },

  walkPointer(cell = null) {
    const hit = this.walkDeckOnRay(this.s.editorPointerRay());
    if (hit) return { x: hit.x, z: hit.z, y: hit.deck.y, deck: hit.deck };
    const point = (cell || this.s.hoverCell || {}).point;
    return point ? { x: point.x, z: point.z, y: point.y, deck: null } : null;
  },

  walkStairY(flight, end) {
    const value = end === 'start' ? flight.from : flight.to;
    if (value !== 'ground') return value;
    const along = end === 'start' ? flight.start : flight.end;
    const middle = (flight.across[0] + flight.across[1]) / 2;
    return flight.alongX ? this.walkGroundAt(along, middle) : this.walkGroundAt(middle, along);
  },

  walkStairShape(flight) {
    return stairRect(flight, this.walkStairY(flight, 'start'), this.walkStairY(flight, 'end'));
  },

  walkStairOnRay(ray) {
    if (!ray || ray.direction.y > -1e-4) return null;
    let best = null;
    for (const flight of this.mode.walkStairs()) {
      const shape = this.walkStairShape(flight);
      const y = (Math.min(...shape.ys) + Math.max(...shape.ys)) / 2;
      const t = (y - ray.origin.y) / ray.direction.y;
      if (t <= 0 || (best && t >= best.t)) continue;
      const x = ray.origin.x + ray.direction.x * t;
      const z = ray.origin.z + ray.direction.z * t;
      if (distanceToRect(shape, x, z) > STAIR_PICK_SLACK) continue;
      best = { flight, t };
    }
    return best ? best.flight : null;
  },

  walkBollardAt(point) {
    if (!point) return null;
    let best = null;
    let bestDistance = BOLLARD_PICK;
    for (const post of this.mode.walkBollards()) {
      const distance = Math.hypot(post.x - point.x, post.z - point.z);
      if (distance > bestDistance) continue;
      best = post;
      bestDistance = distance;
    }
    return best;
  },

  walkPartUnder() {
    if (this.walkTool === 'stairs') {
      const flight = this.walkStairOnRay(this.s.editorPointerRay());
      return flight ? { type: 'stairs', entry: flight.entry, index: flight.index } : null;
    }
    if (this.walkTool === 'bollards') {
      const post = this.walkBollardAt(this.walkPointer());
      return post ? { type: 'bollards', entry: post.entry, index: post.index } : null;
    }
    const hit = this.walkDeckOnRay(this.s.editorPointerRay());
    return hit ? { type: 'decks', entry: hit.deck.entry, index: hit.deck.index } : null;
  },

  planWalkStairs(point) {
    if (!point || !point.deck) return { note: 'Najeď myší na okraj lávky, odkud mají schody vést' };
    const deck = point.deck;
    const edge = nearestEdge(deck, point.x, point.z);
    const alongX = edge[0] === 'x';
    const dir = edge[1] === '0' ? -1 : 1;
    const at = deck[edge];
    const [s0, s1] = alongX ? [deck.z0, deck.z1] : [deck.x0, deck.x1];
    const width = Math.min(STAIR_WIDTH, s1 - s0);
    const middle = Math.min(s1 - width / 2, Math.max(s0 + width / 2, snapHalf(alongX ? point.z : point.x)));
    const across = [round2(middle - width / 2), round2(middle + width / 2)];
    const rail = this.walkNewRails ? 0 : undefined;
    const base = { alongX, across, rail, deck, poles: this.walkNewPoles };
    const lowOf = (rect) => (alongX ? rect.x0 : rect.z0);
    const highOf = (rect) => (alongX ? rect.x1 : rect.z1);
    let target = null;
    let gap = Infinity;
    for (const other of this.mode.walkDecks()) {
      if (other.entry === deck.entry && other.index === deck.index) continue;
      const [o0, o1] = alongX ? [other.z0, other.z1] : [other.x0, other.x1];
      if (middle < o0 || middle > o1) continue;
      const distance = dir > 0 ? lowOf(other) - at : at - highOf(other);
      if (distance < -WALK_TOUCH || distance > STAIR_REACH || distance >= gap) continue;
      if ((dir > 0 ? highOf(other) : lowOf(other)) * dir <= at * dir) continue;
      target = other;
      gap = Math.max(0, distance);
    }
    if (target) {
      const rise = target.y - deck.y;
      if (Math.abs(rise) < WALK_HEIGHT_STEP) return { note: 'Lávka naproti je ve stejné výšce — schody netřeba, stačí lávky spojit' };
      const need = round2(Math.abs(rise) / STAIR_SLOPE);
      if (gap >= Math.abs(rise) / STAIR_STEEP) {
        return { ...base, target, start: at, end: at + dir * gap, from: deck.y, to: target.y };
      }
      if (rise < 0) {
        const room = gap + (highOf(target) - lowOf(target));
        if (need > room) return { note: 'Nižší lávka je na schody moc krátká' };
        return { ...base, target, start: at, end: round2(at + dir * need), from: deck.y, to: target.y };
      }
      const near = at + dir * gap;
      const room = gap + (highOf(deck) - lowOf(deck));
      if (need > room) return { note: 'Lávka je na schody nahoru moc krátká' };
      return { ...base, target, start: round2(near - dir * need), end: near, from: deck.y, to: target.y };
    }
    const groundAt = (along) => (alongX ? this.walkGroundAt(along, middle) : this.walkGroundAt(middle, along));
    let length = Math.max(0, (deck.y - groundAt(at + dir * 0.3)) / STAIR_SLOPE);
    for (let pass = 0; pass < 4; pass += 1) length = Math.max(0, (deck.y - groundAt(at + dir * length)) / STAIR_SLOPE);
    const drop = deck.y - groundAt(at + dir * length);
    if (drop < STAIR_MIN_DROP) return { note: 'Lávka je tady skoro na zemi — schody netřeba' };
    if (length > STAIR_REACH) return { note: 'Odsud je to na zem moc vysoko — postav schody na nižší lávku' };
    return { ...base, target: null, start: at, end: round2(at + dir * Math.max(WALK_SNAP, length)), from: deck.y, to: 'ground' };
  },

  planWalkBollard(point) {
    if (!point) return { note: 'Najeď myší na lávku nebo vedle ní' };
    const decks = this.mode.walkDecks();
    let owner = null;
    let best = BOLLARD_REACH;
    for (const deck of decks) {
      const distance = distanceToRect(deck, point.x, point.z);
      if (distance > best) continue;
      owner = deck;
      best = distance;
    }
    if (!owner) return { note: 'Kůl patří k lávce — klikni na lávku nebo blíž k ní' };
    const y = point.deck ? point.deck.y : this.walkGroundAt(point.x, point.z);
    return { owner, x: round2(point.x), z: round2(point.z), y };
  },

  startWalk(cell) {
    if (this.erasing) {
      const part = this.walkPartUnder();
      if (!part) {
        this.hud.setReadout(`Pod myší nejsou žádné ${TOOL_NAMES[this.walkTool]}`);
        return;
      }
      if (part.type === 'stairs') this.mode.removeWalkStairs(part);
      else if (part.type === 'bollards') this.mode.removeWalkBollard(part);
      else this.mode.removeWalkDeck(part);
      this.walkPick = null;
      this.walkHover = null;
      this.afterWalkChange(part.type === 'stairs' ? 'Schody smazány' : part.type === 'bollards' ? 'Kůl smazán' : 'Lávka smazána');
      return;
    }
    if (this.walkTool === 'stairs') {
      this.placeWalkStairs(cell);
      return;
    }
    if (this.walkTool === 'bollards') {
      this.placeWalkBollard(cell);
      return;
    }
    const hit = this.walkDeckOnRay(this.s.editorPointerRay());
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

  placeWalkStairs(cell) {
    const plan = this.planWalkStairs(this.walkPointer(cell));
    if (plan.note) {
      this.hud.setReadout(plan.note);
      return;
    }
    this.mode.addWalkStairs(plan.deck, plan, plan.target);
    this.walkPartDraft = null;
    this.afterWalkChange(plan.target ? 'Schody k lávce postaveny' : 'Schody na zem postaveny');
  },

  placeWalkBollard(cell) {
    const plan = this.planWalkBollard(this.walkPointer(cell));
    if (plan.note) {
      this.hud.setReadout(plan.note);
      return;
    }
    this.mode.addWalkBollard(plan.owner.entry, plan.x, plan.z);
    this.afterWalkChange('Kůl postaven');
  },

  hoverWalk() {
    const drag = this.walkDrag;
    if (!drag) {
      if (this.erasing) this.hoverWalkErase();
      else if (this.walkTool !== 'decks') this.hoverWalkPart();
      return;
    }
    const point = this.walkPlanePoint(drag.kind === 'new' ? drag.y : drag.base.y);
    if (!point) return;
    if (drag.kind === 'new') {
      if (!drag.rect && Math.hypot(point.x - drag.from.x, point.z - drag.from.z) < WALK_START_DRAG) return;
      const [x0, x1] = spanOf(drag.start.x, snap(point.x));
      const [z0, z1] = spanOf(drag.start.z, snap(point.z));
      drag.rect = { x0, z0, x1, z1, y: drag.y, rails: this.walkNewRails, poles: this.walkNewPoles };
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

  hoverWalkPart() {
    const point = this.walkPointer();
    const plan = this.walkTool === 'stairs' ? this.planWalkStairs(point) : this.planWalkBollard(point);
    this.walkPartDraft = plan.note ? null : plan;
    if (plan.note) this.hud.setReadout(plan.note);
    else if (this.walkTool === 'stairs') {
      const endY = plan.to === 'ground' ? this.walkStairY(plan, 'end') : plan.to;
      const where = plan.target ? 'k lávce' : 'na zem';
      this.hud.setReadout(`Schody ${where} · délka ${meters(Math.abs(plan.end - plan.start))} m · převýšení ${formatMeters(Math.abs(plan.from - endY))} · klikni a postaví se`);
    } else this.hud.setReadout('Kůl · klikni a postaví se');
    this.refreshWalkOverlay();
  },

  hoverWalkErase() {
    const next = this.walkPartUnder();
    if (sameRef(next, this.walkHover)) return;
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
    this.showWalkReadout(null, on ? 'Nové lávky a schody se zábradlím' : 'Nové lávky a schody bez zábradlí');
    this.refreshWalkOverlay();
  },

  walkEraseNote() {
    return `Mazat: ${ERASE_NOTES[this.walkTool] || ERASE_NOTES.decks} a zmizí`;
  },

  afterWalkChange(note) {
    this.refreshUndoButton();
    this.showWalkReadout(null, note);
    this.refreshWalkOverlay();
  },

  showWalkReadout(rect = null, note = null) {
    const lead = note ? `${note} · ` : '';
    if (this.walkTool === 'stairs') {
      this.hud.setReadout(`${lead}Schody: najeď na okraj lávky a klikni — povedou k lávce naproti, nebo na zem`);
      return;
    }
    if (this.walkTool === 'bollards') {
      this.hud.setReadout(`${lead}Kůly: klikni na lávku nebo vedle ní`);
      return;
    }
    const shown = rect || this.pickedWalk();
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
    const at = (type, item, ref) => Boolean(ref) && ref.type === type && item.entry === ref.entry && item.index === ref.index;
    const rects = this.mode.walkDecks()
      .filter((deck) => !moving || deck.entry !== moving.entry || deck.index !== moving.index)
      .map((deck) => ({ ...deck, kind: at('decks', deck, hover) ? 'erase' : picked && deck.entry === picked.entry && deck.index === picked.index ? 'picked' : 'deck' }));
    for (const flight of this.mode.walkStairs()) {
      rects.push({ ...this.walkStairShape(flight), kind: at('stairs', flight, hover) ? 'erase' : 'part' });
    }
    for (const post of this.mode.walkBollards()) {
      const y = this.walkPostY(post.x, post.z);
      rects.push({ x0: post.x - BOLLARD_MARK, x1: post.x + BOLLARD_MARK, z0: post.z - BOLLARD_MARK, z1: post.z + BOLLARD_MARK, y, kind: at('bollards', post, hover) ? 'erase' : 'part' });
    }
    const part = !this.erasing && this.walkTool !== 'decks' ? this.walkPartDraft : null;
    if (part && this.walkTool === 'stairs') rects.push({ ...this.walkStairShape(part), kind: 'draft' });
    if (part && this.walkTool === 'bollards') {
      rects.push({ x0: part.x - BOLLARD_MARK, x1: part.x + BOLLARD_MARK, z0: part.z - BOLLARD_MARK, z1: part.z + BOLLARD_MARK, y: part.y, kind: 'draft' });
    }
    if (drag && drag.rect) rects.push({ ...drag.rect, kind: drag.kind === 'new' ? 'draft' : 'picked' });
    else if (moving) rects.push({ ...drag.base, kind: 'picked' });
    this.walkHologram.show(rects);
  },

  walkPostY(x, z) {
    const top = this.mode.walkDecks().reduce((best, deck) => (x >= deck.x0 && x <= deck.x1 && z >= deck.z0 && z <= deck.z1 ? Math.max(best, deck.y) : best), -Infinity);
    return Number.isFinite(top) ? top : this.walkGroundAt(x, z);
  },
};
