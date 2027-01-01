// Ikony vlastností, statů a typů poškození — stejná kresba jednou linkou jako ikony efektů a oken, místo emoji.
// Klíče odpovídají statům z katalogu statů a typům poškození; barvu bere z místa, kde se ikona ukáže.
import { icon, BOWL, DROP, EFFECT_ICONS } from './effectIcons.js';

const HEART = '<path d="M12 20s-7.5-4.6-7.5-10a4 4 0 0 1 7.5-2 4 4 0 0 1 7.5 2c0 5.4-7.5 10-7.5 10z"/>';
const BOLT = '<path d="M13 3 5.5 13.5h6L10.5 21 18.5 10h-6z"/>';

export const STAT_ICONS = {
  health: icon(HEART),
  stamina: icon(BOLT),
  hunger: icon(`${BOWL}<path d="M10 3.5c-.8 1 .8 2 0 3M14 3.5c-.8 1 .8 2 0 3"/>`),
  thirst: icon(DROP),
  xp: icon('<path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>'),
  attack: icon('<path d="M20 4l-9.5 9.5M20 4h-4M20 4v4"/><path d="M7.5 11.5l5 5"/><path d="M10 14l-5.5 5.5"/>'),
  defense: icon('<path d="M12 3.5l7 2.5v5.5c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6z"/>'),
  armor: icon('<path d="M8 4l4 2 4-2 3.5 3-1.5 4v8.5h-12V11L4.5 7z"/><path d="M12 6v13.5"/>'),
  damage: icon('<path d="M12 3l1.8 5 5-1.8-2.8 4.6 4.5 2.7-5.2.5.7 5.3L12 15.5l-4 3.8.7-5.3-5.2-.5 4.5-2.7L5.2 6.2l5 1.8z"/>'),
  strength: icon('<path d="M3.5 12h17"/><path d="M6 8.5v7M9 7v10M15 7v10M18 8.5v7"/>'),
  agility: icon('<path d="M4 8h9a3 3 0 1 0-3-3"/><path d="M4 12h13a3 3 0 1 1-3 3"/><path d="M4 16h6"/>'),
  endurance: icon('<path d="M3 19.5l6-10 4 6 2.5-3.5 5.5 7.5z"/>'),
  intelligence: icon('<path d="M12 4a6 6 0 0 0-3.5 10.9V18h7v-3.1A6 6 0 0 0 12 4z"/><path d="M9.5 21h5"/>'),
  blunt: icon('<path d="M5 9l5-5 4 4-5 5z"/><path d="M11.5 11.5l8 8"/>'),
  slashing: icon('<path d="M7 4c1 5 0 11-2.5 16M12 4c1 5 0 11-2.5 16M17 4c1 5 0 11-2.5 16"/>'),
  piercing: icon('<path d="M4 20L18 6M18 6h-5M18 6v5"/><path d="M4 20l1-3.5M4 20l3.5-1"/>'),
  fire: icon('<path d="M12 3.5c.5 3.5 4.5 5.5 4.5 10a4.5 4.5 0 0 1-9 0c0-2.5 1.5-4 2.5-5 .3 2 1.2 3 2 3.5 0-3-1-5.5 0-8.5z"/>'),
  ice: icon('<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path d="M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>'),
  lightning: icon('<path d="M7 15a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5 3.5 3.5 0 0 1 0 6.5"/><path d="M12.5 12l-2 3.5h3l-2 4"/>'),
  poison: EFFECT_ICONS.poisoned,
  bleed: EFFECT_ICONS.bleeding,
  ward: EFFECT_ICONS.magic_armor,
  rush: icon('<path d="M4 7h7M2.5 12h9M4 17h7"/><path d="M14 6l6 6-6 6"/>'),
  unarmed: icon('<path d="M7 11V7.5a1.5 1.5 0 0 1 3 0V11M10 10V6.5a1.5 1.5 0 0 1 3 0V10M13 10.5V7.5a1.5 1.5 0 0 1 3 0v3"/><path d="M16 11V9a1.5 1.5 0 0 1 3 0v4.5c0 4-2.5 6.5-6 6.5h-1.5c-3 0-5.5-2.5-5.5-5.5V12"/>'),
};
