// Ikony tlačítek oken — jednoduchá kresba jednou linkou, barvu bere z textu tlačítka.
const icon = (paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const PANEL_ICONS = {
  bag: icon('<path d="M10 4.5a2 2 0 0 1 4 0V6"/><path d="M6.5 10a5.5 5 0 0 1 11 0v9a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2z"/><path d="M6.5 12.5h11"/><rect x="9.5" y="15" width="5" height="3.5" rx="1"/><path d="M6.5 14H4.5v4.5h2M17.5 14h2v4.5h-2"/>'),
  character: icon('<circle cx="12" cy="6.5" r="3"/><path d="M5.5 21v-4.5a6.5 6 0 0 1 13 0V21"/><path d="M9 21v-4M15 21v-4"/>'),
  journal: icon('<path d="M3 5.5c3-1 6-1 9 1 3-2 6-2 9-1V19c-3-1-6-1-9 1-3-2-6-2-9-1z"/><path d="M12 6.5V20"/>'),
  bestiary: icon('<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M8 3v18"/><path d="M11 9l1.5 6M13.5 8l1.5 7M16 9l1 5"/>'),
  map: icon('<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>'),
  skills: icon('<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4l-5.2 2.7 1-5.8L3.5 9.2l5.9-.9z"/><path d="M12 8.5v5"/>'),
  drop: icon('<path d="M12 3.5v10"/><path d="M8 9.5l4 4 4-4"/><path d="M4 20.5h16"/><path d="M7.5 17.5h9"/>'),
  craft: icon('<g transform="rotate(-40 12 12)"><rect x="6" y="2.5" width="12" height="5.5" rx="1"/><path d="M10.8 8v12.5a1.2 1.2 0 0 0 2.4 0V8"/></g>'),
};
