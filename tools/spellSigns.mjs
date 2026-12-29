// Malované znaky kouzel (znak nad hlavou), bílý kouzelný kruh, který hra obarví, a ikonky ledu a blesku v ruce.
// Spuštění z kořene projektu: node tools/spellSigns.mjs. Znaky a barvy bere z ink ve spells.js; led a blesk z obrázků od spellTextures.mjs.
import sharp from 'sharp';
import { SPELLS } from '../src/data/catalogs/spells.js';
import { RUNE_INK } from '../src/data/catalogs/runes.js';
import { signDefs, signLayers, magicCircle, mix } from './spellArt.mjs';

const EFFECTS = 'public/assets/effects/';
const ICONS = 'public/assets/ui/items/';
const SIZE = 512;
const ICON = 256;
const svg = (size, view, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${size}" height="${size}" viewBox="${view}">${body}</svg>`);
const save = (image, file) => image.png({ compressionLevel: 9 }).toFile(file);

for (const [key, { ink }] of [...Object.entries(SPELLS), ['rune', { ink: RUNE_INK }]]) {
  await save(sharp(svg(256, '-3 -3 30 30', `<defs>${signDefs(ink.color)}</defs>${signLayers(ink)}`)), `${EFFECTS}spell_sign_${key}.png`);
}

const circle = magicCircle('#ffffff');
await save(sharp(svg(SIZE, '-256 -256 512 512', `<defs><filter id="b" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="6"/></filter></defs><g filter="url(#b)" opacity="0.7">${circle}</g>${circle}`)), `${EFFECTS}spell_circle.png`);

const spark = async (frame, size, turn, opacity) => {
  const cut = await sharp(`${EFFECTS}lightning_spark.png`).extract({ left: frame * 256, top: 0, width: 256, height: 256 })
    .rotate(turn, { background: { r: 60, g: 110, b: 255, alpha: 0 } }).resize(size, size).png().toBuffer();
  const faded = await sharp(cut).composite([{ input: Buffer.from([0, 0, 0, Math.round(255 * opacity)]), raw: { width: 1, height: 1, channels: 4 }, tile: true, blend: 'dest-in' }]).png().toBuffer();
  const at = Math.round((ICON - size) / 2);
  return at >= 0 ? { input: faded, left: at, top: at } : { input: await sharp(faded).extract({ left: -at, top: -at, width: ICON, height: ICON }).png().toBuffer(), left: 0, top: 0 };
};
const orb = svg(ICON, '0 0 256 256', `<defs>
  <radialGradient id="body" cx="0.42" cy="0.38" r="0.66"><stop offset="0" stop-color="#8fc4ff"/><stop offset="0.35" stop-color="#3a62e0"/><stop offset="0.75" stop-color="#1c1f86"/><stop offset="1" stop-color="#0c0a44"/></radialGradient>
  <radialGradient id="halo"><stop offset="0.6" stop-color="#4f7dff" stop-opacity="0.75"/><stop offset="1" stop-color="#4f7dff" stop-opacity="0"/></radialGradient>
  <radialGradient id="rim" cx="0.5" cy="0.5" r="0.5"><stop offset="0.8" stop-color="#9fd4ff" stop-opacity="0"/><stop offset="1" stop-color="#b9e2ff" stop-opacity="0.95"/></radialGradient></defs>
  <circle cx="128" cy="128" r="126" fill="url(#halo)"/><circle cx="128" cy="128" r="88" fill="url(#body)"/><circle cx="128" cy="128" r="88" fill="url(#rim)"/>
  <ellipse cx="98" cy="82" rx="30" ry="17" transform="rotate(-35 98 82)" fill="#fff" opacity="0.35"/>`);
const edge = svg(ICON, '0 0 256 256', '<defs><radialGradient id="e"><stop offset="0.76" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><circle cx="128" cy="128" r="128" fill="url(#e)"/>');
await save(sharp(orb).composite([await spark(1, 300, 20, 0.7), await spark(2, 250, 0, 1), await spark(0, 240, 65, 1), { input: edge, blend: 'dest-in' }]), `${ICONS}chain_lightning.png`);

const ice = (await sharp(`${EFFECTS}ice_surface.jpg`).toBuffer()).toString('base64');
const SIDES = 6;
const RINGS = [[-1, 0], [-0.7, 0.7], [0.32, 1], [1, 0]];
function shard({ x, y, turn, length, width, roll }) {
  const point = (ring, side) => {
    const a = ((side + roll) / SIDES) * Math.PI * 2;
    return [Math.cos(a) * RINGS[ring][1] * width + (ring === 3 ? width * 0.18 : 0), -RINGS[ring][0] * length - Math.sin(a) * RINGS[ring][1] * width * 0.3, Math.sin(a)];
  };
  const faces = [];
  for (let ring = 0; ring < 3; ring += 1) {
    for (let side = 0; side < SIDES; side += 1) {
      const middle = ((side + 0.5 + roll) / SIDES) * Math.PI * 2;
      if (Math.sin(middle) > 0.05) continue;
      const corners = [point(ring, side), point(ring, side + 1), point(ring + 1, side + 1), point(ring + 1, side)];
      const light = Math.max(0, Math.min(1, 0.52 - Math.cos(middle) * 0.42 + (ring - 1) * 0.2));
      faces.push({ path: `M${corners.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join('L')}Z`, light });
    }
  }
  const outline = `<g fill="#0e2f5c" stroke="#0e2f5c" stroke-width="7" stroke-linejoin="round">${faces.map((f) => `<path d="${f.path}"/>`).join('')}</g>`;
  const body = faces.map(({ path, light }) => `<path d="${path}" fill="${light > 0.5 ? mix('#4aa8ea', '#f4fdff', (light - 0.5) * 2) : mix('#13498f', '#4aa8ea', light * 2)}"/><path d="${path}" fill="url(#ice)" opacity="0.4"/><path d="${path}" fill="none" stroke="#e9fbff" stroke-width="1.6" stroke-linejoin="round" opacity="0.75"/>`).join('');
  return `<g transform="translate(${x} ${y}) rotate(${turn})">${outline}${body}</g>`;
}
const crystals = [
  { x: 62, y: 128, turn: -34, length: 70, width: 21, roll: 0.2 }, { x: 196, y: 126, turn: 33, length: 74, width: 22, roll: 0.6 },
  { x: 92, y: 118, turn: -15, length: 88, width: 25, roll: 0.4 }, { x: 166, y: 122, turn: 17, length: 82, width: 24, roll: 0.1 },
  { x: 129, y: 122, turn: 1, length: 114, width: 34, roll: 0.35 }, { x: 88, y: 194, turn: -48, length: 44, width: 17, roll: 0.5 }, { x: 170, y: 196, turn: 46, length: 44, width: 17, roll: 0.3 },
];
const glint = (x, y, r) => `<path transform="translate(${x} ${y})" d="M0-${r}Q${r * 0.12}-${r * 0.12} ${r} 0Q${r * 0.12} ${r * 0.12} 0 ${r}Q-${r * 0.12} ${r * 0.12}-${r} 0Q-${r * 0.12}-${r * 0.12} 0-${r}Z" fill="#fff"/>`;
await save(sharp(svg(ICON, '0 0 256 256', `<defs><pattern id="ice" patternUnits="userSpaceOnUse" width="150" height="150"><image width="150" height="150" xlink:href="data:image/jpeg;base64,${ice}"/></pattern>
  <radialGradient id="cold"><stop offset="0" stop-color="#7fd4ff" stop-opacity="0.85"/><stop offset="1" stop-color="#3f9cff" stop-opacity="0"/></radialGradient></defs>
  <circle cx="128" cy="132" r="126" fill="url(#cold)"/>${crystals.map(shard).join('')}${glint(118, 52, 17)}${glint(202, 74, 11)}${glint(50, 84, 9)}`)), `${ICONS}ice_arrow.png`);
