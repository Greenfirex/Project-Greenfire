// Část editoru: dřevěné lávky — obdélníky prken s výškou, uložené u stavby lávek v mapě (`decks`).
// Přidává, mění a maže plošiny; zábradlí, kůly a trámy dopočítá stavba. Patří k EditorMode (sdílí jeho this).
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
  return deck;
}

function touches(a, b) {
  return a.x0 <= b.x1 + WALK_TOUCH && b.x0 <= a.x1 + WALK_TOUCH && a.z0 <= b.z1 + WALK_TOUCH && b.z0 <= a.z1 + WALK_TOUCH;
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

  findWalkDeck(ref) {
    if (!ref) return null;
    return this.walkDecks().find((deck) => deck.entry === ref.entry && deck.index === ref.index) || null;
  },

  walkNeighbors(ref) {
    const deck = this.findWalkDeck(ref);
    if (!deck) return [];
    return this.walkDecks().filter((other) => !(other.entry === deck.entry && other.index === deck.index) && touches(other, deck));
  },

  addWalkDeck(rect) {
    const near = this.walkDecks().find((deck) => touches(deck, rect));
    this.pushHistory([PAINT_DECORATIONS]);
    const entry = near ? near.entry : this.newWalkEntry(rect);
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
    const entry = ref.entry;
    this.pushHistory([PAINT_DECORATIONS]);
    entry.decks = entry.decks.map((deck, index) => (index === ref.index ? deckData(rect, entry) : deck));
    this.repaint([PAINT_DECORATIONS]);
    return { entry, index: ref.index };
  },

  removeWalkDeck(ref) {
    const entry = ref.entry;
    this.pushHistory([PAINT_DECORATIONS]);
    entry.decks = entry.decks.filter((deck, index) => index !== ref.index);
    if (!entry.decks.length && !(entry.stairs || []).length && !(entry.bollards || []).length) {
      this.layout.buildings = this.layout.buildings.filter((item) => item !== entry);
    }
    this.repaint([PAINT_DECORATIONS]);
  },
};
