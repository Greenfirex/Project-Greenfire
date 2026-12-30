// Šípy hráče — let obloukem, zásah prvního tvora v dráze a zapíchnutí do země nebo zdi.
// Zapíchnutý šíp chvíli zůstane ležet a hráč ho sebere, když k němu dojde.
// Co je země, zeď, terč a tvor, i co se stane při zásahu a sebrání, dodá scéna; šípy se neukládají.
import { createArrow } from '../../effects/arrowShot.js';
import { warnMissingWiring } from '../../utils/missingWiring.js';

const GRAVITY = 9.8;
const STEPS = 4;
const PREDICT_STEP = 0.02;
const MAX_FLIGHT = 6;
const SINK = 0.12;
const STUCK_SECONDS = 600;
const STUCK_LIMIT = 40;
const PICKUP_REACH = 1.0;
const PICKUP_HEIGHT = 1.6;

export default class ArrowSystem {

  constructor(scene) {
    this.s = scene;
    this.flying = [];
    this.stuck = [];
    this.groundAt = null;
    this.crossesWall = null;
    this.creatureAt = null;
    this.targetAt = null;
    this.onTarget = null;
    this.onHit = null;
    this.onPickup = null;
    this.onPlant = null;
  }

  fire({ model = null, ...shot }) {
    const { x, y, z } = shot;
    this.flying.push({ ...this.launch(shot), arrow: createArrow(this.s, { x, y, z, model }) });
  }

  launch({ x, y, z, toX, toY, toZ, speed, reach = Infinity, level = 0, payload = null }) {
    const flat = Math.max(0.001, Math.hypot(toX - x, toZ - z));
    const flight = flat / speed;
    const heading = Math.atan2(toX - x, toZ - z);
    return {
      x, y, z,
      remaining: reach / speed,
      vx: Math.sin(heading) * speed,
      vy: (toY - y) / flight + 0.5 * GRAVITY * flight,
      vz: Math.cos(heading) * speed,
      age: 0,
      level,
      payload,
    };
  }

  predict(aimed) {
    const shot = this.launch(aimed);
    for (let age = 0; age < MAX_FLIGHT; age += PREDICT_STEP) {
      const { advance, next } = this.move(shot, PREDICT_STEP);
      const creature = advance > 0 && this.creatureAt ? this.creatureAt(shot, next, shot.level) : null;
      if (creature) return { x: creature.x, z: creature.z, creature };
      if (this.targetHit(shot, next)) return { x: next.x, z: next.z, creature: null };
      const stop = this.blocked(shot, next);
      if (stop) return { ...this.landing(shot, next, stop), creature: null };
      Object.assign(shot, next);
    }
    return { x: shot.x, z: shot.z, creature: null };
  }

  landing(shot, next, stop) {
    const above = shot.y - this.ground(shot.x, shot.z, shot.level, shot.y);
    const below = next.y - this.ground(next.x, next.z, shot.level, shot.y);
    if (below > 0 || above <= 0) return { x: stop.x, z: stop.z };
    const share = above / (above - below);
    return { x: shot.x + (next.x - shot.x) * share, z: shot.z + (next.z - shot.z) * share };
  }

  move(shot, step) {
    const advance = Math.min(step, shot.remaining);
    if (!advance) {
      shot.vx = 0;
      shot.vz = 0;
      shot.vy = Math.min(shot.vy, 0);
    }
    shot.remaining -= advance;
    const rise = (shot.vy - GRAVITY * step / 2) * step;
    shot.vy -= GRAVITY * step;
    return { advance, next: { x: shot.x + shot.vx * advance, y: shot.y + rise, z: shot.z + shot.vz * advance } };
  }

  targetHit(shot, next) {
    return this.targetAt ? this.targetAt(shot, next, shot.level) : null;
  }

  blocked(shot, next) {
    const ground = this.ground(next.x, next.z, shot.level, shot.y);
    const wall = this.crossesWall ? this.crossesWall(shot.x, shot.z, next.x, next.z, shot.level, shot.y) : false;
    if (wall) return { x: shot.x, y: shot.y, z: shot.z };
    return next.y <= ground ? { x: next.x, y: Math.max(next.y, ground), z: next.z } : null;
  }

  update(dt, player) {
    if (!(dt > 0)) return;
    this.flying = this.flying.filter((shot) => this.fly(shot, dt));
    this.collect(dt, player);
  }

  fly(shot, dt) {
    shot.age += dt;
    if (shot.age > MAX_FLIGHT) {
      shot.arrow.dispose();
      return false;
    }
    const step = dt / STEPS;
    for (let index = 0; index < STEPS; index += 1) {
      const { advance, next } = this.move(shot, step);
      const creature = advance > 0 && this.creatureAt ? this.creatureAt(shot, next, shot.level) : null;
      if (creature) {
        if (this.onHit) this.onHit(creature, shot.payload);
        shot.arrow.dispose();
        return false;
      }
      const hit = this.targetHit(shot, next);
      if (hit) {
        this.plant(shot, hit);
        if (this.onTarget) this.onTarget(shot.payload, hit);
        return false;
      }
      const stop = this.blocked(shot, next);
      if (stop) {
        this.plant(shot, stop);
        return false;
      }
      Object.assign(shot, next);
    }
    this.aim(shot, shot);
    return true;
  }

  ground(x, z, level, fromY) {
    if (!this.groundAt) {
      warnMissingWiring('šípy: výška země');
      return -Infinity;
    }
    const height = this.groundAt(x, z, level, fromY);
    return Number.isFinite(height) ? height : -Infinity;
  }

  aim(shot, at) {
    const speed = Math.hypot(shot.vx, shot.vy, shot.vz) || 1;
    shot.arrow.place(at.x, at.y, at.z, shot.vx / speed, shot.vy / speed, shot.vz / speed);
  }

  plant(shot, at) {
    const speed = Math.hypot(shot.vx, shot.vy, shot.vz) || 1;
    const sunk = { x: at.x + (shot.vx / speed) * SINK, y: at.y + (shot.vy / speed) * SINK, z: at.z + (shot.vz / speed) * SINK };
    this.aim(shot, sunk);
    shot.arrow.stick();
    if (this.onPlant) this.onPlant(sunk);
    this.stuck.push({ arrow: shot.arrow, x: sunk.x, y: sunk.y, z: sunk.z, level: shot.level, left: STUCK_SECONDS, payload: shot.payload });
    while (this.stuck.length > STUCK_LIMIT) this.stuck.shift().arrow.dispose();
  }

  collect(dt, player) {
    if (!this.stuck.length) return;
    const near = [];
    this.stuck = this.stuck.filter((item) => {
      item.left -= dt;
      if (item.left <= 0) {
        item.arrow.dispose();
        return false;
      }
      const reach = player && item.level === (player.level || 0)
        && Math.hypot(item.x - player.x, item.z - player.z) <= PICKUP_REACH
        && Math.abs(item.y - player.y) <= PICKUP_HEIGHT;
      if (reach) near.push(item);
      return true;
    });
    if (!near.length || !this.onPickup || !this.onPickup(near.map((item) => item.payload))) return;
    for (const item of near) item.arrow.dispose();
    this.stuck = this.stuck.filter((item) => !near.includes(item));
  }

  shotMeshes(include) {
    const meshes = [];
    for (const shots of [this.flying, this.stuck]) {
      for (const shot of shots) {
        if (include(shot)) meshes.push(...shot.arrow.meshes());
      }
    }
    return meshes;
  }

  clear() {
    for (const item of [...this.flying, ...this.stuck]) item.arrow.dispose();
    this.flying = [];
    this.stuck = [];
  }
}
