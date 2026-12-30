// Žáby na březích — sedí, nafukují hrdlo a občas poskočí. Když se hráč přiblíží, skočí do vody
// a zmizí; po chvíli klidu vyskočí zpátky na břeh. Jsou jen pro ozdobu.
// Kreslení, sklon a obrys pod myší mají společné s ostatními drobnými zvířaty (SmallAnimals).
import SmallAnimals from './smallAnimals.js';
import { FROG } from '../../data/catalogs/frogs.js';
import { hash01 } from '../../utils/noise.js';

const MAX_STEP = 0.1;
const ACTIVE_RANGE = 45;
const BODY_RADIUS = 0.14;
const HOME_TRIES = 12;
const HOME_REACH = 1.3;
const HOP_AREA = 1.3;
const WATER_REACH = 2.7;
const WATER_STEP = 0.3;
const WATER_DEPTH = 0.22;
const WATER_WAYS = 12;
const MAX_BANK = 0.9;
const MAX_CLIMB = 0.35;
const SCARE_RANGE = 2.7;
const CLEAR_RANGE = 5;
const LONG_JUMP = 2;
const FLEE_HOP = 1.2;
const HOP_MIN = 0.35;
const HOP_SPREAD = 0.55;
const HOP_SECONDS = 0.24;
const HOP_PER_METER = 0.17;
const HOP_RISE = 0.14;
const HOP_RISE_PER_METER = 0.24;
const HOP_PITCH = 0.65;
const SIT_MIN = 2.5;
const SIT_SPREAD = 9;
const FLEE_PAUSE = 0.07;
const DIVE_MIN = 6;
const DIVE_SPREAD = 10;
const BREATH_SPEED = 7;
const CROAK_SHARE = 0.6;
const CROAK_SECONDS = 3;
const CROAK_SPEED = 8;
const CROAK_RANGE = 14;
const CROAK_REST_MIN = 2;
const CROAK_REST_SPREAD = 4;
const SPLASH = 0.7;

const KIND = { key: 'frogs', name: 'frog', pose: 'frogPose', height: 0.46, tiltReach: 0.35 };

export default class FrogSystem extends SmallAnimals {

  constructor(scene) {
    super(scene, KIND);
    this.isFree = null;
    this.depthAt = null;
    this.surfaceAt = null;
    this.onSplash = null;
    this.onCroak = null;
    this.croakRest = 0;
  }

  create(layout, { groundAt, playerAt, shores, isFree, depthAt, surfaceAt }) {
    this.clear();
    if (!layout) return;
    this.groundAt = groundAt;
    this.playerAt = playerAt;
    this.isFree = isFree;
    this.depthAt = depthAt;
    this.surfaceAt = surfaceAt;
    this.time = 0;
    const seed = Number.isFinite(layout.seed) ? layout.seed : 1;
    const wild = shores
      .filter((shore) => hash01(shore.cx * 1.29 + seed, shore.cz * 2.41 - seed) < this.shareAt(shore))
      .map(({ cx, cz }) => this.spotInCell(cx, cz, 9));
    const spots = [...this.brushSpots(layout.frogs, FROG.brushCount), ...wild].slice(0, FROG.maxCount);
    this.populate(spots.map((spot, index) => ({
      ...this.newAnimal(spot.x, spot.z, index, FROG),
      state: 'unsettled',
      sink: 1,
      croak: 0,
      hop: null,
      pitch: 0,
      fleeing: false,
      water: null,
    })));
  }

  shareAt({ swamp, kind }) {
    if (swamp > FROG.swampFrom) return FROG.swampShare;
    return kind === 'lake' ? FROG.lakeShare : FROG.riverShare;
  }

  update(dt, focus) {
    if (!this.mesh || !this.animals.length || !focus) return;
    const step = Math.min(dt, MAX_STEP);
    this.time += step;
    this.croakRest = Math.max(0, this.croakRest - step);
    const player = this.playerAt();
    for (const frog of this.animals) {
      if (Math.hypot(focus.x - frog.x, focus.z - frog.z) > ACTIVE_RANGE) continue;
      const gap = player ? Math.hypot(player.x - frog.x, player.z - frog.z) : Infinity;
      this.think(frog, step, gap);
    }
  }

  settle(frog) {
    for (let attempt = 0; attempt < HOME_TRIES; attempt += 1) {
      const angle = this.random(frog) * Math.PI * 2;
      const reach = attempt ? this.random(frog) * HOME_REACH : 0;
      const x = frog.x + Math.cos(angle) * reach;
      const z = frog.z + Math.sin(angle) * reach;
      if (!this.isFree(x, z, BODY_RADIUS)) continue;
      const water = this.waterNear(x, z);
      if (!water) continue;
      Object.assign(frog, { x, z, homeX: x, homeZ: z, water, ground: this.groundAt(x, z), sink: 0 });
      this.sit(frog);
      return;
    }
    frog.state = 'homeless';
  }

  waterNear(x, z) {
    const ground = this.groundAt(x, z);
    for (let reach = WATER_STEP; reach <= WATER_REACH; reach += WATER_STEP) {
      for (let way = 0; way < WATER_WAYS; way += 1) {
        const angle = way / WATER_WAYS * Math.PI * 2;
        const atX = x + Math.sin(angle) * reach;
        const atZ = z + Math.cos(angle) * reach;
        if (this.depthAt(atX, atZ) > WATER_DEPTH && Math.abs(this.surfaceAt(atX, atZ) - ground) < MAX_BANK) return { x: atX, z: atZ };
      }
    }
    return null;
  }

  think(frog, dt, gap) {
    frog.timer -= dt;
    switch (frog.state) {
      case 'unsettled':
        this.settle(frog);
        break;
      case 'sitting':
        if (gap < SCARE_RANGE || frog.fleeing) {
          if (!frog.fleeing) frog.timer = FLEE_PAUSE;
          frog.fleeing = true;
          if (frog.timer <= 0) this.flee(frog);
        } else if (frog.timer <= 0) this.hopAround(frog);
        break;
      case 'hopping':
        this.hop(frog, dt);
        break;
      case 'diving':
        if (frog.timer <= 0 && gap > CLEAR_RANGE) this.comeOut(frog);
        break;
      default:
        break;
    }
    frog.phase = (frog.phase + dt * BREATH_SPEED) % (Math.PI * 2);
    frog.croak = Math.max(0, frog.croak - dt);
    const puff = frog.croak && frog.state === 'sitting' ? Math.max(0, Math.sin(frog.croak * CROAK_SPEED)) : 0;
    frog.gesture += (puff - frog.gesture) * Math.min(1, dt * 16);
  }

  sit(frog) {
    frog.state = 'sitting';
    frog.hop = null;
    frog.walk = 0;
    frog.pitch = 0;
    frog.timer = frog.fleeing ? FLEE_PAUSE : SIT_MIN + this.random(frog) * SIT_SPREAD;
    frog.croak = !frog.fleeing && this.random(frog) < CROAK_SHARE ? CROAK_SECONDS : 0;
    if (frog.croak) this.croakAloud(frog);
    this.measureSlope(frog);
  }

  croakAloud(frog) {
    const player = this.playerAt();
    if (!this.onCroak || !player || this.croakRest > 0) return;
    if (Math.hypot(player.x - frog.x, player.z - frog.z) > CROAK_RANGE) return;
    this.croakRest = CROAK_REST_MIN + this.random(frog) * CROAK_REST_SPREAD;
    this.onCroak(frog.x, frog.z);
  }

  hopAround(frog) {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const yaw = frog.yaw + (this.random(frog) - 0.5) * (1.6 + attempt);
      const reach = HOP_MIN + this.random(frog) * HOP_SPREAD;
      const x = frog.x + Math.sin(yaw) * reach;
      const z = frog.z + Math.cos(yaw) * reach;
      if (Math.hypot(x - frog.homeX, z - frog.homeZ) > HOP_AREA || !this.landingOk(frog, x, z)) continue;
      this.hopTo(frog, x, this.groundAt(x, z), z, false);
      return;
    }
    this.sit(frog);
  }

  landingOk(frog, x, z) {
    const ground = this.groundAt(x, z);
    return Number.isFinite(ground) && Math.abs(ground - frog.ground) < MAX_CLIMB && this.isFree(x, z, BODY_RADIUS);
  }

  flee(frog) {
    const dx = frog.water.x - frog.x;
    const dz = frog.water.z - frog.z;
    const distance = Math.hypot(dx, dz);
    if (distance > LONG_JUMP) {
      const x = frog.x + dx / distance * FLEE_HOP;
      const z = frog.z + dz / distance * FLEE_HOP;
      if (this.landingOk(frog, x, z)) {
        this.hopTo(frog, x, this.groundAt(x, z), z, false);
        return;
      }
    }
    this.hopTo(frog, frog.water.x, this.surfaceAt(frog.water.x, frog.water.z), frog.water.z, true);
  }

  hopTo(frog, x, y, z, intoWater) {
    const reach = Math.hypot(x - frog.x, z - frog.z);
    frog.state = 'hopping';
    frog.yaw = Math.atan2(x - frog.x, z - frog.z);
    frog.walk = 1;
    frog.normalX = 0;
    frog.normalZ = 0;
    frog.hop = {
      from: { x: frog.x, y: frog.ground, z: frog.z },
      to: { x, y, z },
      t: 0,
      reach,
      rise: HOP_RISE + reach * HOP_RISE_PER_METER,
      seconds: HOP_SECONDS + reach * HOP_PER_METER,
      intoWater,
    };
  }

  hop(frog, dt) {
    const { hop } = frog;
    hop.t = Math.min(1, hop.t + dt / hop.seconds);
    const { from, to, t } = hop;
    frog.x = from.x + (to.x - from.x) * t;
    frog.z = from.z + (to.z - from.z) * t;
    frog.ground = from.y + (to.y - from.y) * t + hop.rise * 4 * t * (1 - t);
    const climb = to.y - from.y + hop.rise * 4 * (1 - 2 * t);
    frog.pitch = -Math.atan2(climb, Math.max(0.1, hop.reach)) * HOP_PITCH;
    if (t < 1) return;
    if (!hop.intoWater) {
      this.sit(frog);
      return;
    }
    if (this.onSplash) this.onSplash(frog.x, frog.z, SPLASH);
    frog.state = 'diving';
    frog.fleeing = false;
    frog.hop = null;
    frog.sink = 1;
    frog.timer = DIVE_MIN + this.random(frog) * DIVE_SPREAD;
  }

  comeOut(frog) {
    frog.sink = 0;
    frog.ground = this.surfaceAt(frog.x, frog.z);
    if (this.onSplash) this.onSplash(frog.x, frog.z, SPLASH * 0.5);
    this.hopTo(frog, frog.homeX, this.groundAt(frog.homeX, frog.homeZ), frog.homeZ, false);
  }

  pitchOf(frog) {
    return frog.pitch;
  }
}
