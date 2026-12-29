// Pírka v barvách papouška, která se pomalu snášejí po jeho vyplašení. V noci jsou tmavší, aby nesvítila.
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

const COUNTS = [4, 1, 3];
const CAPACITY = 50;
const TEXTURE_SIZE = 64;
const NIGHT_LIGHT = 0.25;

export default class FeatherBurst {

  constructor(scene) {
    this.texture = this.draw(scene);
    this.layers = COUNTS.map((count, index) => this.makeLayer(scene, `parrotFeathers_${index}`));
  }

  draw(scene) {
    const texture = new DynamicTexture('parrotFeather', TEXTURE_SIZE, scene, false);
    const ctx = texture.getContext();
    const middle = TEXTURE_SIZE / 2;
    ctx.clearRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(middle, 2);
    ctx.quadraticCurveTo(middle + 17, 26, middle + 2, 52);
    ctx.lineTo(middle, 62);
    ctx.lineTo(middle - 2, 52);
    ctx.quadraticCurveTo(middle - 17, 26, middle, 2);
    ctx.fill();
    ctx.strokeStyle = '#bbb';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(middle, 8);
    ctx.lineTo(middle, 62);
    ctx.stroke();
    texture.update();
    texture.hasAlpha = true;
    return texture;
  }

  makeLayer(scene, name) {
    const system = new ParticleSystem(name, CAPACITY, scene);
    system.particleTexture = this.texture;
    system.emitter = new Vector3();
    system.minEmitBox = new Vector3(-0.15, 0.1, -0.15);
    system.maxEmitBox = new Vector3(0.15, 0.5, 0.15);
    system.direction1 = new Vector3(-0.8, 0.7, -0.8);
    system.direction2 = new Vector3(0.8, 1.5, 0.8);
    system.minEmitPower = 0.6;
    system.maxEmitPower = 1.1;
    system.gravity = new Vector3(0, -0.9, 0);
    system.minLifeTime = 1.4;
    system.maxLifeTime = 2.4;
    system.minSize = 0.13;
    system.maxSize = 0.2;
    system.minInitialRotation = 0;
    system.maxInitialRotation = Math.PI * 2;
    system.minAngularSpeed = -2.5;
    system.maxAngularSpeed = 2.5;
    system.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    system.emitRate = 0;
    system.manualEmitCount = 0;
    system.metadata = { particleLevel: 0 };
    system.start();
    return system;
  }

  burst(x, y, z, dayness, paints) {
    const light = NIGHT_LIGHT + (1 - NIGHT_LIGHT) * dayness;
    this.layers.forEach((system, index) => {
      const { r, g, b } = Color3.FromHexString(paints[index]).scale(light);
      system.emitter.set(x, y, z);
      system.color1 = new Color4(r, g, b, 1);
      system.color2 = new Color4(r * 0.8, g * 0.8, b * 0.8, 1);
      system.colorDead = new Color4(r, g, b, 0);
      system.manualEmitCount = Math.max(0, system.manualEmitCount) + COUNTS[index];
    });
  }
}
