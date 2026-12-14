// Šestý smysl — měkká pulzující záře na věcech a tvorech kolem postavy. Kreslí se přes všechno, takže prozradí i to,
// co je za skálou, zdí nebo pod korunami. Scéna jen dodá seznam míst.
import '@babylonjs/core/Sprites/spriteSceneComponent';
import { SpriteManager } from '@babylonjs/core/Sprites/spriteManager';
import { Sprite } from '@babylonjs/core/Sprites/sprite';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color4 } from '@babylonjs/core/Maths/math.color';

const CAPACITY = 400;
const TEXTURE_SIZE = 128;
const ON_TOP = 1;
const FADE_SECONDS = 0.6;
const PULSE = { rate: 2.8, amount: 0.18 };
const KINDS = {
  item: { color: [1, 0.86, 0.35], min: 0.65, max: 1.15, share: 1.4, alpha: 0.75 },
  creature: { color: [1, 0.3, 0.22], min: 1.1, max: 2.2, share: 1.1, alpha: 0.85 },
};

function markTexture(scene) {
  const texture = new DynamicTexture('senseMarkTexture', TEXTURE_SIZE, scene, false);
  const ctx = texture.getContext();
  const half = TEXTURE_SIZE / 2;
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gradient.addColorStop(0.14, 'rgba(255, 255, 255, 0.85)');
  gradient.addColorStop(0.3, 'rgba(255, 255, 255, 0.45)');
  gradient.addColorStop(0.65, 'rgba(255, 255, 255, 0.18)');
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.clearRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  texture.hasAlpha = true;
  texture.update();
  return texture;
}

export function createSenseMarks(scene) {
  const manager = new SpriteManager('senseMarks', null, CAPACITY, TEXTURE_SIZE, scene);
  manager.texture = markTexture(scene);
  manager.renderingGroupId = ON_TOP;
  manager.disableDepthWrite = true;
  manager.isPickable = false;
  const sprites = [];
  let level = 0;
  let time = 0;

  return {
    update(seconds, targets, on) {
      time += seconds;
      level = on ? Math.min(1, level + seconds / FADE_SECONDS) : Math.max(0, level - seconds / FADE_SECONDS);
      const count = level > 0 ? Math.min(targets.length, CAPACITY) : 0;
      for (let index = 0; index < count; index += 1) {
        const target = targets[index];
        const kind = KINDS[target.kind];
        if (!sprites[index]) {
          sprites[index] = new Sprite('senseMark', manager);
          sprites[index].color = new Color4(1, 1, 1, 0);
        }
        const sprite = sprites[index];
        const pulse = 1 + Math.sin(time * PULSE.rate + target.x * 1.7 + target.z) * PULSE.amount;
        sprite.isVisible = true;
        sprite.size = Math.max(kind.min, Math.min(kind.max, target.height * kind.share)) * pulse;
        sprite.position.set(target.x, target.y + target.height / 2, target.z);
        sprite.color.set(kind.color[0], kind.color[1], kind.color[2], kind.alpha * level * target.strength);
      }
      for (let index = count; index < sprites.length; index += 1) sprites[index].isVisible = false;
    },
  };
}
