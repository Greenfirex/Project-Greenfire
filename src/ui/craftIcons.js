// Ikony okna výroby — druhy receptů pro filtr (stejné klíče jako filtry batohu), místa (ponk, pec, kovárna, oheň) a drobné značky.
// Kresba jednou linkou jako ikony oken; barvu bere z textu.
const icon = (paths, width = 1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const CRAFT_FILTER_ICONS = {
  all: icon('<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>'),
  weapon: icon('<path d="M14.5 4.5H19.5V9.5L9 20l-5-5z"/><path d="M6.5 12.5l5 5M4 20l2.5-2.5"/>'),
  wear: icon('<path d="M9 3.5L4 6.5l1.5 4 2-1V20h9V9.5l2 1 1.5-4-5-3c-.5 1.5-1.6 2.3-3 2.3S9.5 5 9 3.5z"/>'),
  tool: icon('<path d="M14 6.5a4 4 0 0 0 5 5l-9 9a2.1 2.1 0 0 1-3-3l9-9a4 4 0 0 0-2-2z"/>'),
  food: icon('<path d="M3.5 12h17a8.5 6.5 0 0 1-17 0z"/><path d="M9.5 20.5h5"/><path d="M10 4c-.8 1 .8 2 0 3M14 4c-.8 1 .8 2 0 3"/>'),
  raw: icon('<path d="M4 15l4-7 5 2 5-3 2 8-6 4H7z"/>'),
};

export const CRAFT_STATION_ICONS = {
  workbench: icon('<path d="M3 9h18v3H3z"/><path d="M5 12v8M19 12v8M5 16h14"/><path d="M9 9V6.5h3.5V9"/>'),
  furnace: icon('<path d="M5 21c0-7 2-11 4-14h6c2 3 4 7 4 14z"/><path d="M9.5 21v-3a2.5 2.5 0 0 1 5 0v3M9 4h6"/>'),
  forge: icon('<path d="M8 7h12v4h-4.5c0 2 1 3.5 2.5 4.5V19H7v-3.5c1.5-1 2.5-2.5 2.5-4.5C6 11 4 10 3 7z"/>'),
  fire: icon('<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.2 1-3.6 2.2-4.6.2 1.6.9 2.6 1.8 3 0-3.2.4-5.8 1-8.4z"/><path d="M5 21h14"/>'),
};

export const CRAFT_ICONS = {
  ok: icon('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 3),
  no: icon('<path d="M7 7l10 10M17 7L7 17"/>', 3),
  close: icon('<path d="M6 6l12 12M18 6L6 18"/>', 1.6),
  clock: icon('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  search: icon('<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>'),
  minus: icon('<path d="M6 12h12"/>', 2.2),
  plus: icon('<path d="M6 12h12M12 6v12"/>', 2.2),
  fold: icon('<path d="M9 6l6 6-6 6"/>', 2.2),
  rain: icon('<path d="M12 3.5c3 4 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2.5-6 5.5-10z"/>'),
};

export { icon as lineIcon };
