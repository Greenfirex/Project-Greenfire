// Obloha podle herního času (0 až 1 za den): kde na své dráze je slunce nebo měsíc, jak moc svítí ráno a den, a barva nebe.
// Používá ho okno s výběrem spánku i výhled během spánku; svítání a soumrak dostane zvenku.
const DAWN_SPAN = 0.09;
const DAY_SPAN = 0.09;
const LOW_SKY = 0.4;
const NIGHT_SKY = [24, 40, 78];
const DAWN_SKY = [226, 140, 92];
const DAY_SKY = [112, 172, 214];

const share = (value) => Math.max(0, Math.min(1, value));
const soft = (value) => share(value) ** 2 * (3 - 2 * share(value));
const wrap = (time) => ((time % 1) + 1) % 1;

export function lowInSky(progress) {
  return Math.max(0, 1 - Math.sin(Math.PI * progress) / LOW_SKY).toFixed(2);
}

export function skyBody(time, { dawn, dusk }) {
  const now = wrap(time);
  if (now >= dawn && now < dusk) return { sun: true, progress: (now - dawn) / (dusk - dawn) };
  return { sun: false, progress: wrap(now - dusk) / (1 - dusk + dawn) };
}

export function skyLight(time, { dawn, dusk }) {
  const now = wrap(time);
  const inside = Math.min(now - dawn, dusk - now);
  return {
    dawn: soft((inside + DAWN_SPAN) / DAWN_SPAN),
    day: soft(inside / DAY_SPAN),
    evening: dusk - now < now - dawn,
  };
}

export function skyColor(time, day) {
  const light = skyLight(time, day);
  const mix = (from, to, t) => from.map((value, index) => value + (to[index] - value) * t);
  const color = mix(mix(NIGHT_SKY, DAWN_SKY, light.dawn), DAY_SKY, light.day);
  return `rgb(${color.map(Math.round).join(' ')})`;
}
