// Zlatý kosočtverec nad hlavou tvorů, které hráč zrovna potřebuje k úkolu. Kreslí se přes listí a trávu,
// proto scéna dodává jen místa tvorů, které hráč opravdu vidí.
import '@babylonjs/core/Sprites/spriteSceneComponent';
import { SpriteManager } from '@babylonjs/core/Sprites/spriteManager';
import { Sprite } from '@babylonjs/core/Sprites/sprite';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';

const CAPACITY = 40;
const TEXTURE_SIZE = 128;
const SIZE = 0.5;
const RISE = 0.8;
const ON_TOP = 1;
const BOB = { rate: 2.4, amount: 0.05 };

function markTexture(scene) {
  const texture = new DynamicTexture('questMarkTexture', TEXTURE_SIZE, scene, true);
  const ctx = texture.getContext();
  const half = TEXTURE_SIZE / 2;
  const diamond = (reach) => {
    ctx.beginPath();
    ctx.moveTo(half, half - reach);
    ctx.lineTo(half + reach * 0.7, half);
    ctx.lineTo(half, half + reach);
    ctx.lineTo(half - reach * 0.7, half);
    ctx.closePath();
  };
  ctx.clearRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  ctx.lineJoin = 'round';
  diamond(half * 0.78);
  ctx.fillStyle = '#ffd257';
  ctx.strokeStyle = '#3a2508';
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.fill();
  diamond(half * 0.4);
  ctx.fillStyle = '#fff2bd';
  ctx.fill();
  texture.hasAlpha = true;
  texture.update();
  return texture;
}

export function createQuestMarks(scene) {
  const manager = new SpriteManager('questMarks', null, CAPACITY, TEXTURE_SIZE, scene);
  manager.texture = markTexture(scene);
  manager.renderingGroupId = ON_TOP;
  manager.disableDepthWrite = true;
  manager.fogEnabled = false;
  manager.isPickable = false;
  const sprites = [];
  let time = 0;

  return {
    update(seconds, spots) {
      time += seconds;
      const count = Math.min(spots.length, CAPACITY);
      for (let index = 0; index < count; index += 1) {
        const spot = spots[index];
        if (!sprites[index]) {
          sprites[index] = new Sprite('questMark', manager);
          sprites[index].size = SIZE;
        }
        sprites[index].isVisible = true;
        sprites[index].position.set(spot.x, spot.y + RISE + Math.sin(time * BOB.rate + index) * BOB.amount, spot.z);
      }
      for (let index = count; index < sprites.length; index += 1) sprites[index].isVisible = false;
    },
  };
}
