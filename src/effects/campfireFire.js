// Oheň v táboráku — široký nízký plamen, který se po zapálení postupně rozhořívá a při dohořívání slábne.
// Drží částice a míru rozhoření a hlásí zdroj světla (skutečné světlo přidělí systém světel ohně);
// kde táborák stojí, mu řekne scéna. Strašidelný oheň (`setHaunted`) plynule přejde do zelené i se světlem. V dešti se plamen přikrčí a stoupá z něj pára; uhašení deštěm vypustí oblak páry.
// Z hořícího ohně venku stoupá vysoký sloup kouře, aby byl vidět zdálky; v jeskyni ne, prošel by stropem.
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { fireParticleTexture, fireLayer } from './fireParticles.js';
import { createFlicker, stepFlicker } from '../utils/flicker.js';

const LIT_SECONDS = 7;
const SPUTTER_SECONDS = 1.1;
const SPUTTER_LEVEL = 0.35;
const LIGHT_COLOR = new Color3(1, 0.58, 0.22);
const LIGHT_DAY = 0.9;
const LIGHT_NIGHT = 4.0;
const LIGHT_RANGE = 16;
const LIGHT_OFFSET_Y = 0.75;
const SHADOW_REFRESH_SECONDS = 1.5;
const FLICKER_INTERVAL = 0.14;
const FLICKER_RANGE = [0.78, 1.12];

const CORE = {
  boxHeight: 0.03,
  capacity: 260,
  rate: 110,
  size: [0.14, 0.26],
  life: [0.28, 0.45],
  rise: [0.4, 0.7],
  spread: 0.11,
  drift: 0.12,
  colors: [[1, 0.96, 0.68], [1, 0.82, 0.32], [0.9, 0.3, 0.05]],
};

const TONGUE = {
  boxHeight: 0.03,
  capacity: 150,
  rate: 34,
  size: [0.22, 0.4],
  life: [0.45, 0.8],
  rise: [0.55, 0.95],
  spread: 0.07,
  drift: 0.16,
  colors: [[1, 0.75, 0.25], [1, 0.4, 0.06], [0.35, 0.08, 0.02]],
};

const SPARKS = {
  boxHeight: 0.03,
  capacity: 40,
  rate: 4,
  size: [0.03, 0.06],
  life: [0.7, 1.3],
  rise: [0.9, 1.6],
  spread: 0.06,
  drift: 0.35,
  colors: [[1, 0.9, 0.5], [1, 0.55, 0.15], [0.5, 0.15, 0.05]],
};

const STEAM = {
  boxHeight: 0.05,
  capacity: 120,
  rate: 14,
  size: [0.3, 0.6],
  life: [1.4, 2.4],
  rise: [0.35, 0.6],
  spread: 0.22,
  drift: 0.25,
  colors: [[0.85, 0.86, 0.88], [0.72, 0.74, 0.77], [0.6, 0.62, 0.65]],
};
const STEAM_ALPHA = 0.32;
const STEAM_PUFF = 45;

const SMOKE = {
  boxHeight: 0.2,
  capacity: 110,
  rate: 11,
  size: [0.35, 0.55],
  grow: 5,
  life: [7, 9.5],
  rise: [0.75, 1.05],
  spread: 0.12,
  drift: 0.08,
  colors: [[0.62, 0.62, 0.62], [0.55, 0.55, 0.56], [0.7, 0.7, 0.72]],
};
const SMOKE_ALPHA = 0.2;
const SMOKE_START_Y = 0.7;
const SMOKE_WIND = new Vector3(0.05, 0.02, 0.03);

const HAUNT_SECONDS = 1.4;
const HAUNT_LIGHT = new Color3(0.25, 1, 0.45);
const HAUNT_LAYERS = [
  [[0.75, 1, 0.8], [0.25, 0.95, 0.45], [0.03, 0.45, 0.2]],
  [[0.35, 1, 0.5], [0.08, 0.75, 0.3], [0.02, 0.2, 0.1]],
  [[0.7, 1, 0.75], [0.25, 0.95, 0.4], [0.05, 0.35, 0.15]],
];

const IGNITE = {
  boxHeight: 0.03,
  capacity: 30,
  rate: 0,
  size: [0.03, 0.07],
  life: [0.18, 0.42],
  rise: [1.2, 2.2],
  spread: 0.3,
  drift: 0.6,
  colors: [[1, 0.95, 0.7], [1, 0.7, 0.2], [0.55, 0.15, 0.03]],
};

export default class CampfireFire {

  constructor(scene) {
    this.s = scene;
    this.emitter = new TransformNode('campfireEmitter', scene);
    this.emitter.setEnabled(false);
    this.texture = fireParticleTexture(scene, 'campfireParticleTexture');
    this.layers = [
      fireLayer(scene, 'campfireCore', this.emitter, this.texture, CORE, new Vector3(0, 0.6, 0)),
      fireLayer(scene, 'campfireTongue', this.emitter, this.texture, TONGUE, new Vector3(0, 0.55, 0)),
      fireLayer(scene, 'campfireSparks', this.emitter, this.texture, SPARKS, new Vector3(0, -0.25, 0)),
    ];
    this.layers[2].minEmitPower = 1.1;
    this.layers[2].maxEmitPower = 1.9;
    this.igniteSparks = fireLayer(scene, 'campfireIgnite', this.emitter, this.texture, IGNITE, new Vector3(0, 0.8, 0));
    this.steam = fireLayer(scene, 'campfireSteam', this.emitter, this.texture, STEAM, new Vector3(0, 0.12, 0));
    this.steam.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    this.steam.color1.a = STEAM_ALPHA;
    this.steam.color2.a = STEAM_ALPHA * 0.8;
    this.steam.emitRate = 0;
    this.steam.start();
    this.smoke = fireLayer(scene, 'campfireSmoke', this.emitter, this.texture, SMOKE, SMOKE_WIND);
    this.smoke.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    this.smoke.minEmitBox = new Vector3(-SMOKE.spread, SMOKE_START_Y, -SMOKE.spread);
    this.smoke.maxEmitBox = new Vector3(SMOKE.spread, SMOKE_START_Y + SMOKE.boxHeight, SMOKE.spread);
    this.smoke.color1.a = SMOKE_ALPHA;
    this.smoke.color2.a = SMOKE_ALPHA * 0.8;
    this.smoke.addSizeGradient(0, SMOKE.size[0], SMOKE.size[1]);
    this.smoke.addSizeGradient(1, SMOKE.size[0] * SMOKE.grow, SMOKE.size[1] * SMOKE.grow);
    this.smoke.emitRate = 0;
    this.smoke.start();
    this.wet = 0;
    this.puffLeft = 0;
    this.source = { x: 0, y: 0, z: 0, intensity: 0, color: LIGHT_COLOR.clone(), range: LIGHT_RANGE, shadow: 'prefer', level: 0, refresh: SHADOW_REFRESH_SECONDS, dirty: true, own: null };
    this.heat = 0;
    this.haunt = 0;
    this.haunted = false;
    this.strength = 1;
    this.flicker = createFlicker(FLICKER_RANGE[0], FLICKER_RANGE[1], FLICKER_INTERVAL);
    this.dayness = 1;
    this.scale = 1;
    this.sputter = 0;
    this.emitting = null;
    this.spread = [CORE.spread, TONGUE.spread, SPARKS.spread];
  }

  place(x, y, z) {
    this.emitter.position = new Vector3(x, y, z);
    this.emitter.setEnabled(true);
    this.source.x = x;
    this.source.y = y + LIGHT_OFFSET_Y;
    this.source.z = z;
    this.source.dirty = true;
  }

  ignite() {
    this.heat = Math.max(this.heat, 0.02);
    this.sputter = SPUTTER_SECONDS;
    this.igniteSparks.manualEmitCount = 22;
    this.emit(true);
  }

  shutdown() {
    this.heat = 0;
    this.sputter = 0;
    this.emit(false);
    this.source.intensity = 0;
  }

  emit(on) {
    if (this.emitting === on) return;
    this.emitting = on;
    for (const system of this.layers) {
      if (on) system.start();
      else system.stop();
    }
  }

  setDayness(value) {
    this.dayness = Math.max(0, Math.min(1, value));
  }

  setStrength(value) {
    this.strength = Math.max(0, Math.min(1, value));
  }

  setWet(value) {
    this.wet = Math.max(0, Math.min(1, value));
  }

  setHaunted(on) {
    this.haunted = on;
  }

  updateHaunt(dt) {
    const goal = this.haunted ? 1 : 0;
    if (this.haunt === goal) return;
    const step = dt / HAUNT_SECONDS;
    this.haunt = goal > this.haunt ? Math.min(goal, this.haunt + step) : Math.max(goal, this.haunt - step);
    [CORE, TONGUE, SPARKS].forEach(({ colors }, index) => {
      const system = this.layers[index];
      [system.color1, system.color2, system.colorDead].forEach((color, part) => {
        const mix = colors[part].map((value, channel) => value + (HAUNT_LAYERS[index][part][channel] - value) * this.haunt);
        color.set(mix[0], mix[1], mix[2], color.a);
      });
    });
    Color3.LerpToRef(LIGHT_COLOR, HAUNT_LIGHT, this.haunt, this.source.color);
  }

  puff() {
    this.puffLeft = 1;
  }

  updateSteam(dt) {
    this.puffLeft = Math.max(0, this.puffLeft - dt);
    const burning = this.heat > 0 ? this.wet * this.strength : 0;
    this.steam.emitRate = STEAM.rate * burning + STEAM_PUFF * this.puffLeft;
  }

  setScale(value) {
    this.scale = Math.max(0.1, Number(value) || 1);
    this.layers.forEach((system, index) => {
      const spread = this.spread[index] * this.scale;
      system.minEmitBox = new Vector3(-spread, 0, -spread);
      system.maxEmitBox = new Vector3(spread, 0.03 * this.scale, spread);
    });
    const steam = STEAM.spread * this.scale;
    this.steam.minEmitBox = new Vector3(-steam, 0.2 * this.scale, -steam);
    this.steam.maxEmitBox = new Vector3(steam, 0.3 * this.scale, steam);
    this.steam.minSize = STEAM.size[0] * this.scale;
    this.steam.maxSize = STEAM.size[1] * this.scale;
  }

  update(dt) {
    this.updateSteam(dt);
    this.updateHaunt(dt);
    this.smoke.emitRate = this.source.level < 0 ? 0 : SMOKE.rate * this.heat * this.strength;
    if (this.heat <= 0) return;
    this.heat = Math.min(1, this.heat + dt / LIT_SECONDS);
    const heat = this.heat * this.strength;
    const size = (0.3 + heat * 0.7) * this.scale;
    const [core, tongue, sparks] = this.layers;
    core.emitRate = CORE.rate * heat;
    core.minSize = CORE.size[0] * size;
    core.maxSize = CORE.size[1] * size;
    tongue.emitRate = TONGUE.rate * heat;
    tongue.minSize = TONGUE.size[0] * size;
    tongue.maxSize = TONGUE.size[1] * size;
    sparks.emitRate = SPARKS.rate * heat;
    if (this.igniteSparks.manualEmitCount > 0) this.igniteSparks.manualEmitCount = 0;
    const base = LIGHT_DAY + (LIGHT_NIGHT - LIGHT_DAY) * (1 - this.dayness);
    let intensity = base * heat * stepFlicker(this.flicker, dt);
    if (this.sputter > 0) {
      this.sputter = Math.max(0, this.sputter - dt);
      const catchUp = 1 - this.sputter / SPUTTER_SECONDS;
      const blink = 0.35 + Math.random() * 0.45;
      intensity *= SPUTTER_LEVEL + (1 - SPUTTER_LEVEL) * Math.min(1, catchUp + blink * 0.35);
    }
    this.source.intensity = intensity;
  }

  dispose() {
    for (const system of this.layers) system.dispose();
    this.igniteSparks.dispose();
    this.steam.dispose();
    this.smoke.dispose();
    this.texture.dispose();
    this.emitter.dispose();
    this.layers.length = 0;
  }
}
