// Část editoru: dřevěné lávky — plošiny, schody a uvazovací kůly uložené u stavby lávek v mapě (`decks`, `stairs`, `bollards`).
// Lávky, které se dotknou nebo je spojí schody, se slijí do jedné stavby, aby spoj byl bez zábradlí.
// Zábradlí, kůly pod plošinami a trámy dopočítá stavba. Patří k EditorMode (sdílí jeho this).
import { getBuilding } from '../data/catalogs/buildings.js';
import { PAINT_DECORATIONS } from '../data/catalogs/brushes.js';
import { CELL_SIZE } from '../utils/gridMath.js';
import { WALK_TOUCH } from './editorSettings.js';

const NEW_WALK_KEY = 'boardwalk';

const round2 = (value) => Math.round(value * 100) / 100;

function rootOf(entry) {
  return { x: entry.cx * CELL_SIZE, z: entry.cz * CELL_SIZE };
}

function deckData(rect, entry) {
  const root = rootOf(entry);
  const deck = { area: [round2(rect.x0 - root.x), round2(rect.z0 - root.z), round2(rect.x1 - root.x), round2(rect.z1 - root.z)], y: round2(rect.y) };
  if (rect.rails === false) deck.rails = false;
  if (rect.poles !== undefined) deck.poles = rect.poles;
  return deck;
}

function touches(a, b) {
  return a.x0 <= b.x1 + WALK_TOUCH && b.x0 <= a.x1 + WALK_TOUCH && a.z0 <= b.z1 + WALK_TOUCH && b.z0 <= a.z1 + WALK_TOUCH;
}

function shiftWalk(entry, dx, dz) {
  for (const deck of entry.decks || []) {
    const [x0, z0, x1, z1] = deck.area;
    deck.area = [round2(x0 + dx), round2(z0 + dz), round2(x1 + dx), round2(z1 + dz)];
  }
  for (const flight of entry.stairs || []) {
    const [along, across] = flight.alongX ? [dx, dz] : [dz, dx];
    flight.start = round2(flight.start + along);
    flight.end = round2(flight.end + along);
    flight.across = flight.across.map((value) => round2(value + across));
  }
  entry.bollards = (entry.bollards || []).map(([x, z]) => [round2(x + dx), round2(z + dz)]);
  for (const rope of entry.ropes || []) {
    const [along, across] = rope.alongX ? [dx, dz] : [dz, dx];
    rope.from = round2(rope.from + along);
    rope.to = round2(rope.to + along);
    rope.at = round2(rope.at + across);
  }
}

function isEmptyWalk(entry) {
  return !(entry.decks || []).length && !(entry.stairs || []).length && !(entry.bollards || []).length && !(entry.ropes || []).length;
}

export default {
  walkEntries() {
    if (!this.layout || this.paintLevel) return [];
    return (this.layout.buildings || []).filter((entry) => {
      const def = getBuilding(entry && entry.key);
      return Boolean(def && def.boardwalk);
    });
  },

  walkDecks() {
    const list = [];
    for (const entry of this.walkEntries()) {
      const root = rootOf(entry);
      (entry.decks || []).forEach((deck, index) => {
        const [x0, z0, x1, z1] = deck.area;
        list.push({ entry, index, x0: root.x + x0, z0: root.z + z0, x1: root.x + x1, z1: root.z + z1, y: deck.y, rails: deck.rails !== false });
      });
    }
    return list;
  },

  walkStairs() {
    const list = [];
    for (const entry of this.walkEntries()) {
      const root = rootOf(entry);
      (entry.stairs || []).forEach((flight, index) => {
        const [along, across] = flight.alongX ? [root.x, root.z] : [root.z, root.x];
        list.push({
          entry,
          index,
          alongX: Boolean(flight.alongX),
          start: flight.start + along,
          end: flight.end + along,
          across: flight.across.map((value) => value + across),
          from: flight.from,
          to: flight.to,
        });
      });
    }
    return list;
  },

  walkBollards() {
    const list = [];
    for (const entry of this.walkEntries()) {
      const root = rootOf(entry);
      (entry.bollards || []).forEach(([x, z], index) => list.push({ entry, index, x: root.x + x, z: root.z + z }));
    }
    return list;
  },

  findWalkDeck(ref) {
    if (!ref) return null;
    return this.walkDecks().find((deck) => deck.entry === ref.entry && deck.index === ref.index) || null;
  },

  walkNeighbors(ref) {
    const deck = this.findWalkDeck(ref);
    if (!deck) return [];
    return this.walkDecks().filter((other) => !(other.entry === deck.entry && other.index === deck.index) && touches(other, deck));
  },

  mergeWalks(entries) {
    const unique = [...new Set(entries.filter(Boolean))];
    if (unique.length < 2) return unique[0] || null;
    const keep = unique.find((entry) => getBuilding(entry.key).boardwalk.gate) || unique.find((entry) => entry.key !== NEW_WALK_KEY) || unique[0];
    const home = rootOf(keep);
    for (const other of unique) {
      if (other === keep) continue;
      const root = rootOf(other);
      shiftWalk(other, root.x - home.x, root.z - home.z);
      const poles = Boolean(getBuilding(other.key).boardwalk.floor.poles);
      if (poles !== Boolean(getBuilding(keep.key).boardwalk.floor.poles)) {
        for (const piece of [...(other.decks || []), ...(other.stairs || [])]) piece.poles ??= poles;
      }
      for (const part of ['decks', 'stairs', 'bollards', 'ropes']) {
        if ((other[part] || []).length) keep[part] = [...(keep[part] || []), ...other[part]];
      }
    }
    this.layout.buildings = this.layout.buildings.filter((item) => item === keep || !unique.includes(item));
    return keep;
  },

  touchingWalks(rect, except = null) {
    return this.walkDecks().filter((deck) => (!except || deck.entry !== except.entry || deck.index !== except.index) && touches(deck, rect)).map((deck) => deck.entry);
  },

  addWalkDeck(rect) {
    this.pushHistory([PAINT_DECORATIONS]);
    const entry = this.mergeWalks(this.touchingWalks(rect)) || this.newWalkEntry(rect);
    entry.decks = [...(entry.decks || []), deckData(rect, entry)];
    this.repaint([PAINT_DECORATIONS]);
    return { entry, index: entry.decks.length - 1 };
  },

  newWalkEntry(rect) {
    const taken = (cx, cz) => (this.layout.buildings || []).some((item) => item.key === NEW_WALK_KEY && item.cx === cx && item.cz === cz);
    let cx = Math.round((rect.x0 + rect.x1) / 2 / CELL_SIZE);
    const cz = Math.round((rect.z0 + rect.z1) / 2 / CELL_SIZE);
    while (taken(cx, cz)) cx += 1;
    const entry = { key: NEW_WALK_KEY, cx, cz, rotation: 0, decks: [] };
    this.layout.buildings = [...(this.layout.buildings || []), entry];
    return entry;
  },

  setWalkDeck(ref, rect) {
    this.pushHistory([PAINT_DECORATIONS]);
    const { area, y, rails, ...features } = ref.entry.decks[ref.index];
    const changed = { ...features, ...deckData(rect, ref.entry) };
    ref.entry.decks = ref.entry.decks.map((deck, index) => (index === ref.index ? changed : deck));
    const entry = this.mergeWalks([ref.entry, ...this.touchingWalks(rect, ref)]);
    this.repaint([PAINT_DECORATIONS]);
    return { entry, index: entry.decks.indexOf(changed) };
  },

  removeWalkDeck(ref) {
    this.removeWalkPart(ref.entry, 'decks', ref.index);
  },

  addWalkStairs(deckRef, flight, target = null) {
    this.pushHistory([PAINT_DECORATIONS]);
    const entry = this.mergeWalks([deckRef.entry, target && target.entry]);
    const root = rootOf(entry);
    const [along, across] = flight.alongX ? [root.x, root.z] : [root.z, root.x];
    const data = {
      alongX: flight.alongX,
      start: round2(flight.start - along),
      end: round2(flight.end - along),
      across: flight.across.map((value) => round2(value - across)),
      from: round2(flight.from),
      to: flight.to === 'ground' ? 'ground' : round2(flight.to),
    };
    if (flight.rail !== undefined) data.rail = flight.rail;
    if (flight.poles !== undefined) data.poles = flight.poles;
    entry.stairs = [...(entry.stairs || []), data];
    this.repaint([PAINT_DECORATIONS]);
    return { entry, index: entry.stairs.length - 1 };
  },

  removeWalkStairs(ref) {
    this.removeWalkPart(ref.entry, 'stairs', ref.index);
  },

  addWalkBollard(entry, x, z) {
    this.pushHistory([PAINT_DECORATIONS]);
    const root = rootOf(entry);
    entry.bollards = [...(entry.bollards || []), [round2(x - root.x), round2(z - root.z)]];
    this.repaint([PAINT_DECORATIONS]);
  },

  removeWalkBollard(ref) {
    this.removeWalkPart(ref.entry, 'bollards', ref.index);
  },

  removeWalkPart(entry, part, index) {
    this.pushHistory([PAINT_DECORATIONS]);
    entry[part] = (entry[part] || []).filter((item, at) => at !== index);
    if (isEmptyWalk(entry)) this.layout.buildings = this.layout.buildings.filter((item) => item !== entry);
    this.repaint([PAINT_DECORATIONS]);
  },
};
