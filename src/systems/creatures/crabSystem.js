// Krabi na pláži — pobíhají bokem po suchu, občas zvednou klepeta, před hráčem utečou
// a na písku se zahrabou. Jsou jen pro ozdobu: systém čte mapu a hýbe hotovými tvary.
// Kreslení, sklon a obrys pod myší má společné s ostatními drobnými zvířaty (SmallAnimals).
import SmallAnimals, { wrapAngle } from './smallAnimals.js';
import { CRAB } from '../../data/catalogs/crabs.js';
import { cellToWorld, worldToCell } from '../../utils/gridMath.js';
import { hash01 } from '../../utils/noise.js';
import { levelOfEntry } from '../../data/maps/areaShape.js';

const MAX_STEP = 0.1;
const HOME_RADIUS = 3;
const WALK_SPEED = 0.45;
const FLEE_SPEED = 1.7;
const TURN_RATE = 4;
const TURN_BEFORE_MOVE = 0.6;
const STRIDE_PER_WIDTH = 8;
const TURN_STRIDE = 2.5;
const DIG_STRIDE = 16;
const DRY_MARGIN = 0.08;
const MAX_CLIMB = 0.3;
const PATH_SAMPLES = 4;
const SCARE_RANGE = 3.2;
const CLEAR_RANGE = 6;
const FLEE_DISTANCE = 2.2;
const FLEE_TIME = 1.4;
const BURY_TIME = 0.6;
const EMERGE_TIME = 0.8;
const HIDE_MIN = 3;
const HIDE_SPREAD = 5;
const IDLE_MIN = 1;
const IDLE_SPREAD = 4;
const WAVE_SHARE = 0.35;
const WALK_MIN = 0.4;
const WALK_SPREAD = 1.4;
const ACTIVE_RANGE = 45;
const BURST_SCALE = 0.25;
const BURST_SECONDS = 0.4;
const FLEE_ANGLES = [0, 0.6, -0.6, 1.2, -1.2];

const KIND = { key: 'crabs', name: 'crab', pose: 'crabPose', height: 0.25, tiltReach: 0.4 };

export default class CrabSystem extends SmallAnimals {

  constructor(scene) {
    super(scene, KIND);
    this.isSandAt = null;
    this.onBurst = null;
  }

  create(layout, level, groundAt, isSandAt, playerAt) {
    this.clear();
    if (!layout || !groundAt) return;
    this.level = Number.isFinite(level) ? level : null;
    this.groundAt = groundAt;
    this.isSandAt = isSandAt;
    this.playerAt = playerAt;
    this.time = 0;
    const spots = [...this.brushSpots(layout.crabs, CRAB.brushCount), ...this.beachSpots(layout)].slice(0, CRAB.maxCount);
    this.populate(spots.map((spot, index) => this.makeCrab(spot.x, spot.z, index)).filter(Boolean));
  }

  beachSpots(layout) {
    if (this.level === null) return [];
    const seed = Number.isFinite(layout.seed) ? layout.seed : 1;
    const spots = [];
    for (const entry of layout.floor || []) {
      if (!entry || entry.key !== CRAB.sandFloor || levelOfEntry(entry) !== 0) continue;
      if (hash01(entry.cx * 1.31 + seed, entry.cz * 0.77 - seed) >= CRAB.beachShare) continue;
      if (!this.isDry(this.groundAt(cellToWorld(entry.cx), cellToWorld(entry.cz)))) continue;
      if (!this.nearSea(entry.cx, entry.cz)) continue;
      spots.push(this.spotInCell(entry.cx, entry.cz, seed));
    }
    return spots;
  }

  nearSea(cx, cz) {
    const reach = CRAB.beachReach;
    for (let dz = -reach; dz <= reach; dz += 1) {
      for (let dx = -reach; dx <= reach; dx += 1) {
        const ground = this.groundAt(cellToWorld(cx + dx), cellToWorld(cz + dz));
        if (Number.isFinite(ground) && ground < this.level) return true;
      }
    }
    return false;
  }

  isDry(ground) {
    return Number.isFinite(ground) && (this.level === null || ground >= this.level + DRY_MARGIN);
  }

  makeCrab(x, z, index) {
    const ground = this.groundAt(x, z);
    if (!this.isDry(ground)) return null;
    const crab = { ...this.newAnimal(x, z, index, CRAB), ground, clawTarget: 0, state: 'idle' };
    crab.timer = IDLE_MIN + this.random(crab) * IDLE_SPREAD;
    this.measureSlope(crab);
    return crab;
  }

  update(dt) {
    if (!this.mesh || !this.animals.length) return;
    const step = Math.min(dt, MAX_STEP);
    this.time += step;
    const player = this.playerAt ? this.playerAt() : null;
    for (const crab of this.animals) {
      const gap = player ? Math.hypot(player.x - crab.x, player.z - crab.z) : Infinity;
      if (player && gap > ACTIVE_RANGE) continue;
      this.think(crab, step, player, gap);
    }
  }

  think(crab, dt, player, gap) {
    let walkTarget = 0;
    switch (crab.state) {
      case 'idle':
        crab.timer -= dt;
        if (gap < SCARE_RANGE) this.startFlee(crab, player);
        else if (crab.timer <= 0) this.startWalk(crab);
        break;
      case 'walk': {
        if (gap < SCARE_RANGE) {
          this.startFlee(crab, player);
          break;
        }
        const result = this.moveToward(crab, WALK_SPEED, dt);
        walkTarget = 1;
        if (result !== 'moving') this.startIdle(crab);
        break;
      }
      case 'flee': {
        crab.timer -= dt;
        const result = this.moveToward(crab, FLEE_SPEED, dt);
        walkTarget = 1;
        if (result !== 'moving' || crab.timer <= 0) this.hideOrThreaten(crab);
        break;
      }
      case 'threat':
        crab.timer -= dt;
        if (player) this.turnToward(crab, Math.atan2(player.x - crab.x, player.z - crab.z), dt);
        if (gap > CLEAR_RANGE && crab.timer <= 0) this.startIdle(crab);
        break;
      case 'bury':
        crab.sink = Math.min(1, crab.sink + dt / BURY_TIME);
        crab.phase += dt * DIG_STRIDE;
        walkTarget = 1;
        if (crab.sink >= 1) {
          crab.state = 'buried';
          crab.timer = HIDE_MIN + this.random(crab) * HIDE_SPREAD;
        }
        break;
      case 'buried':
        crab.timer -= dt;
        if (crab.timer <= 0 && gap > CLEAR_RANGE) {
          crab.state = 'emerge';
          this.burst(crab);
        }
        break;
      case 'emerge':
        crab.sink = Math.max(0, crab.sink - dt / EMERGE_TIME);
        crab.phase += dt * DIG_STRIDE;
        walkTarget = 1;
        if (crab.sink <= 0) this.startIdle(crab);
        break;
      default:
        this.startIdle(crab);
    }
    crab.walk += (walkTarget - crab.walk) * Math.min(1, dt * 8);
    crab.gesture += (crab.clawTarget - crab.gesture) * Math.min(1, dt * 5);
    crab.phase %= Math.PI * 2;
  }

  startIdle(crab) {
    crab.state = 'idle';
    crab.timer = IDLE_MIN + this.random(crab) * IDLE_SPREAD;
    crab.clawTarget = this.random(crab) < WAVE_SHARE ? 0.8 : 0;
  }

  startWalk(crab) {
    const away = Math.hypot(crab.x - crab.homeX, crab.z - crab.homeZ);
    for (let attempt = 0; attempt < 6; attempt += 1) {
      let angle;
      if (away > HOME_RADIUS * 0.6 && attempt < 3) {
        angle = Math.atan2(crab.homeZ - crab.z, crab.homeX - crab.x) + (this.random(crab) - 0.5) * 0.8;
      } else {
        const side = this.random(crab) < 0.5 ? 0 : Math.PI;
        angle = -crab.yaw + side + (this.random(crab) - 0.5) * 1.2;
      }
      const reach = WALK_MIN + this.random(crab) * WALK_SPREAD;
      const x = crab.x + Math.cos(angle) * reach;
      const z = crab.z + Math.sin(angle) * reach;
      if (Math.hypot(x - crab.homeX, z - crab.homeZ) > HOME_RADIUS) continue;
      if (!this.pathOk(crab, x, z)) continue;
      crab.state = 'walk';
      crab.targetX = x;
      crab.targetZ = z;
      crab.clawTarget = 0.15;
      return;
    }
    this.startIdle(crab);
  }

  startFlee(crab, player) {
    const awayX = crab.x - player.x;
    const awayZ = crab.z - player.z;
    const base = Math.atan2(awayZ, awayX);
    for (const offset of FLEE_ANGLES) {
      const x = crab.x + Math.cos(base + offset) * FLEE_DISTANCE;
      const z = crab.z + Math.sin(base + offset) * FLEE_DISTANCE;
      if (!this.pathOk(crab, x, z)) continue;
      crab.state = 'flee';
      crab.timer = FLEE_TIME;
      crab.targetX = x;
      crab.targetZ = z;
      crab.clawTarget = 0.3;
      return;
    }
    this.hideOrThreaten(crab);
  }

  hideOrThreaten(crab) {
    if (this.isSandAt && this.isSandAt(worldToCell(crab.x), worldToCell(crab.z))) {
      crab.state = 'bury';
      crab.clawTarget = 0;
      this.burst(crab);
      return;
    }
    crab.state = 'threat';
    crab.timer = IDLE_MIN + this.random(crab) * IDLE_SPREAD;
    crab.clawTarget = 1;
  }

  burst(crab) {
    if (this.onBurst) this.onBurst(crab.x, crab.ground, crab.z, BURST_SCALE, BURST_SECONDS);
  }

  pathOk(crab, x, z) {
    let previous = crab.ground;
    for (let step = 1; step <= PATH_SAMPLES; step += 1) {
      const t = step / PATH_SAMPLES;
      const ground = this.groundAt(crab.x + (x - crab.x) * t, crab.z + (z - crab.z) * t);
      if (!this.isDry(ground) || Math.abs(ground - previous) > MAX_CLIMB) return false;
      previous = ground;
    }
    return true;
  }

  moveToward(crab, speed, dt) {
    const dx = crab.targetX - crab.x;
    const dz = crab.targetZ - crab.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.05) return 'arrived';
    const sideways = Math.atan2(-dz, dx);
    const flipped = wrapAngle(sideways + Math.PI);
    const desired = Math.abs(wrapAngle(sideways - crab.yaw)) <= Math.abs(wrapAngle(flipped - crab.yaw)) ? sideways : flipped;
    const left = this.turnToward(crab, desired, dt);
    if (Math.abs(left) > TURN_BEFORE_MOVE) return 'moving';
    const length = Math.min(distance, speed * dt);
    const x = crab.x + (dx / distance) * length;
    const z = crab.z + (dz / distance) * length;
    const ground = this.groundAt(x, z);
    if (!this.isDry(ground) || Math.abs(ground - crab.ground) > MAX_CLIMB) return 'blocked';
    const along = (dx * Math.cos(crab.yaw) - dz * Math.sin(crab.yaw)) >= 0 ? 1 : -1;
    crab.phase += along * (length / crab.scale) * STRIDE_PER_WIDTH;
    crab.x = x;
    crab.z = z;
    crab.ground = ground;
    this.measureSlope(crab);
    return 'moving';
  }

  turnToward(crab, yaw, dt) {
    const { applied, left } = this.turnBy(crab, yaw, TURN_RATE * dt);
    crab.phase += Math.abs(applied) * TURN_STRIDE;
    return left;
  }

  liftOf(crab) {
    return crab.walk * 0.006 * (0.5 + 0.5 * Math.sin(crab.phase * 2));
  }

  shakeOf(crab) {
    const digging = crab.state === 'bury' || crab.state === 'emerge';
    return digging ? Math.sin(this.time * 30 + crab.seed) * 0.08 : 0;
  }
}
