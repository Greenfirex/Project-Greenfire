// Znamení seslaného kouzla — nad hlavou postavy se rozsvítí znak kouzla, roste, stoupá a rozplyne se.
// Kreslí se přes všechno, aby ho neschovala koruna ani střecha. Po zmizení ho scéna uklidí.
import '@babylonjs/core/Sprites/spriteSceneComponent';
import { SpriteManager } from '@babylonjs/core/Sprites/spriteManager';
import { Sprite } from '@babylonjs/core/Sprites/sprite';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color4 } from '@babylonjs/core/Maths/math.color';

const TEXTURE_SIZE = 256;
const SIGN_SHARE = 0.7;
const STROKE = 1.8;
const CORE_STROKE = 0.6;
const CORE_COLOR = '#fff6da';
const GLOW_BLUR = 22;
const ON_TOP = 1;
const SECONDS = 1.8;
const APPEAR = 0.25;
const DISSOLVE_FROM = 0.9;
const SIZE = { start: 0.45, held: 0.8, end: 1.5 };
const HEIGHT = 2.35;
const RISE = 0.35;

function signTexture(scene, ink) {
  const texture = new DynamicTexture('spellFlashTexture', TEXTURE_SIZE, scene, false);
  const ctx = texture.getContext();
  const scale = (TEXTURE_SIZE * SIGN_SHARE) / 24;
  const path = new window.Path2D(ink.sign);
  ctx.clearRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  ctx.translate(TEXTURE_SIZE / 2 - 12 * scale, TEXTURE_SIZE / 2 - 12 * scale);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = ink.color;
  ctx.shadowBlur = GLOW_BLUR;
  ctx.strokeStyle = ink.color;
  ctx.lineWidth = STROKE;
  ctx.stroke(path);
  ctx.stroke(path);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = CORE_COLOR;
  ctx.lineWidth = CORE_STROKE;
  ctx.stroke(path);
  texture.hasAlpha = true;
  texture.update();
  return texture;
}

export function createSpellFlash(holder, ink) {
  const scene = holder.getScene();
  const manager = new SpriteManager('spellFlash', null, 1, TEXTURE_SIZE, scene);
  manager.texture = signTexture(scene, ink);
  manager.renderingGroupId = ON_TOP;
  manager.disableDepthWrite = true;
  manager.isPickable = false;
  const sprite = new Sprite('spellFlash', manager);
  sprite.color = new Color4(1, 1, 1, 0);
  let age = 0;

  const place = () => {
    const shown = Math.min(1, age / APPEAR);
    const gone = Math.max(0, Math.min(1, (age - DISSOLVE_FROM) / (SECONDS - DISSOLVE_FROM)));
    sprite.size = SIZE.start + (SIZE.held - SIZE.start) * shown + (SIZE.end - SIZE.held) * gone;
    sprite.color.a = shown * (1 - gone);
    if (!holder.isDisposed()) {
      sprite.position.copyFrom(holder.position);
      sprite.position.y += HEIGHT + RISE * (age / SECONDS);
    }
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
      manager.dispose();
    },
  };
}
