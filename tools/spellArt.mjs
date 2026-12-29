// Společná kresba znaků kouzel pro nástroje: barvy odvozené z inkoustu kouzla, malovaný znak a prstenec run (vše jako SVG).
const RUNES = [
  'M0-8V8M0-8L5-3M0-1L5 4', 'M-4-8V8M4-8V8M-4-2L4 3', 'M0-8V8M-5-4L0-8L5-4', 'M-4 8V-8L4-3L-4 1', 'M-5-8L5 8M5-8L-5 8',
  'M0-8L5 0L0 8L-5 0Z', 'M-4-8V8M-4-8L4-4V8', 'M0-8V8M-5 0H5M-3 8H3', 'M-4-8L4-2L-4 3L4 8', 'M-5 8L0-8L5 8M-3 2H3',
];

const parse = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
export const mix = (from, to, share) => {
  const [a, b] = [parse(from), parse(to)];
  return `#${a.map((value, index) => Math.round(value + (b[index] - value) * share).toString(16).padStart(2, '0')).join('')}`;
};

export function signDefs(color, id = 'sign') {
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="8" y1="2" x2="16" y2="22">
      <stop offset="0" stop-color="${mix(color, '#ffffff', 0.72)}"/><stop offset="0.45" stop-color="${color}"/><stop offset="1" stop-color="${mix(color, '#1a0a2a', 0.35)}"/>
    </linearGradient>
    <filter id="${id}Soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="1.3"/></filter>`;
}

export function signLayers(ink, { stroke = 1.7, outline = 1.5, glow = 0.9, id = 'sign' } = {}) {
  const line = (width, color, extra = '') => `<path d="${ink.sign}" fill="none" stroke="${color}" stroke-width="${width}" ${extra}/>`;
  const dark = mix(ink.color, '#120818', 0.78);
  return `<g stroke-linecap="round" stroke-linejoin="round">
    ${line(stroke + 3, ink.color, `opacity="${glow}" filter="url(#${id}Soft)"`)}
    ${line(stroke + outline, dark)}
    <path d="${ink.sign}" fill="${ink.color}" fill-opacity="${ink.filled ? 1 : 0.22}"/>
    ${line(stroke, `url(#${id})`)}
    ${line(stroke * 0.28, mix(ink.color, '#ffffff', 0.85), 'opacity="0.9" transform="translate(-0.18 -0.22)"')}
  </g>`;
}

export function runeRing({ radius, scale, count, stroke, color, shift = 0 }) {
  return Array.from({ length: count }, (_, index) => {
    const turn = (index / count) * 360;
    return `<path transform="rotate(${turn}) translate(0 ${-radius}) scale(${scale})" d="${RUNES[(index * 7 + shift) % RUNES.length]}" fill="none" stroke="${color}" stroke-width="${stroke / scale}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }).join('');
}

export function magicCircle(color) {
  const ring = (r, width, extra = '') => `<circle r="${r}" fill="none" stroke="${color}" stroke-width="${width}" ${extra}/>`;
  const star = (points, step, r, turn) => {
    const at = (index) => { const a = ((index * step) / points) * Math.PI * 2 + turn; return `${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`; };
    return `<path d="M${Array.from({ length: points }, (_, index) => at(index)).join('L')}Z" fill="none" stroke="${color}" stroke-width="2.6" stroke-linejoin="round" opacity="0.8"/>`;
  };
  const beads = Array.from({ length: 8 }, (_, index) => `<path transform="rotate(${index * 45}) translate(0 -150)" d="M0-11L7 0L0 11L-7 0Z" fill="${color}"/>`).join('');
  const ticks = Array.from({ length: 72 }, (_, index) => `<path transform="rotate(${index * 5})" d="M0-236V-${index % 6 ? 230 : 224}" stroke="${color}" stroke-width="2.4"/>`).join('');
  return `${ring(240, 4)}${ticks}${ring(222, 1.8)}${runeRing({ radius: 195, scale: 2, count: 24, stroke: 3.6, color })}${ring(168, 3.6)}${ring(160, 1.4)}${star(8, 3, 158, 0)}${beads}${ring(84, 2.6)}${ring(76, 1.2)}`;
}
