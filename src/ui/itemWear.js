// Pruh výdrže na políčku předmětu (načatá pochodeň, opotřebená sekera) — kolik zbývá, v dešti zmodrá, rozbitá věc zčervená.
// Scéna dává mapu { klíč předmětu: { share, bag, wet, text } }: share platí pro lištu a výbavu, bag pro batoh; null = bez pruhu.
const widthOf = (value) => `${(Math.max(0, Math.min(1, value)) * 100).toFixed(1)}%`;

export function wearSign(wear, withText) {
  return JSON.stringify(Object.entries(wear || {}).map(([key, state]) => [key, state.wet, state.share === null, state.bag === null, state.share === 0, state.bag === 0, withText ? state.text : '']));
}

export function wearBar(key, wear, part = 'share') {
  const state = wear && wear[key];
  const value = state ? state[part] : null;
  if (!Number.isFinite(value)) return null;
  const bar = document.createElement('span');
  bar.className = `item-wear${state.wet ? ' is-wet' : ''}${value <= 0 ? ' is-broken' : ''}`;
  bar.dataset.item = key;
  bar.dataset.part = part;
  const fill = document.createElement('i');
  fill.style.width = widthOf(value);
  bar.appendChild(fill);
  return bar;
}

export function refreshWearBars(root, wear) {
  if (!root) return;
  for (const bar of root.querySelectorAll('.item-wear')) {
    const state = wear && wear[bar.dataset.item];
    const value = state ? state[bar.dataset.part] : null;
    if (Number.isFinite(value)) bar.firstChild.style.width = widthOf(value);
  }
}
