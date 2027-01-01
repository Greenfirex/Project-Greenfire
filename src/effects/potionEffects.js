// Co je na postavě vidět po lektvaru: proužky větru s lístky za patami, rudé jiskry od rukou, zelené bublinky a červené jiskření při vyléčení.
// Trvalé účinky kreslí, jen dokud je scéna hlásí; bublinky a jiskření léčení trvají chvilku po vypití.
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { fireParticleTexture } from './fireParticles.js';
import { sparkleTexture } from '../systems/world/pickupSparkleSystem.js';

const TEXTURE_SIZE = 64;
const REAL_SECONDS = 1 / 60;
const PACE_FROM = 1.8;
const PACE_FULL = 4.5;
const PACE_TELEPORT = 15;
const PACE_BLEND = 8;
const BEHIND = 0.3;
const HEEL_SPREAD = 0.24;
const WIND_RATE = 34;
const LEAF_RATE = 2.2;
const EMBER_RATE = 7;
const EMBER_STRIKE_RATE = 45;
const HAND_SPREAD = 0.07;

const WIND = {
  capacity: 40, size: [0.03, 0.045], stretch: [14, 24], life: [0.22, 0.4], power: [0.4, 0.9],
  colors: [[0.94, 0.98, 1, 0.6], [0.8, 0.93, 1, 0.45], [0.85, 0.95, 1, 0]],
};
const LEAVES = {
  capacity: 12, size: [0.16, 0.23], life: [0.8, 1.3], power: [0.6, 1.1], gravity: -1.3, spin: 5,
  colors: [[0.5, 0.68, 0.25, 1], [0.72, 0.68, 0.28, 1], [0.6, 0.65, 0.25, 0]],
};
const EMBERS = {
  capacity: 50, size: [0.03, 0.05], stretch: [3, 6], life: [0.3, 0.6], power: [0.6, 1.5], gravity: 0.6, drift: 0.9,
  colors: [[1, 0.5, 0.22, 1], [1, 0.16, 0.08, 1], [0.6, 0, 0, 0]],
};
const BUBBLES = {
  capacity: 40, size: [0.08, 0.17], life: [0.8, 1.3], power: [0.5, 1], drift: 0.2, spread: 0.38, height: [0.2, 1.3],
  colors: [[0.45, 0.95, 0.35, 0.95], [0.3, 0.8, 0.4, 0.9], [0.5, 1, 0.5, 0]],
};
const HEALING = {
  capacity: 60, size: [0.1, 0.2], life: [0.6, 1], power: [0.7, 1.4], drift: 0.1, spread: 0.36, height: [0.1, 1.3], spin: 1,
  colors: [[1, 0.4, 0.42, 1], [1, 0.65, 0.6, 1], [1, 0.3, 0.35, 0]],
};
const PUFFS = {
  heal: { layer: 'healing', rate: 42, seconds: 0.7 },
  guard: { layer: 'bubbles', rate: 20, seconds: 0.9 },
  blocked: { layer: 'bubbles', rate: 30, seconds: 0.3 },
};

const between = (low, high) => low + Math.random() * (high - low);

function drawnTexture(scene, name, draw) {
  const texture = new DynamicTexture(name, TEXTURE_SIZE, scene, false);
  const ctx = texture.getContext();
  ctx.clearRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  draw(ctx, TEXTURE_SIZE / 2);
  texture.hasAlpha = true;
  texture.update();
  return texture;
}

function drawLeaf(ctx, half) {
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(half, 4);
  ctx.quadraticCurveTo(half + 24, half, half, TEXTURE_SIZE - 6);
  ctx.quadraticCurveTo(half - 24, half, half, 4);
  ctx.fill();
  ctx.strokeStyle = '#aaa';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(half, 10);
  ctx.lineTo(half, TEXTURE_SIZE - 2);
  ctx.stroke();
}

function drawBubble(ctx, half) {
  const body = ctx.createRadialGradient(half, half, half * 0.3, half, half, half * 0.9);
  body.addColorStop(0, 'rgba(255, 255, 255, 0.15)');
  body.addColorStop(0.75, 'rgba(255, 255, 255, 0.45)');
  body.addColorStop(0.9, 'rgba(255, 255, 255, 1)');
  body.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = body;
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(half * 0.7, half * 0.65, half * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

export default class PotionEffects {

  constructor(scene) {
    this.s = scene;
    this.spot = new Vector3();
    this.last = null;
    this.heading = new Vector3(0, 0, 1);
    this.pace = 0;
    this.hands = [];
    this.puff = null;
    this.layers = {
      wind: this.makeLayer('potionWind', fireParticleTexture(scene, 'potionWindTexture'), WIND),
      leaves: this.makeLayer('potionLeaves', drawnTexture(scene, 'potionLeafTexture', drawLeaf), LEAVES),
      embers: this.makeLayer('potionEmbers', fireParticleTexture(scene, 'potionEmberTexture'), EMBERS),
      bubbles: this.makeLayer('potionBubbles', drawnTexture(scene, 'potionBubbleTexture', drawBubble), BUBBLES),
      healing: this.makeLayer('potionHealing', sparkleTexture(scene, 'potionHealingTexture'), HEALING),
    };
    this.trailBehind(this.layers.wind, 0.04, 0.55, 0);
    this.trailBehind(this.layers.leaves, 0.05, 0.3, 1.2);
    this.layers.embers.startPositionFunction = (world, position) => {
      const hand = this.hands[Math.floor(Math.random() * this.hands.length)] || this.spot;
      position.set(hand.x + between(-HAND_SPREAD, HAND_SPREAD), hand.y + between(-HAND_SPREAD, HAND_SPREAD), hand.z + between(-HAND_SPREAD, HAND_SPREAD));
    };
  }

  makeLayer(name, texture, look) {
    const system = new ParticleSystem(name, look.capacity, this.s);
    const [spread, drift, spin] = [look.spread || 0, look.drift || 0, look.spin || 0];
    const [low, high] = look.height || [0, 0];
    system.particleTexture = texture;
    system.emitter = this.spot;
    system.minEmitBox = new Vector3(-spread, low, -spread);
    system.maxEmitBox = new Vector3(spread, high, spread);
    system.direction1 = new Vector3(-drift, 1, -drift);
    system.direction2 = new Vector3(drift, 1, drift);
    system.gravity = new Vector3(0, look.gravity || 0, 0);
    [system.minSize, system.maxSize] = look.size;
    [system.minLifeTime, system.maxLifeTime] = look.life;
    [system.minEmitPower, system.maxEmitPower] = look.power;
    if (look.stretch) {
      system.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED;
      [system.minScaleY, system.maxScaleY] = look.stretch;
    }
    if (spin) {
      system.maxInitialRotation = Math.PI * 2;
      system.minAngularSpeed = -spin;
      system.maxAngularSpeed = spin;
    }
    system.updateSpeed = REAL_SECONDS;
    system.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    system.emitRate = 0;
    system.metadata = { colors: look.colors };
    this.tint(system, 1);
    system.start();
    return system;
  }

  tint(system, light) {
    const [first, second, dead] = system.metadata.colors.map(([r, g, b, a]) => new Color4(r * light, g * light, b * light, a));
    system.color1 = first;
    system.color2 = second;
    system.colorDead = dead;
  }

  trailBehind(system, low, high, lift) {
    system.startPositionFunction = (world, position) => {
      const side = between(-HEEL_SPREAD, HEEL_SPREAD);
      const back = BEHIND * Math.random();
      position.set(
        this.spot.x - this.heading.x * back + this.heading.z * side,
        this.spot.y + between(low, high),
        this.spot.z - this.heading.z * back - this.heading.x * side,
      );
    };
    system.startDirectionFunction = (world, direction) => {
      const sway = lift ? between(-0.5, 0.5) : 0;
      direction.set(sway - this.heading.x, lift * Math.random(), sway - this.heading.z);
    };
  }

  burst(kind) {
    this.puff = { ...PUFFS[kind] };
  }

  measurePace(dt, position) {
    const before = this.last;
    this.last = position.clone();
    if (!before || !(dt > 0)) return;
    const dx = position.x - before.x;
    const dz = position.z - before.z;
    const length = Math.hypot(dx, dz);
    const speed = length / dt;
    if (speed > PACE_TELEPORT) {
      this.pace = 0;
      return;
    }
    this.pace += (speed - this.pace) * Math.min(1, dt * PACE_BLEND);
    if (speed > PACE_FROM / 2) this.heading.set(dx / length, 0, dz / length);
  }

  update(dt, position, { look, light, hands, striking, outdoors }) {
    this.measurePace(dt, position);
    this.spot.copyFrom(position);
    this.hands = hands;
    const { wind, leaves, embers } = this.layers;
    const pace = look === 'wind' ? Math.max(0, Math.min(1, (this.pace - PACE_FROM) / (PACE_FULL - PACE_FROM))) : 0;
    wind.emitRate = WIND_RATE * pace;
    leaves.emitRate = outdoors ? LEAF_RATE * pace : 0;
    if (pace) {
      this.tint(wind, light);
      this.tint(leaves, light);
    }
    embers.emitRate = look === 'rage' ? (striking ? EMBER_STRIKE_RATE : EMBER_RATE) : 0;
    this.updatePuff(dt);
  }

  updatePuff(dt) {
    const { puff } = this;
    if (puff) puff.seconds -= dt;
    if (puff && puff.seconds <= 0) this.puff = null;
    for (const name of ['bubbles', 'healing']) this.layers[name].emitRate = this.puff?.layer === name ? this.puff.rate : 0;
  }

  rest() {
    this.last = null;
    this.pace = 0;
    for (const layer of Object.values(this.layers)) layer.emitRate = 0;
  }
}
