// Ikony efektů na postavě — kresba jednou linkou jako ikony oken; barvu (výhoda zeleně, postih červeně) bere z lišty efektů.
// Horší stupeň téhož problému má stejný tvar s prasklinou.
export const icon = (paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const BOWL = '<path d="M3.5 12h17a8.5 6.5 0 0 1-17 0z"/><path d="M9.5 20.5h5"/>';
export const DROP = '<path d="M12 3.5C9.2 7.3 6.5 10.5 6.5 14a5.5 5.5 0 0 0 11 0c0-3.5-2.7-6.7-5.5-10.5z"/>';

export const EFFECT_ICONS = {
  well_fed: icon(`${BOWL}<path d="M6.5 12c1-2.6 3-3.6 5.5-3.6s4.5 1 5.5 3.6"/><path d="M10 3.5c-.8 1 .8 2 0 3M14 3.5c-.8 1 .8 2 0 3"/>`),
  hungry: icon(BOWL),
  starving: icon(`${BOWL}<path d="M12.5 12l-1.4 2.4 1.9 1.4-1 2.4"/>`),
  thirsty: icon(`${DROP}<path d="M8.2 14.8c1.2-.8 2.4.8 3.8 0s2.6-.8 3.8 0"/>`),
  dehydrated: icon(`${DROP}<path d="M12.6 8l-1.6 3.4 2.4 1.6-1.6 3.6"/>`),
  healing: icon('<path d="M12 20s-7.5-4.6-7.5-10a4 4 0 0 1 7.5-2 4 4 0 0 1 7.5 2c0 5.4-7.5 10-7.5 10z"/><path d="M12 11v5M9.5 13.5h5"/>'),
  resting: icon('<path d="M7 4v9h10M7 13v7M17 13v7"/><path d="M12 4h4l-4 4h4"/>'),
  poisoned: icon('<path d="M9.5 3.5h5M10.5 3.5v5.2l-4.8 8.4a2.2 2.2 0 0 0 1.9 3.4h8.8a2.2 2.2 0 0 0 1.9-3.4l-4.8-8.4V3.5"/><path d="M7.8 14h8.4"/><circle cx="10.6" cy="17" r="1"/>'),
};
