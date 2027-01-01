// Kresba kouzla na svitku — na rovnou část pergamenu se z obou stran položí tenká vrstva se zaříkadlem:
// zdobený rámeček, řádky klikyháků inkoustem a uprostřed v prstenci znak kouzla, který svítí jeho barvou a ke konci čtení sílí (lightScrollInk). Každé kouzlo se nakreslí jednou a sdílí se.
// Papír s receptem má místo kouzla misku (NOTE_INKS).
// Rozměry pergamenu (SHEET) sedí na model props/scroll/scroll.glb v jeho vlastních metrech. Postava drží svitek za roli
// svisle a pergamen se rozvíjí do strany, proto se kresba natáčí o čtvrt kola podle toho, kam role míří (turnScrollInk).
// warmScrollInk připraví kresbu dopředu (i program pro grafickou kartu), aby se při prvním čtení neukázala až se zpožděním.
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { getSpell } from '../data/catalogs/spells.js';

const SHEET = { width: 0.128, height: 0.092, y: 0.1, front: 0.0075, back: -0.0175 };
const SIZE = { width: 276, height: 384 };
const SHARPNESS = 2;
const INK = 'rgba(58, 34, 18, 0.82)';
const LINES = [0.095, 0.155, 0.215, 0.785, 0.845, 0.905];
const LINE_MARGIN = 0.1;
const FRAME = { inset: [7, 13], stroke: [3, 1.2], corner: 20 };
const RING = { radius: [98, 78], stroke: [3.4, 2], ticks: 24, aura: 118, auraAlpha: '88' };
const GLYPH = { width: [9, 18], height: 9, gap: 5, stroke: 2 };
const SIGN = { size: 0.31, stroke: 2.4, edge: 1.5, edgeColor: '#2a1710', glow: 14, level: [1.1, 3.4] };

const shared = new WeakMap();
const NOTE_INKS = {
  recipe: { color: '#a8622c', sign: 'M3.5 12h17a8.5 6.5 0 0 1-17 0z M9.5 20.5h5 M9 3.5c-.8 1 .8 2 0 3 M12 3c-.8 1 .8 2 0 3 M15 3.5c-.8 1 .8 2 0 3' },
};

export const RECIPE_INK = 'recipe';

function seeded(text) {
  let state = [...text].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7);
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function scribble(ctx, random, y) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = GLYPH.stroke;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  let x = SIZE.width * LINE_MARGIN;
  const end = SIZE.width * (1 - LINE_MARGIN) - (random() * SIZE.width * 0.18);
  while (x < end) {
    const width = GLYPH.width[0] + random() * (GLYPH.width[1] - GLYPH.width[0]);
    const high = y - GLYPH.height / 2;
    const low = y + GLYPH.height / 2;
    ctx.beginPath();
    const kind = Math.floor(random() * 4);
    if (kind === 0) {
      ctx.moveTo(x, low);
      ctx.lineTo(x + width * 0.35, high);
      ctx.lineTo(x + width * 0.7, low);
      ctx.lineTo(x + width, high + GLYPH.height * random());
    } else if (kind === 1) {
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + width * 0.3, high - 3, x + width * 0.7, low + 3, x + width, y);
    } else if (kind === 2) {
      ctx.moveTo(x, high);
      ctx.lineTo(x, low);
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + width, high, x + width * 0.8, low);
    } else {
      ctx.arc(x + width / 2, y, GLYPH.height * 0.45, Math.PI * random(), Math.PI * (1.4 + random()));
    }
    ctx.stroke();
    x += width + GLYPH.gap;
  }
}

function drawFrame(ctx) {
  ctx.strokeStyle = INK;
  FRAME.inset.forEach((inset, index) => {
    ctx.lineWidth = FRAME.stroke[index];
    ctx.strokeRect(inset, inset, SIZE.width - inset * 2, SIZE.height - inset * 2);
  });
  ctx.fillStyle = INK;
  for (const [x, y, dx, dy] of [[0, 0, 1, 1], [SIZE.width, 0, -1, 1], [0, SIZE.height, 1, -1], [SIZE.width, SIZE.height, -1, -1]]) {
    const [left, top] = [x + dx * FRAME.inset[0], y + dy * FRAME.inset[0]];
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(left + dx * FRAME.corner, top);
    ctx.lineTo(left, top + dy * FRAME.corner);
    ctx.fill();
  }
}

function drawAura(ctx, color) {
  const [x, y] = [SIZE.width / 2, SIZE.height / 2];
  const aura = ctx.createRadialGradient(x, y, 0, x, y, RING.aura);
  aura.addColorStop(0, `${color}${RING.auraAlpha}`);
  aura.addColorStop(1, `${color}00`);
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, SIZE.width, SIZE.height);
}

function drawRing(ctx, stroke) {
  ctx.save();
  ctx.translate(SIZE.width / 2, SIZE.height / 2);
  ctx.strokeStyle = stroke;
  RING.radius.forEach((radius, index) => {
    ctx.lineWidth = RING.stroke[index];
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  });
  for (let tick = 0; tick < RING.ticks; tick += 1) {
    const short = tick % 3 ? 6 : 0;
    ctx.beginPath();
    ctx.moveTo(0, -RING.radius[0] + short);
    ctx.lineTo(0, -RING.radius[1] - short);
    ctx.stroke();
    ctx.rotate((Math.PI * 2) / RING.ticks);
  }
  ctx.restore();
}

function drawSign(ctx, ink, stroke, width = SIGN.stroke) {
  const scale = (SIZE.height * SIGN.size) / 24;
  ctx.save();
  ctx.translate(SIZE.width / 2 - 12 * scale, SIZE.height / 2 - 12 * scale);
  ctx.scale(scale, scale);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const path = new window.Path2D(ink.sign);
  ctx.stroke(path);
  if (ink.filled) {
    ctx.fillStyle = stroke;
    ctx.fill(path);
  }
  ctx.restore();
}

function texture(scene, name, draw) {
  const made = new DynamicTexture(name, { width: SIZE.width * SHARPNESS, height: SIZE.height * SHARPNESS }, scene, true);
  made.hasAlpha = true;
  const ctx = made.getContext();
  ctx.scale(SHARPNESS, SHARPNESS);
  ctx.clearRect(0, 0, SIZE.width, SIZE.height);
  draw(ctx);
  made.update();
  return made;
}

function materialFor(scene, spellKey) {
  if (!shared.has(scene)) shared.set(scene, new Map());
  const cache = shared.get(scene);
  if (cache.has(spellKey)) return cache.get(spellKey);
  const spell = getSpell(spellKey);
  const ink = spell && spell.ink ? spell.ink : NOTE_INKS[spellKey] || null;
  let material = null;
  if (ink) {
    const random = seeded(spellKey);
    material = new StandardMaterial(`scrollInk_${spellKey}`, scene);
    material.diffuseTexture = texture(scene, `scrollInkLines_${spellKey}`, (ctx) => {
      drawAura(ctx, ink.color);
      drawFrame(ctx);
      for (const line of LINES) scribble(ctx, random, SIZE.height * line);
      drawRing(ctx, ink.color);
      drawSign(ctx, ink, SIGN.edgeColor, SIGN.stroke + SIGN.edge);
      drawSign(ctx, ink, ink.color);
    });
    material.useAlphaFromDiffuseTexture = true;
    material.emissiveTexture = texture(scene, `scrollInkGlow_${spellKey}`, (ctx) => {
      ctx.shadowColor = ink.color;
      ctx.shadowBlur = SIGN.glow * SHARPNESS;
      drawRing(ctx, ink.color);
      drawSign(ctx, ink, ink.color);
      drawSign(ctx, ink, ink.color);
    });
    material.emissiveTexture.level = SIGN.level[0];
    material.specularColor = Color3.Black();
    material.backFaceCulling = false;
    material.zOffset = -2;
  }
  cache.set(spellKey, material);
  return material;
}

export async function warmScrollInk(scene, spellKey) {
  const material = materialFor(scene, spellKey);
  if (!material) return;
  const plane = CreatePlane('scrollInkWarm', { size: 0.01 }, scene);
  plane.material = material;
  plane.isPickable = false;
  await material.forceCompilationAsync(plane).catch(() => null);
  plane.dispose(false, false);
}

export function lightScrollInk(planes, progress) {
  const share = Math.max(0, Math.min(1, progress));
  for (const plane of planes) plane.material.emissiveTexture.level = SIGN.level[0] + (SIGN.level[1] - SIGN.level[0]) * share;
}

export function turnScrollInk(planes, rollUp) {
  for (const plane of planes) plane.rotation.z = rollUp ? -Math.PI / 2 : Math.PI / 2;
}

export function inkScroll(node, spellKey) {
  const material = materialFor(node.getScene(), spellKey);
  if (!material) return [];
  return [['Front', SHEET.front], ['Back', SHEET.back]].map(([side, z]) => {
    const plane = CreatePlane(`scrollInk${side}`, { width: SHEET.height, height: SHEET.width }, node.getScene());
    plane.material = material;
    plane.parent = node;
    plane.isPickable = false;
    plane.position.set(0, SHEET.y, z);
    return plane;
  });
}
