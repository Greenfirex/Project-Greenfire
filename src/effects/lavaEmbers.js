// Jiskry nad lávou — občas se utrhnou z hladiny, stoupají a cestou zhasnou.
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CELL_SIZE } from '../utils/gridMath.js';
import { fireParticleTexture } from './fireParticles.js';

const CAPACITY = 70;
const RATE = 14;

export function lavaEmbers(scene, { cells, boxes, top, level }) {
  const middle = boxes[Math.floor(boxes.length / 2)];
  const system = new ParticleSystem('lavaEmbers', CAPACITY, scene);
  system.particleTexture = fireParticleTexture(scene, 'lavaEmberTexture');
  system.emitter = new Vector3(middle[0], top, middle[1]);
  system.startPositionFunction = (world, position) => {
    const cell = cells[Math.floor(Math.random() * cells.length)];
    position.set((cell.cx + Math.random() - 0.5) * CELL_SIZE, top, (cell.cz + Math.random() - 0.5) * CELL_SIZE);
  };
  system.color1 = new Color4(1, 0.55, 0.15, 1);
  system.color2 = new Color4(1, 0.34, 0.06, 1);
  system.colorDead = new Color4(0.4, 0.04, 0, 0);
  system.minSize = 0.05;
  system.maxSize = 0.12;
  system.minLifeTime = 1.6;
  system.maxLifeTime = 3.4;
  system.emitRate = RATE;
  system.minEmitPower = 0.7;
  system.maxEmitPower = 1.7;
  system.updateSpeed = 0.01;
  system.direction1 = new Vector3(-0.35, 1, -0.35);
  system.direction2 = new Vector3(0.35, 1, 0.35);
  system.blendMode = ParticleSystem.BLENDMODE_ADD;
  system.metadata = { particleLevel: level, staysInPlace: true };
  system.start();
  return system;
}
