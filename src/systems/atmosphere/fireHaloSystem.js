// Záře kolem plamenů — měkká svítivá skvrna u luceren a pochodní venku, vidět i z dálky; v noci silnější, ve dne skoro nic.
// Kreslí se o kus blíž ke kameře (kamera je kolmá, takže se na obrazovce nepohne), aby ji neuřízl sud nebo prkna pod plamenem.
import '@babylonjs/core/Sprites/spriteSceneComponent';
import { SpriteManager } from '@babylonjs/core/Sprites/spriteManager';
import { Sprite } from '@babylonjs/core/Sprites/sprite';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

const FIREFLIES = 42;
const CAPACITY = 128 + FIREFLIES;
const TEXTURE_SIZE = 64;
const TOWARD_CAMERA = 1.2;

function haloTexture(scene) {
  const texture = new DynamicTexture('fireHaloTexture', TEXTURE_SIZE, scene, false);
  const ctx = texture.getContext();
  const half = TEXTURE_SIZE / 2;
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gradient.addColorStop(0.25, 'rgba(255, 255, 255, 0.45)');
  gradient.addColorStop(0.6, 'rgba(255, 255, 255, 0.12)');
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.clearRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  texture.hasAlpha = true;
  texture.update();
  return texture;
}

export default class FireHaloSystem {

  constructor(scene) {
    this.s = scene;
    this.manager = new SpriteManager('fireHalos', null, CAPACITY, TEXTURE_SIZE, scene);
    this.manager.texture = haloTexture(scene);
    this.manager.blendMode = Constants.ALPHA_ADD;
    this.manager.disableDepthWrite = true;
    this.halos = new Map();
    this.flies = [];
    this.toCamera = new Vector3(0, 0, 0);
  }

  add(source) {
    if (!source || !source.halo || this.halos.has(source)) return;
    const sprite = new Sprite('fireHalo', this.manager);
    sprite.size = source.halo.size;
    sprite.isVisible = false;
    sprite.color = new Color4(0, 0, 0, 0);
    this.halos.set(source, sprite);
  }

  remove(source) {
    const sprite = this.halos.get(source);
    if (!sprite) return;
    sprite.dispose();
    this.halos.delete(source);
  }

  updateFireflies(focus, points, time, night) {
    let used = 0;
    if (focus && !focus.level && night > 0) {
      for (const { x, y, z } of points) {
        const distance = Math.hypot(x - focus.x, z - focus.z);
        if (distance > 16) continue;
        const phase = x * 2.71 + z * 1.49;
        const pulse = Math.max(0, Math.sin(time * 2.4 + phase));
        if (pulse < 0.05) continue;
        if (!this.flies[used]) this.flies.push(new Sprite('firefly', this.manager));
        const sprite = this.flies[used++];
        sprite.isVisible = true;
        sprite.size = 0.12 + pulse * 0.19;
        sprite.position.set(x + Math.sin(time + phase) * 0.61, y + 0.9 + Math.cos(phase + time * 1.57) * 0.47, z + Math.sin(time * 0.73 - phase) * 0.52);
        sprite.color.set(0.82, 1, 0.22, night * pulse * Math.min(1, (16 - distance) / 5));
        if (used === FIREFLIES) break;
      }
    }
    for (let i = used; i < this.flies.length; i++) this.flies[i].isVisible = false;
  }

  update(focus, camera) {
    if (camera) camera.getDirection(Vector3.Forward()).scaleToRef(-TOWARD_CAMERA, this.toCamera);
    const level = focus ? focus.level || 0 : null;
    for (const [source, sprite] of this.halos) {
      const strength = Math.min(1, source.intensity / source.halo.full) * source.halo.strength;
      sprite.isVisible = source.far && !source.room && source.level === level && strength > 0.01;
      if (!sprite.isVisible) continue;
      sprite.position.set(source.x + this.toCamera.x, source.y + this.toCamera.y, source.z + this.toCamera.z);
      const [r, g, b] = source.halo.color;
      sprite.color.set(r, g, b, strength);
    }
  }
}
