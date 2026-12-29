// Znamení seslaného kouzla — nad hlavou postavy vyskočí malovaný znak kouzla v prstenci run, prstenec se otáčí, znak stoupá a rozplyne se.
// Kreslí se přes všechno, aby ho neschovala koruna ani střecha. Obrázky vyrábí tools/spellSigns.mjs, warmSpellFlash je načte dopředu.
import '@babylonjs/core/Sprites/spriteSceneComponent';
import { SpriteManager } from '@babylonjs/core/Sprites/spriteManager';
import { Sprite } from '@babylonjs/core/Sprites/sprite';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { SPELL_CIRCLE_TEXTURE, spellSignTexture } from '../data/catalogs/assetPaths.js';

const SIGN_PIXELS = 256;
const RING_PIXELS = 512;
const ON_TOP = 1;
const SECONDS = 2.1;
const APPEAR = 0.32;
const OVERSHOOT = 1.9;
const DISSOLVE_FROM = 1.3;
const SIGN = { start: 0.3, held: 1.15, end: 1.45 };
const RING = { start: 0.2, held: 1.9, end: 3, spin: 0.9, alpha: 0.9 };
const HEIGHT = 2.75;
const RISE = 0.4;

const keptByScene = new WeakMap();

const load = (scene, path) => new Texture(path, scene);

export function warmSpellFlash(scene, key) {
  if (!keptByScene.has(scene)) keptByScene.set(scene, new Map());
  const kept = keptByScene.get(scene);
  for (const path of [spellSignTexture(key), SPELL_CIRCLE_TEXTURE]) {
    if (!kept.has(path)) kept.set(path, load(scene, path));
  }
}

function layer(scene, name, path, pixels, color) {
  const manager = new SpriteManager(name, null, 1, pixels, scene);
  manager.texture = load(scene, path);
  manager.renderingGroupId = ON_TOP;
  manager.disableDepthWrite = true;
  manager.isPickable = false;
  const sprite = new Sprite(name, manager);
  sprite.color = new Color4(color.r, color.g, color.b, 0);
  return { manager, sprite };
}

const popped = (share) => 1 + (OVERSHOOT + 1) * (share - 1) ** 3 + OVERSHOOT * (share - 1) ** 2;

export function createSpellFlash(holder, key, ink) {
  const scene = holder.getScene();
  warmSpellFlash(scene, key);
  const ring = layer(scene, 'spellFlashRing', SPELL_CIRCLE_TEXTURE, RING_PIXELS, Color3.FromHexString(ink.color));
  const sign = layer(scene, 'spellFlashSign', spellSignTexture(key), SIGN_PIXELS, Color3.White());
  let age = 0;

  const place = () => {
    const shown = Math.min(1, age / APPEAR);
    const gone = Math.max(0, Math.min(1, (age - DISSOLVE_FROM) / (SECONDS - DISSOLVE_FROM)));
    for (const [{ sprite }, size, alpha] of [[ring, RING, RING.alpha], [sign, SIGN, 1]]) {
      sprite.size = size.start + (size.held - size.start) * popped(shown) + (size.end - size.held) * gone;
      sprite.color.a = shown * (1 - gone) * alpha;
      if (holder.isDisposed()) continue;
      sprite.position.copyFrom(holder.position);
      sprite.position.y += HEIGHT + RISE * (age / SECONDS);
    }
    ring.sprite.angle = age * RING.spin;
  };
  place();

  return {
    update(seconds) {
      age += seconds;
      place();
    },
    done() {
      return age >= SECONDS;
    },
    dispose() {
      ring.manager.dispose();
      sign.manager.dispose();
    },
  };
}
