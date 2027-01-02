// Rozložení hlavního panelu editoru — které záložky má a co leží v které z nich.
// Štětec, který tu chybí, se ukáže dole mezi společnými tlačítky, aby se neztratil.
import { BRUSHES, BRUSH_KEYS } from '../data/catalogs/brushes.js';
import { CREATURE_TYPES } from '../data/catalogs/creatures/index.js';

const CREATURE_BRUSHES = BRUSH_KEYS.filter((key) => BRUSHES[key].creature);
const isFriendly = (key) => Boolean(CREATURE_TYPES[BRUSHES[key].creatureKind].npc);

export const HUD_TABS = [
  {
    key: 'terrain',
    label: 'Terén',
    row: 0,
    sections: [
      {
        label: 'Nástroje',
        tools: [
          { mode: 'height', label: 'Výška', note: 'Táhni po buňkách a nastav jim přesnou výšku; potvrdíš v okně Výška. Další klik vrátí štětce.' },
          { mode: 'area', label: 'Herní plocha', note: 'Přidá nebo ubere buňky hrací plochy i s podkladem a výškou. Další klik vrátí štětce.' },
        ],
      },
      { label: 'Tvar', brushes: ['hill', 'hollow', 'cliff', 'beach'] },
      { label: 'Přechody', brushes: ['join', 'bridge'] },
    ],
  },
  {
    key: 'water',
    label: 'Voda',
    row: 0,
    sections: [
      { label: 'Moře', sea: true },
      { label: 'Jezera a řeky', brushes: ['lake', 'river'] },
      { label: 'Na hladině', brushes: ['waterPlants'] },
    ],
  },
  {
    key: 'surface',
    label: 'Povrch',
    row: 0,
    sections: [
      { brushes: ['surface', 'trail'] },
      { label: 'Stavby', brushes: ['boardwalk'] },
      { label: 'Jména krajiny', brushes: ['region'] },
    ],
  },
  {
    key: 'caves',
    label: 'Jeskyně',
    row: 0,
    mode: 'floors',
    sections: [
      { text: 'Na povrchu klikni na stěnu útesu, v patře táhni výběr a dej Aplikovat.' },
    ],
  },
  {
    key: 'plants',
    label: 'Rostliny',
    row: 1,
    sections: [
      { label: 'Stromy', brushes: ['forestTrees', 'palms', 'tropicTrees'] },
      { label: 'Podrost', brushes: ['bushes', 'berryBushes', 'windBushes', 'thickets', 'monsteras', 'elephantEars', 'ferns', 'reeds', 'herbs', 'mushrooms', 'grass', 'moss'] },
    ],
  },
  {
    key: 'objects',
    label: 'Předměty',
    row: 1,
    sections: [
      { label: 'Les a skály', brushes: ['rocks', 'ironVein', 'deadwood', 'bones', 'cliffDebris', 'pickups'] },
      { label: 'Pavouci', brushes: ['websWall', 'webs', 'spiderNest'] },
      { label: 'Pláž a moře', brushes: ['driftwood', 'shore', 'starfish', 'reef'] },
      { label: 'Tábor a poklady', brushes: ['crafting', 'chest', 'skeleton', 'basket', 'furniture', 'trinkets'] },
    ],
  },
  {
    key: 'creatures',
    label: 'Tvorové',
    row: 1,
    sections: [
      { label: 'Přátelské postavy', brushes: CREATURE_BRUSHES.filter(isFriendly) },
      { label: 'Potvory', brushes: [...CREATURE_BRUSHES.filter((key) => !isFriendly(key)), 'koa_nest'] },
      { label: 'Drobná zvířata', brushes: ['crabs', 'lizards', 'parrots', 'gulls', 'butterflies', 'dragonflies', 'frogs', 'fish'] },
      { brushes: ['creature_settings'] },
    ],
  },
];

export const COMMON_BRUSHES = ['inspect', 'move', 'spawn', 'player', 'loot_contents', 'eraser'];

export function hudTab(key) {
  return HUD_TABS.find((tab) => tab.key === key) || null;
}

export function tabBrushes(tab) {
  if (!tab) return [];
  return tab.sections.flatMap((section) => section.brushes || []).filter((key) => BRUSHES[key]);
}

export function tabModes(tab) {
  if (!tab) return [];
  if (tab.mode) return [tab.mode];
  return ['zone', ...tab.sections.flatMap((section) => (section.tools || []).map((tool) => tool.mode))];
}

export function tabForMode(mode, current) {
  if (tabModes(hudTab(current)).includes(mode)) return current;
  const owner = HUD_TABS.find((tab) => tab.mode === mode || (!tab.mode && tabModes(tab).includes(mode) && mode !== 'zone'));
  return owner ? owner.key : HUD_TABS[0].key;
}

export function looseBrushes() {
  const placed = new Set([...HUD_TABS.flatMap(tabBrushes), ...COMMON_BRUSHES]);
  return BRUSH_KEYS.filter((key) => !placed.has(key));
}
