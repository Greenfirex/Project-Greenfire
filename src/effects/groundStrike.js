// Dopad těžké zbraně na zem — podél čepele vyletí prach a kamínky a v zemi zůstane na chvíli rýha s prasklinami.
// Barvu prachu a kamínků určuje povrch (hlína, písek, kámen, dřevo); částice samy nesvítí, proto dostávají i světlo okolí.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { fireParticleTexture } from './fireParticles.js';
import { createGroundPaint } from './paintedEffects.js';

const POOL = 3;
const MAX_CRACKS = 8;
const FRAME = 1 / 60;
const BLADE = 0.75;
const CRACK = { size: 0.75, hold: 9, fade: 4, back: 0.13 };
const SURFACES = {
  earth: { dust: [0.62, 0.53, 0.4], chips: [0.3, 0.22, 0.14] },
  sand: { dust: [0.84, 0.75, 0.57], chips: [0.68, 0.56, 0.39] },
  stone: { dust: [0.6, 0.58, 0.54], chips: [0.42, 0.41, 0.39] },
  wood: { dust: [0.56, 0.47, 0.36], chips: [0.45, 0.31, 0.18] },
};
const DUST = {
  name: 'strikeDust', count: 60, size: [0.3, 0.65], life: [0.7, 1.5], power: [0.8, 2.2], gravity: -0.25, drag: 0.05, alpha: 0.55,
  ways: [[-1, 0.25, -0.3], [1, 0.9, 0.5]], grow: 1.9,
};
const CHIPS = {
  name: 'strikeChips', count: 44, size: [0.05, 0.12], life: [0.45, 0.8], power: [1.6, 3.8], gravity: -9.8, drag: 0, alpha: 1,
  ways: [[-0.7, 0.8, -0.2], [0.7, 1.5, 0.7]], grow: 1,
};

function chipTexture(scene) {
  const texture = new DynamicTexture('strikeChipTexture', 32, scene, false);
  const ctx = texture.getContext();
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  for (const [x, y] of [[5, 13], [14, 4], [26, 8], [28, 20], [18, 28], [8, 24]]) ctx.lineTo(x, y);
  ctx.fill();
  ctx.fillStyle = '#aaa';
  ctx.beginPath();
  for (const [x, y] of [[28, 20], [18, 28], [8, 24], [17, 18]]) ctx.lineTo(x, y);
  ctx.fill();
  texture.hasAlpha = true;
  texture.update();
  return texture;
}

function jagged(ctx, points, width) {
  const left = [];
  const right = [];
  points.forEach(([x, y], index) => {
    const [ax, ay] = points[Math.max(0, index - 1)];
    const [bx, by] = points[Math.min(points.length - 1, index + 1)];
    const length = Math.hypot(bx - ax, by - ay) || 1;
    const half = (width * Math.sin((Math.PI * (index + 0.25)) / (points.length - 0.5))) / 2;
    left.push([x - ((by - ay) / length) * half, y + ((bx - ax) / length) * half]);
    right.unshift([x + ((by - ay) / length) * half, y - ((bx - ax) / length) * half]);
  });
  ctx.beginPath();
  for (const [x, y] of [...left, ...right]) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
}

function crackTexture(scene) {
  const texture = new DynamicTexture('strikeCrackTexture', 256, scene, true);
  const ctx = texture.getContext();
  ctx.clearRect(0, 0, 256, 256);
  const main = [[126, 226], [131, 196], [124, 168], [132, 138], [126, 108], [131, 80], [125, 54], [129, 26]];
  const branches = [
    [[131, 72], [146, 62], [151, 50]],
    [[126, 92], [107, 84], [99, 72]],
    [[130, 118], [150, 113], [160, 102]],
    [[130, 144], [108, 139], [97, 128]],
    [[125, 172], [145, 169], [153, 161]],
    [[130, 196], [113, 193], [106, 186]],
  ];
  ctx.fillStyle = 'rgba(46, 36, 26, 0.3)';
  jagged(ctx, main, 58);
  ctx.fillStyle = 'rgba(30, 23, 16, 0.55)';
  jagged(ctx, main, 34);
  ctx.fillStyle = 'rgba(22, 16, 11, 0.85)';
  jagged(ctx, main, 20);
  ctx.fillStyle = 'rgba(30, 22, 15, 0.65)';
  for (const branch of branches) jagged(ctx, branch, 7);
  texture.hasAlpha = true;
  texture.update();
  return texture;
}

function shade([red, green, blue], light, alpha) {
  return new Color4(red * light, green * light, blue * light, alpha);
}

export default class GroundStrikes {

  constructor(scene) {
    this.scene = scene;
    this.textures = null;
    this.pool = [];
    this.cursor = 0;
    this.cracks = [];
  }

  makeLayer(look, emitter, texture) {
    const system = new ParticleSystem(look.name, look.count * 2, this.scene);
    system.particleTexture = texture;
    system.emitter = emitter;
    system.minLifeTime = look.life[0];
    system.maxLifeTime = look.life[1];
    system.minEmitPower = look.power[0];
    system.maxEmitPower = look.power[1];
    system.gravity = new Vector3(0, look.gravity, 0);
    system.direction1 = Vector3.FromArray(look.ways[0]);
    system.direction2 = Vector3.FromArray(look.ways[1]);
    system.minInitialRotation = 0;
    system.maxInitialRotation = Math.PI * 2;
    system.minAngularSpeed = -4 * (look.grow === 1 ? 2 : 0.2);
    system.maxAngularSpeed = -system.minAngularSpeed;
    if (look.drag) system.addDragGradient(0, look.drag);
    if (look.grow !== 1) {
      system.addSizeGradient(0, look.size[0], look.size[1]);
      system.addSizeGradient(1, look.size[0] * look.grow, look.size[1] * look.grow);
    }
    system.updateSpeed = FRAME;
    system.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    system.emitRate = 0;
    system.manualEmitCount = 0;
    system.start();
    return { look, system };
  }

  nextBurst() {
    if (this.pool.length < POOL) {
      if (!this.textures) this.textures = { dust: fireParticleTexture(this.scene, 'strikeDustTexture'), chips: chipTexture(this.scene) };
      const emitter = new TransformNode(`groundStrike_${this.pool.length}`, this.scene);
      this.pool.push({
        emitter,
        dust: this.makeLayer(DUST, emitter, this.textures.dust),
        chips: this.makeLayer(CHIPS, emitter, this.textures.chips),
      });
      return this.pool[this.pool.length - 1];
    }
    this.cursor = (this.cursor + 1) % POOL;
    return this.pool[this.cursor];
  }

  strike({ x, y, z, yaw, scale = 1, level = 0, light = 1, surface = 'earth' }, groundAt) {
    const burst = this.nextBurst();
    const colors = SURFACES[surface];
    burst.emitter.position.set(x, y, z);
    burst.emitter.rotation.y = yaw;
    burst.emitter.computeWorldMatrix(true);
    for (const [part, { look, system }] of [['dust', burst.dust], ['chips', burst.chips]]) {
      system.metadata = { particleLevel: level };
      system.minEmitBox = new Vector3(-0.06, 0.02, -BLADE * scale);
      system.maxEmitBox = new Vector3(0.06, 0.06, 0.08);
      system.minSize = look.size[0] * scale;
      system.maxSize = look.size[1] * scale;
      system.color1 = shade(colors[part], light, look.alpha);
      system.color2 = shade(colors[part], light * 0.8, look.alpha);
      system.colorDead = shade(colors[part], light * 0.9, 0);
      system.manualEmitCount = Math.round(look.count * scale);
    }
    const back = CRACK.back * scale;
    const at = { x: x - Math.sin(yaw) * back, y, z: z - Math.cos(yaw) * back };
    if (this.cracks.length >= MAX_CRACKS) this.cracks.shift().dispose();
    this.cracks.push(createGroundPaint(this.scene, 'strikeCrack', crackTexture, at, groundAt, { ...CRACK, size: CRACK.size * scale, turn: -yaw }));
  }

  update(seconds) {
    for (const crack of this.cracks) crack.update(seconds);
    const over = this.cracks.filter((crack) => crack.done());
    if (!over.length) return;
    this.cracks = this.cracks.filter((crack) => !over.includes(crack));
    for (const crack of over) crack.dispose();
  }

  clear() {
    for (const crack of this.cracks) crack.dispose();
    this.cracks = [];
  }
}
