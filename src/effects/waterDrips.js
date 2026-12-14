// Kapky, které odkapávají z promoklé postavy; čím je sušší, tím jich padá méně.
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { fireParticleTexture } from './fireParticles.js';

const CAPACITY = 60;
const RATE = 14;
const SPREAD = 0.28;
const FROM_HEIGHT = 0.5;
const TO_HEIGHT = 1.5;
const COLOR = [0.72, 0.84, 0.95];

export default class WaterDrips {

  constructor(scene) {
    const system = new ParticleSystem('waterDrips', CAPACITY, scene);
    system.particleTexture = fireParticleTexture(scene, 'waterDripTexture');
    system.emitter = new Vector3();
    system.minEmitBox = new Vector3(-SPREAD, FROM_HEIGHT, -SPREAD);
    system.maxEmitBox = new Vector3(SPREAD, TO_HEIGHT, SPREAD);
    system.direction1 = Vector3.Zero();
    system.direction2 = Vector3.Zero();
    system.gravity = new Vector3(0, -7, 0);
    system.minLifeTime = 0.3;
    system.maxLifeTime = 0.45;
    system.minSize = 0.045;
    system.maxSize = 0.07;
    system.minScaleX = 0.5;
    system.maxScaleX = 0.6;
    system.minScaleY = 1.4;
    system.maxScaleY = 2;
    system.updateSpeed = 0.01;
    system.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    system.emitRate = 0;
    system.start();
    this.system = system;
  }

  update(position, wetness, light) {
    this.system.emitter.copyFrom(position);
    this.system.emitRate = RATE * wetness * wetness;
    const color = new Color4(COLOR[0] * light, COLOR[1] * light, COLOR[2] * light, 0.85);
    this.system.color1 = color;
    this.system.color2 = color;
    this.system.colorDead = new Color4(color.r, color.g, color.b, 0.3);
  }
}
