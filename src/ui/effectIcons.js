// Ikony efektů na postavě — kresba jednou linkou jako ikony oken; barvu (výhoda zeleně, postih červeně) bere z lišty efektů.
// Horší stupeň téhož problému má stejný tvar s prasklinou.
import { SPELLS } from '../data/catalogs/spells.js';

export const icon = (paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const BOWL = '<path d="M3.5 12h17a8.5 6.5 0 0 1-17 0z"/><path d="M9.5 20.5h5"/>';
export const DROP = '<path d="M12 3.5C9.2 7.3 6.5 10.5 6.5 14a5.5 5.5 0 0 0 11 0c0-3.5-2.7-6.7-5.5-10.5z"/>';
const SACK = '<path d="M9.5 7.5C6.5 9.5 4.5 13 4.5 16.5c0 2.6 1.6 4 4 4h7c2.4 0 4-1.4 4-4 0-3.5-2-7-5-9z"/><path d="M9.5 7.5L8 3.5h8l-1.5 4z"/>';

const BOTTLE = '<path d="M10 3.5h4M10.5 3.5v4l-2 2.5v9.5a1 1 0 0 0 1 1h5a1 1 0 0 0 1-1V10l-2-2.5v-4"/>';
const FLASK = '<path d="M10 3.5h4M10.5 3.5v4.2a6.5 6.5 0 1 0 3 0V3.5"/>';
const EYE = '<path d="M3.5 11c2.4 3.4 5.2 5 8.5 5s6.1-1.6 8.5-5"/><path d="M6 14.5l-1.6 2.3M10 16l-.6 2.8M14 16l.6 2.8M18 14.5l1.6 2.3"/>';

export const EFFECT_ICONS = {
  well_fed: icon(`${BOWL}<path d="M6.5 12c1-2.6 3-3.6 5.5-3.6s4.5 1 5.5 3.6"/><path d="M10 3.5c-.8 1 .8 2 0 3M14 3.5c-.8 1 .8 2 0 3"/>`),
  hungry: icon(BOWL),
  starving: icon(`${BOWL}<path d="M12.5 12l-1.4 2.4 1.9 1.4-1 2.4"/>`),
  thirsty: icon(`${DROP}<path d="M8.2 14.8c1.2-.8 2.4.8 3.8 0s2.6-.8 3.8 0"/>`),
  dehydrated: icon(`${DROP}<path d="M12.6 8l-1.6 3.4 2.4 1.6-1.6 3.6"/>`),
  tired: icon(EYE),
  worn_out: icon(`${EYE}<path d="M12.6 4l-1.6 2.6 2.2 1.4-1.4 2.6"/>`),
  damp: icon('<path d="M8 4.5C6.2 7 4.5 9 4.5 11.5a3.5 3.5 0 0 0 7 0C11.5 9 9.8 7 8 4.5z"/><path d="M16 11.5c-1.8 2.5-3.5 4.5-3.5 7a3.5 3.5 0 0 0 7 0c0-2.5-1.7-4.5-3.5-7z"/>'),
  soaked: icon('<path d="M7 3.5C5.4 5.8 4 7.5 4 9.5a3 3 0 0 0 6 0c0-2-1.4-3.7-3-6z"/><path d="M17 3.5c-1.6 2.3-3 4-3 6a3 3 0 0 0 6 0c0-2-1.4-3.7-3-6z"/><path d="M12 11c-1.8 2.6-3.5 4.6-3.5 7a3.5 3.5 0 0 0 7 0c0-2.4-1.7-4.4-3.5-7z"/>'),
  burdened: icon(SACK),
  overburdened: icon(`${SACK}<path d="M12 11v6M9.5 14.5L12 17l2.5-2.5"/>`),
  pinned: icon(`${SACK}<path d="M9.7 12l4.6 4.6M14.3 12l-4.6 4.6"/>`),
  healing: icon('<path d="M12 20s-7.5-4.6-7.5-10a4 4 0 0 1 7.5-2 4 4 0 0 1 7.5 2c0 5.4-7.5 10-7.5 10z"/><path d="M12 11v5M9.5 13.5h5"/>'),
  meal_strength: icon('<path d="M14.5 4.5a5 5 0 0 1 5 5c0 3.5-3.5 5.5-6.5 4.5l-4 4a1.8 1.8 0 1 1-2.5 2.5 1.8 1.8 0 1 1-2.5-2.5 1.8 1.8 0 1 1 2.5-2.5l4-4c-1-3 1-7 3.5-7z"/>'),
  meal_vigor: icon('<path d="M12 3.5c3.6 0 6.5 5.2 6.5 9.5a6.5 6.5 0 0 1-13 0c0-4.3 2.9-9.5 6.5-9.5z"/><path d="M9.5 13.5l2 2 3-4"/>'),
  meal_mending: icon(`${BOWL}<path d="M9 3.5c-.8 1 .8 2 0 3M12 3c-.8 1 .8 2 0 3M15 3.5c-.8 1 .8 2 0 3"/>`),
  drink_courage: icon(`${BOTTLE}<path d="M8.5 13h7"/>`),
  meal_fight: icon('<path d="M4 20L20 4"/><path d="M7.5 13.5l3 3M11 10l3 3M14.5 6.5l3 3"/><path d="M8.2 12.2l3.6 3.6-2.4 1-2.2-2.2zM13.2 7.2l3.6 3.6-2.4 1-2.2-2.2z"/>'),
  meal_guard: icon('<path d="M12 3.5l7 2.5v5.5c0 4.5-3 7.6-7 9-4-1.4-7-4.5-7-9V6z"/><path d="M8.5 12.5h7a3.5 2.8 0 0 1-7 0z"/>'),
  meal_endurance: icon(`${BOWL}<path d="M8.5 8.5L12 5l3.5 3.5M8.5 5.5L12 2l3.5 3.5"/>`),
  meal_feast: icon('<path d="M14.5 4.5a5 5 0 0 1 5 5c0 3.5-3.5 5.5-6.5 4.5l-4 4a1.8 1.8 0 1 1-2.5 2.5 1.8 1.8 0 1 1-2.5-2.5 1.8 1.8 0 1 1 2.5-2.5l4-4c-1-3 1-7 3.5-7z"/><path d="M6.5 3.5v5M4 6h5"/>'),
  meal_sweet: icon('<path d="M3.5 12.5h17l-2 7h-13z"/><path d="M4.5 12.5c0-2 1.6-3.5 3.5-3.5.5-2 2-3.5 4-3.5s3.5 1.5 4 3.5c1.9 0 3.5 1.5 3.5 3.5"/><path d="M9.5 15.5v2M14.5 15.5v2"/>'),
  meal_glow: icon(`${BOWL}<path d="M12 9V6M7.5 9.5L5.8 7.600M16.5 9.5l1.7-1.9M9.5 4l-.6-1.5M14.5 4l.6-1.5"/>`),
  drink_fresh: icon(`${BOTTLE}<path d="M12.8 11.5l-2 3h2.400l-2 3"/>`),
  drink_tea: icon(`${BOTTLE}<path d="M12 12.5v4M10 14.5h4"/>`),
  drink_grog: icon(`${BOTTLE}<path d="M12 12v5.5M10 15.5c0 1.200.9 2 2 2s2-.8 2-2"/>`),
  drink_coconut: icon('<path d="M4 11.5h16a8 8 0 0 1-16 0z"/><path d="M12 11.5L15.5 3.5h2.5"/><circle cx="8.5" cy="9" r="1.5"/>'),
  potion_swift: icon(`${FLASK}<path d="M9 12.5l2.5 2-2.5 2M13 12.5l2.5 2-2.5 2"/>`),
  potion_antidote: icon(`${FLASK}<path d="M9 14l2.2 2.2 3.8-4"/>`),
  potion_rage: icon(`${FLASK}<path d="M13 10.5l-3 4h4l-3 4"/>`),
  nap: icon('<path d="M19 14.5A7.5 7.5 0 1 1 10.5 4a6 6 0 0 0 8.5 10.5z"/>'),
  well_rested: icon('<path d="M4 18.5h16M7 15a5 5 0 0 1 10 0M12 4.5v2.5M4.8 8.3l1.8 1.8M19.2 8.3l-1.8 1.8M2.5 15h1.5M20 15h1.5"/>'),
  magic_armor: icon(`<path d="${SPELLS.magic_armor.ink.sign}"/>`),
  magic_light: icon(`<path d="${SPELLS.magic_light.ink.sign}"/>`),
  sixth_sense: icon(`<path d="${SPELLS.sixth_sense.ink.sign}"/>`),
  fireside: icon('<path d="M12 3.5c.7 3.2 5 4.9 5 9.4a5 5 0 0 1-10 0c0-2 1-3.4 2.2-4.4 0 1.3.6 2.1 1.5 2.5C10.2 8.2 10.7 5.6 12 3.5z"/><path d="M5 20.5l14-1.5M5 19l14 1.5"/>'),
  resting: icon('<path d="M7 4v9h10M7 13v7M17 13v7"/><path d="M12 4h4l-4 4h4"/>'),
  bleeding: icon('<path d="M10 3.5c3 4 5 6.7 5 9.5a5 5 0 0 1-10 0c0-2.8 2-5.5 5-9.5z"/><path d="M7.8 13.5a2.3 2.3 0 0 0 1.7 2.2"/><path d="M18 13.5c1.2 1.7 2 2.8 2 4a2 2 0 0 1-4 0c0-1.2.8-2.3 2-4z"/>'),
  frozen: icon('<path d="M3 21 2 9l5 4 5-11 5 11 5-4-1 12zM7 13l2 8m8-8-2 8M12 2v19"/>'),
  chilled: icon('<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path d="M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>'),
  poisoned: icon('<path d="M9.5 3.5h5M10.5 3.5v5.2l-4.8 8.4a2.2 2.2 0 0 0 1.9 3.4h8.8a2.2 2.2 0 0 0 1.9-3.4l-4.8-8.4V3.5"/><path d="M7.8 14h8.4"/><circle cx="10.6" cy="17" r="1"/>'),
};
