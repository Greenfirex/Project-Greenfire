// Rozstřik vln o balvany, skalní stěny a vraky — kapky vyšlehnou ve chvíli, kdy vlna narazí, a obloukem spadnou zpátky.
// Drží se stejné vlny a síly nárazu jako pěna kolem balvanů. Všechna místa sdílejí dva emitory: kapky a jemnou tříšť.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { CLIFF_RISE_MIN, WAVE_TIME_WRAP, hitForceAt, hitPhaseAt, waveLuckAt } from '../../utils/waterWaves.js';
import { hash01 } from '../../utils/noise.js';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import '@babylonjs/core/Particles/webgl2ParticleSystem';
import { CELL_SIZE } from '../../utils/gridMath.js';

const SITE_SPACING = 2.4;
const NEAR_CAMERA = 70;
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const ROCK_SPRAY_DEPTH = 0.6;
const WALL_GAP = 0.45;
const WALL_FOAM = 0.55;
const WALL_HALF = 0.6;
const BURST_START = 0.03;
const BURST_LENGTH = 0.07;
const CALM = 0.14;
const GRAVITY = 9.8;
const FLIGHT_SPEED = 0.75;
const DROPS = {
  name: 'waveDrops', capacity: 1400, size: [0.2, 0.48], stretch: [1.3, 2.1], alpha: [0.95, 0.75], gravity: GRAVITY,
  base: 7, extra: 42, up: [1.5, 3.2], out: [0.35, 1.5],
};
const MIST = {
  name: 'waveMist', capacity: 260, size: [0.45, 0.95], stretch: null, alpha: [0.34, 0.18], gravity: 2.5,
  base: 1, extra: 8, up: [0.7, 1.3], out: [0.2, 0.7],
};

const between = ([low, high]) => low + (high - low) * Math.random();

export default class WaveSpraySystem {

  constructor(scene) {
    this.s = scene;
    this.water = null;
    this.sites = [];
    this.layers = null;
  }

  texture(name, size, paint) {
    const texture = new DynamicTexture(name, size, this.s, true);
    paint(texture.getContext(), size);
    texture.hasAlpha = true;
    texture.update();
    return texture;
  }

  dropTexture() {
    return this.texture('waveDropTexture', 128, (ctx, size) => {
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 24; i += 1) {
        const x = 0.5 + (hash01(i, 3) - 0.5) * 0.74;
        const y = 0.5 + (hash01(i, 7) - 0.5) * 0.78;
        const radius = i < 4 ? 0.05 : 0.016 + hash01(i, 11) * 0.02;
        ctx.globalAlpha = 0.7 + hash01(i, 13) * 0.3;
        ctx.beginPath();
        ctx.ellipse(x * size, y * size, radius * size, radius * size * (i < 4 ? 1.6 : 1.15), 0, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  mistTexture() {
    return this.texture('waveMistTexture', 64, (ctx, size) => {
      const half = size / 2;
      const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
      gradient.addColorStop(0, 'rgba(255,255,255,0.8)');
      gradient.addColorStop(0.5, 'rgba(255,255,255,0.35)');
      gradient.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, size, size);
    });
  }

  makeLayer(config, texture) {
    const system = new ParticleSystem(config.name, config.capacity, this.s);
    const queue = [];
    let next = 0;
    let birth = null;
    system.particleTexture = texture;
    system.emitter = Vector3.Zero();
    system.metadata = { particleLevel: 0 };
    system.updateSpeed = FLIGHT_SPEED / 60;
    system.minEmitPower = 1;
    system.maxEmitPower = 1;
    [system.minSize, system.maxSize] = config.size;
    if (config.stretch) {
      system.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED;
      [system.minScaleY, system.maxScaleY] = config.stretch;
    }
    system.gravity = new Vector3(0, -config.gravity, 0);
    system.color1 = new Color4(1, 1, 1, config.alpha[0]);
    system.color2 = new Color4(1, 1, 1, config.alpha[1]);
    system.colorDead = new Color4(1, 1, 1, 0);
    system.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    system.startPositionFunction = (matrix, position, particle) => {
      birth = queue[next];
      next += 1;
      position.set(birth.x, birth.y, birth.z);
      particle.lifeTime = birth.life;
    };
    system.startDirectionFunction = (matrix, direction) => {
      direction.set(birth.vx, birth.vy, birth.vz);
    };
    system.emitRate = 0;
    system.manualEmitCount = 0;
    system.start();
    return {
      config, system, queue,
      restart: () => { queue.length = 0; next = 0; },
    };
  }

  build(water) {
    this.clear();
    this.water = water || null;
    if (!water || !Number.isFinite(water.level) || !water.heightAt) return;
    const level = water.level;
    const buckets = new Map();
    const keyOf = (x, z) => `${Math.round(x / SITE_SPACING)},${Math.round(z / SITE_SPACING)}`;
    const add = (x, z, dirX, dirZ) => {
      const key = keyOf(x, z);
      if (buckets.has(key)) return;
      buckets.set(key, { x, z, seaX: dirX, seaZ: dirZ, yaw: 0, halfX: WALL_HALF, halfZ: WALL_HALF, foam: hash01(x, z) * WALL_FOAM, wall: true });
    };
    for (const boulder of water.boulders) {
      this.sites.push(boulder);
      buckets.set(keyOf(boulder.x, boulder.z), boulder);
    }
    for (const [cx, cz] of water.shoreCells) {
      for (const [dx, dz] of AROUND) {
        if (water.heightAt((cx + dx) * CELL_SIZE, (cz + dz) * CELL_SIZE) - level < CLIFF_RISE_MIN) continue;
        const reach = CELL_SIZE / 2 - WALL_GAP;
        add(cx * CELL_SIZE + dx * reach, cz * CELL_SIZE + dz * reach, -dx, -dz);
      }
    }
    for (const edge of water.rockEdges) {
      if (water.heightAt(edge.x, edge.z) <= level - ROCK_SPRAY_DEPTH) add(edge.x, edge.z, edge.dirX, edge.dirZ);
    }
    for (const site of buckets.values()) if (site.wall) this.sites.push(site);
    this.sites = this.sites.map((site) => ({
      ...site, dist: Math.max(0, water.waveDistAt(site.x, site.z)), beat: null, sent: [0, 0],
    }));
    if (this.sites.length && !this.layers) {
      this.layers = [this.makeLayer(DROPS, this.dropTexture()), this.makeLayer(MIST, this.mistTexture())];
    }
  }

  update(cameraX, cameraZ) {
    const water = this.water;
    if (!water || !this.layers) return;
    for (const layer of this.layers) layer.restart();
    if (!water.hidden) {
      const time = water.time % WAVE_TIME_WRAP;
      for (const site of this.sites) {
        if (Math.hypot(site.x - cameraX, site.z - cameraZ) <= NEAR_CAMERA) this.splash(site, time);
        else site.beat = null;
      }
    }
    const light = 0.2 + 0.76 * water.dayness;
    for (const { system, queue } of this.layers) {
      for (const color of [system.color1, system.color2, system.colorDead]) {
        color.r = light * (0.88 + 0.07 * water.dayness);
        color.g = light * (1.05 - 0.06 * water.dayness);
        color.b = light * (1.2 - 0.2 * water.dayness);
      }
      system.manualEmitCount = queue.length;
    }
  }

  splash(site, time) {
    const phase = hitPhaseAt(site.dist, time);
    const beat = Math.floor(phase);
    const progress = (phase - beat - BURST_START) / BURST_LENGTH;
    if (site.beat !== beat) {
      if (progress > 1) return;
      site.beat = beat;
      site.sent.fill(0);
    }
    if (progress <= 0) return;
    const luck = waveLuckAt(beat, site.foam);
    const power = hitForceAt(beat, site.foam) * (0.25 + 0.75 * luck * luck * luck);
    if (power < CALM) return;
    const part = Math.min(1, progress);
    const width = Math.min(1.5, site.halfX + site.halfZ) / 1.5;
    const surface = this.water.surfaceHeightAt(site.x, site.z);
    this.layers.forEach(({ config, queue }, index) => {
      const wanted = Math.round((config.base + config.extra * power) * width * part);
      while (site.sent[index] < wanted) {
        site.sent[index] += 1;
        queue.push(this.birth(site, config, power, surface));
      }
    });
  }

  birth(site, config, power, surface) {
    const swing = (Math.random() + Math.random() - 1) * 1.25;
    const dirX = site.seaX * Math.cos(swing) - site.seaZ * Math.sin(swing);
    const dirZ = site.seaX * Math.sin(swing) + site.seaZ * Math.cos(swing);
    const u = (dirX * Math.cos(site.yaw) - dirZ * Math.sin(site.yaw)) / site.halfX;
    const v = (dirX * Math.sin(site.yaw) + dirZ * Math.cos(site.yaw)) / site.halfZ;
    const edge = site.wall ? 0 : 1 / Math.hypot(u, v);
    const along = site.wall ? (Math.random() - 0.5) * WALL_HALF * 2 : 0;
    const up = between(config.up) * (0.6 + 0.75 * power);
    const out = between(config.out);
    return {
      x: site.x + dirX * edge - site.seaZ * along,
      y: surface + 0.04,
      z: site.z + dirZ * edge + site.seaX * along,
      vx: dirX * out, vy: up, vz: dirZ * out,
      life: up * 2 / config.gravity,
    };
  }

  clear() {
    this.sites = [];
    this.water = null;
    if (!this.layers) return;
    for (const { system } of this.layers) system.dispose(true);
    this.layers = null;
  }

  dispose() {
    this.clear();
  }
}
