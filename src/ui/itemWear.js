// Pruh výdrže na políčku předmětu (třeba načatá pochodeň) — kolik zbývá, v dešti zmodrá.
// Scéna dává mapu { klíč předmětu: { share, wet, text } }; pruhy se dají posunout bez překreslení políček.
const widthOf = (state) => `${(Math.max(0, Math.min(1, state.share)) * 100).toFixed(1)}%`;

export function wearSign(wear, withText) {
  return JSON.stringify(Object.entries(wear || {}).map(([key, state]) => [key, state.wet, withText ? state.text : '']));
}

export function wearBar(key, wear) {
  const state = wear && wear[key];
  if (!state) return null;
  const bar = document.createElement('span');
  bar.className = `item-wear${state.wet ? ' is-wet' : ''}`;
  bar.dataset.item = key;
  const fill = document.createElement('i');
  fill.style.width = widthOf(state);
  bar.appendChild(fill);
  return bar;
}

export function refreshWearBars(root, wear) {
  if (!root) return;
  for (const bar of root.querySelectorAll('.item-wear')) {
    const state = wear && wear[bar.dataset.item];
    if (state) bar.firstChild.style.width = widthOf(state);
  }
}
