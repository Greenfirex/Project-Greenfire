// Ikony svitků kouzel: Blender vyfotí prázdný svitek zepředu a do listu se nakreslí zaříkadlo se znakem kouzla v prstenci run v barvě inkoustu
// (ink ze spells.js), takže každý svitek v inventáři vypadá jinak. Výsledek public/assets/ui/items/<předmět>.png.
// node tools/scrollIcons.mjs   (Blender bere z proměnné BLENDER, jinak z cesty na tomhle počítači)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { ITEM_TYPES } from '../src/data/catalogs/items.js';
import { getSpell } from '../src/data/catalogs/spells.js';
import { signDefs, signLayers, runeRing, mix } from './spellArt.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const BLENDER = process.env.BLENDER || 'C:/Github/Blender/blender-5.3.0-windows-x64/blender.exe';
const RENDER = 512;
const VIEW = { yaw: 10, pitch: 12 };
const SIGN = { size: 0.42, centerY: 0.5, ring: 0.31, shade: '#4a2c14' };
const ICON = { size: 256, fill: 0.88 };

function renderBlank(model, out) {
  const args = JSON.stringify({ src: model, out, size: RENDER, ...VIEW });
  const run = spawnSync(BLENDER, ['--background', '--factory-startup', '--python', path.join(ROOT, 'tools/bl_icon.py'), '--', args], { windowsHide: true, encoding: 'utf8' });
  if (run.status !== 0 || !fs.existsSync(out)) throw new Error(`Blender selhal: ${run.stderr || run.stdout}`);
}

function signSvg(ink, box) {
  const side = box.height * SIGN.size;
  const scale = side / 24;
  const left = box.left + (box.width - side) / 2;
  const top = box.top + box.height * SIGN.centerY - side / 2;
  const [x, y] = [box.left + box.width / 2, box.top + box.height * SIGN.centerY];
  const ring = box.height * SIGN.ring;
  const dark = mix(ink.color, SIGN.shade, 0.45);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${RENDER}" height="${RENDER}">
  <defs>${signDefs(ink.color)}<radialGradient id="aura"><stop offset="0" stop-color="${ink.color}" stop-opacity="0.6"/><stop offset="1" stop-color="${ink.color}" stop-opacity="0"/></radialGradient></defs>
  <g transform="translate(${x} ${y})">
    <circle r="${ring * 1.25}" fill="url(#aura)"/>
    <g fill="none" stroke="${dark}"><circle r="${ring}" stroke-width="5"/><circle r="${ring * 0.76}" stroke-width="3"/></g>
    ${runeRing({ radius: ring * 0.88, scale: ring * 0.0105, count: 14, stroke: 3.4, color: dark })}
  </g>
  <g transform="translate(${left} ${top}) scale(${scale})">${signLayers(ink, { stroke: 1.9, outline: 1.3, glow: 0.8 })}</g>
</svg>`;
}

async function finish(buffer, out) {
  const trimmed = await sharp(buffer).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
  const { width, height } = trimmed.info;
  const side = Math.round(Math.max(width, height) / ICON.fill);
  const padX = side - width;
  const padY = side - height;
  await sharp(await sharp(trimmed.data).extend({
    top: Math.floor(padY / 2), bottom: Math.ceil(padY / 2), left: Math.floor(padX / 2), right: Math.ceil(padX / 2),
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  }).png().toBuffer()).resize(ICON.size, ICON.size).png().toFile(out);
}

const scrolls = Object.entries(ITEM_TYPES).filter(([, def]) => def.kind === 'scroll' && def.spell);
const scrollModel = scrolls.map(([, def]) => def.read?.hold.model).find(Boolean);
const blanks = new Map();
fs.mkdirSync(path.join(ROOT, 'tools/_temp'), { recursive: true });
for (const [key, def] of scrolls) {
  const ink = getSpell(def.spell)?.ink;
  if (!ink) { console.log(`${key}: kouzlo ${def.spell} nemá ink, přeskakuji`); continue; }
  const model = path.join(ROOT, 'public', def.read?.hold.model || scrollModel);
  if (!blanks.has(model)) {
    const blank = path.join(ROOT, 'tools/_temp', `scrollIcon_${path.basename(model, '.glb')}.png`);
    renderBlank(model, blank);
    const box = (await sharp(blank).trim({ threshold: 1 }).toBuffer({ resolveWithObject: true })).info;
    blanks.set(model, { file: blank, box: { left: -box.trimOffsetLeft, top: -box.trimOffsetTop, width: box.width, height: box.height } });
  }
  const blank = blanks.get(model);
  const drawn = await sharp(blank.file).composite([{ input: Buffer.from(signSvg(ink, blank.box)) }]).png().toBuffer();
  const out = path.join(ROOT, 'public/assets/ui/items', `${key}.png`);
  await finish(drawn, out);
  console.log(`${key}: ${path.relative(ROOT, out)}`);
}
