// Zlatý kruh postupu kolem velkého obrázku v panelech (výroba, deník) — prázdná stopa s ryskami, která se plní od nuly do celku.
const RADIUS = 42;
const LENGTH = 2 * Math.PI * RADIUS;
const TICKS = 24;

export function ringSvg(progress = 0) {
  const ticks = Array.from({ length: TICKS }, (_, i) => {
    const angle = (i / TICKS) * Math.PI * 2;
    const at = (r) => `${46 + Math.cos(angle) * r} ${46 + Math.sin(angle) * r}`;
    return `<path class="progress-ring__tick" d="M${at(45)}L${at(46.5)}"/>`;
  }).join('');
  return `<svg class="progress-ring" viewBox="0 0 92 92" aria-hidden="true"><circle class="progress-ring__track" cx="46" cy="46" r="${RADIUS}"/>${ticks}`
    + `<circle class="progress-ring__fill" cx="46" cy="46" r="${RADIUS}" stroke-dasharray="${LENGTH}" stroke-dashoffset="${LENGTH * (1 - progress)}"/></svg>`;
}

export function setRingProgress(root, progress) {
  const fill = root.querySelector('.progress-ring__fill');
  if (fill) fill.setAttribute('stroke-dashoffset', String(LENGTH * (1 - progress)));
}
