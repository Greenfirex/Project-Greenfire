// Seznam všeho, co jde v editoru najít — štětce, jejich druhy, jednotlivé věci a nástroje.
// Hledá bez ohledu na háčky a velikost písmen; názvy bere z katalogů, vlastní nemá.
import { BRUSHES, BRUSH_KEYS, brushStyleLabel } from '../data/catalogs/brushes.js';
import { getDecoration } from '../data/catalogs/decorations.js';
import { HUD_TABS, tabBrushes } from './hudTabs.js';

const RESULT_LIMIT = 24;
const NOTE_WORD_LENGTH = 3;
const NOTE_RANK = 4;

function plain(text) {
  return String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function speciesName(key) {
  const def = getDecoration(key);
  return def && def.displayName ? def.displayName : key;
}

function smallestStyle(brush, species) {
  const pools = brush.poolByStyle || {};
  return Object.keys(pools)
    .filter((style) => pools[style].includes(species))
    .sort((a, b) => pools[a].length - pools[b].length)[0] || null;
}

function lonelySpecies(brush, style) {
  const pool = brush.poolByStyle && brush.deco && !brush.randomInStyle ? brush.poolByStyle[style] : null;
  return pool && pool.length === 1 ? pool[0] : null;
}

function brushEntries(brushKey) {
  const brush = BRUSHES[brushKey];
  const tab = HUD_TABS.find((item) => tabBrushes(item).includes(brushKey));
  const place = tab ? tab.label : 'Společné';
  const entries = [{ brushKey, label: brush.label, place, note: brush.note }];
  const styles = brush.styles || Object.keys(brush.poolByStyle || {});
  if (styles.length > 1) {
    for (const style of styles) {
      entries.push({ brushKey, style, species: lonelySpecies(brush, style), label: brushStyleLabel(brush, style), place: brush.label });
    }
  }
  const pool = brush.deco ? new Set([...(brush.pool || []), ...Object.values(brush.poolByStyle || {}).flat()]) : [];
  for (const species of pool) {
    entries.push({ brushKey, style: smallestStyle(brush, species), species, label: speciesName(species), place: brush.label });
  }
  const seen = new Set();
  return entries.filter((entry) => {
    const name = plain(entry.label);
    if (seen.has(name)) return false;
    seen.add(name);
    return true;
  });
}

function tabEntries(tab) {
  const entries = tab.mode ? [{ tab: tab.key, label: tab.label, place: 'Záložka' }] : [];
  for (const section of tab.sections) {
    if (section.sea) entries.push({ tab: tab.key, label: 'Hladina moře', place: tab.label });
    for (const tool of section.tools || []) entries.push({ tab: tab.key, mode: tool.mode, label: tool.label, place: tab.label, note: tool.note });
  }
  return entries;
}

let index = null;

function allEntries() {
  if (!index) {
    index = [...HUD_TABS.flatMap(tabEntries), ...BRUSH_KEYS.flatMap(brushEntries)].map((entry) => ({
      entry,
      name: plain(entry.label),
      place: plain(entry.place),
      note: plain(entry.note),
    }));
  }
  return index;
}

function startsWord(text, word) {
  return text.split(/[^a-z0-9]+/).some((part) => part.startsWith(word));
}

function wordRank(item, word) {
  if (item.name.startsWith(word)) return 0;
  if (startsWord(item.name, word)) return 1;
  if (item.name.includes(word)) return 2;
  if (startsWord(item.place, word)) return 3;
  if (word.length >= NOTE_WORD_LENGTH && startsWord(item.note, word)) return NOTE_RANK;
  return Infinity;
}

export function findEntries(query) {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return allEntries()
    .map((item) => ({ entry: item.entry, rank: Math.max(...words.map((word) => wordRank(item, word))) }))
    .filter((item) => Number.isFinite(item.rank))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, RESULT_LIMIT)
    .map((item) => item.entry);
}

export function choiceDetail({ brushKey, style, species }) {
  const brush = BRUSHES[brushKey];
  const name = species ? speciesName(species) : style ? brushStyleLabel(brush, style) : '';
  return name === brush.label ? '' : name;
}
