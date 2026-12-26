// Ikony deníku — druhy záznamů pro filtr a seznam a obrázek cíle, když krok úkolu nemá vlastní obrázek.
// Kresba jednou linkou jako ikony výroby; barvu bere z textu.
import { CRAFT_FILTER_ICONS, CRAFT_ICONS, lineIcon } from './craftIcons.js';

export const JOURNAL_KIND_ICONS = {
  all: CRAFT_FILTER_ICONS.all,
  main: lineIcon('<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>'),
  quest: lineIcon('<path d="M7 4h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H9"/><path d="M7 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2 2 2 0 0 0 2-2V6"/><path d="M12 9h4M12 13h4"/>'),
  find: lineIcon('<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 12h7M9 16h5"/>'),
  done: CRAFT_ICONS.ok,
  catch: lineIcon('<path d="M3 12c3-5 10-6.5 14-1.5L21 7v10l-4-3.5C13 18.5 6 17 3 12z"/><path d="M8 11.5v.01"/>'),
};

export const JOURNAL_GOAL_ICONS = {
  kill: CRAFT_FILTER_ICONS.weapon,
  visit: lineIcon('<path d="M12 21s-6-5.5-6-10.5a6 6 0 0 1 12 0C18 15.5 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.2"/>'),
  read: JOURNAL_KIND_ICONS.find,
  eat: CRAFT_FILTER_ICONS.food,
  drink: lineIcon('<path d="M12 3s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>'),
  talk: lineIcon('<path d="M4 5h16v11H10l-4 4v-4H4z"/><path d="M8 9.5h8M8 12.5h5"/>'),
  quest: JOURNAL_KIND_ICONS.quest,
};
