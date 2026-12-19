// Ikony dovedností v okně Dovednosti — jednoduchá kresba jednou linkou, barvu bere z textu.
const icon = (paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const SKILL_ICONS = {
  blade: icon('<path d="M5 19L16 8"/><path d="M14 4h6v6L10 20H4v-6z"/><path d="M7 13l4 4"/>'),
  twoHanded: icon('<path d="M4 21L17 6M7 4Q17 2 21 15L15 9L7 4Z"/>'),
  bow: icon('<path d="M6 3c10 3 10 15 0 18"/><path d="M6 3v18"/><path d="M4 12h16"/><path d="M17 9l3 3-3 3"/>'),
  brawl: icon('<path d="M7 11V7a2 2 0 0 1 4 0v3"/><path d="M11 8a2 2 0 0 1 4 0v3"/><path d="M15 9a2 2 0 0 1 4 0v6a6 6 0 0 1-6 6h-2a5 5 0 0 1-5-5v-4a2 2 0 0 1 4 0"/>'),
  tough: icon('<path d="M12 20C5 15 3 11 3 8a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 3-2 7-9 12z"/>'),
  breath: icon('<path d="M3 9h11a3 3 0 1 0-3-3"/><path d="M3 15h15a3 3 0 1 1-3 3"/>'),
  agile: icon('<path d="M4 18c5-12 11-12 16 0"/><path d="M16 14l4 4 1-5"/>'),
  mule: icon('<path d="M6 8h12v12H6z"/><path d="M9 8V5h6v3"/><path d="M9 13h6"/>'),
};
