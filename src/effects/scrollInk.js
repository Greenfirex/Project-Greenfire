// Kresba kouzla na svitku — na rovnou část pergamenu se z obou stran položí tenká vrstva se zaříkadlem:
// řádky klikyháků inkoustem a uprostřed znak kouzla, který svítí jeho barvou. Každé kouzlo se nakreslí jednou a sdílí se.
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
const INK = 'rgba(58, 34, 18, 0.82)';
const LINES = [0.1, 0.18, 0.26, 0.74, 0.82, 0.9];
const LINE_MARGIN = 0.08;
const GLYPH = { width: [9, 18], height: 9, gap: 5, stroke: 2.2 };
const SIGN = { size: 0.4, stroke: 2.6, glow: 14, level: 2.2 };

const shared = new WeakMap();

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

function drawSign(ctx, ink, stroke) {
  const scale = (SIZE.height * SIGN.size) / 24;
  ctx.save();
  ctx.translate(SIZE.width / 2 - 12 * scale, SIZE.height / 2 - 12 * scale);
  ctx.scale(scale, scale);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = SIGN.stroke;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(new window.Path2D(ink.sign));
  ctx.restore();
}

function texture(scene, name, draw) {
  const made = new DynamicTexture(name, SIZE, scene, true);
  made.hasAlpha = true;
  const ctx = made.getContext();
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
  const ink = spell && spell.ink ? spell.ink : null;
  let material = null;
  if (ink) {
    const random = seeded(spellKey);
    material = new StandardMaterial(`scrollInk_${spellKey}`, scene);
    material.diffuseTexture = texture(scene, `scrollInkLines_${spellKey}`, (ctx) => {
      for (const line of LINES) scribble(ctx, random, SIZE.height * line);
      drawSign(ctx, ink, ink.color);
    });
    material.useAlphaFromDiffuseTexture = true;
    material.emissiveTexture = texture(scene, `scrollInkGlow_${spellKey}`, (ctx) => {
      ctx.shadowColor = ink.color;
      ctx.shadowBlur = SIGN.glow;
      drawSign(ctx, ink, ink.color);
      drawSign(ctx, ink, ink.color);
    });
    material.emissiveTexture.level = SIGN.level;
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
