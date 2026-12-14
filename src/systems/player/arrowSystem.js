// Šípy hráče — let obloukem, zásah prvního tvora v dráze a zapíchnutí do země nebo zdi.
// Zapíchnutý šíp chvíli zůstane ležet a hráč ho sebere, když k němu dojde. Šíp, kterému kostka řekne „minul“, letí dál.
// Co je země, zeď a tvor, i co se stane při zásahu a sebrání, dodá scéna; šípy se neukládají.
import { createArrow } from '../../effects/arrowShot.js';
import { warnMissingWiring } from '../../utils/missingWiring.js';

const GRAVITY = 9.8;
const STEPS = 4;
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
    this.onHit = null;
    this.onPickup = null;
    this.onPlant = null;
  }

  fire({ x, y, z, toX, toY, toZ, speed, reach = Infinity, spread = 0, level = 0, model = null, payload = null }) {
    const flat = Math.max(0.001, Math.hypot(toX - x, toZ - z));
    const flight = flat / speed;
    const heading = Math.atan2(toX - x, toZ - z) + (Math.random() - 0.5) * 2 * spread * Math.PI / 180;
    this.flying.push({
      arrow: createArrow(this.s, { x, y, z, model }),
      x, y, z,
      remaining: reach / speed,
      vx: Math.sin(heading) * speed,
      vy: (toY - y) / flight + 0.5 * GRAVITY * flight,
      vz: Math.cos(heading) * speed,
      age: 0,
      level,
      payload,
      passed: new Set(),
    });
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
      shot.vy -= GRAVITY * step;
      const advance = Math.min(step, shot.remaining);
      if (!advance) {
        shot.vx = 0;
        shot.vz = 0;
        shot.vy = Math.min(shot.vy, -GRAVITY * step);
      }
      shot.remaining -= advance;
      const nextX = shot.x + shot.vx * advance;
      const nextY = shot.y + shot.vy * step;
      const nextZ = shot.z + shot.vz * advance;
      const creature = advance > 0 && this.creatureAt ? this.creatureAt(shot, { x: nextX, y: nextY, z: nextZ }, shot.level, shot.passed) : null;
      if (creature) {
        const result = this.onHit ? this.onHit(creature, shot.payload) : 'hit';
        if (result !== 'miss') {
          shot.arrow.dispose();
          return false;
        }
        shot.passed.add(creature);
      }
      const ground = this.ground(nextX, nextZ, shot.level, shot.y);
      const wall = this.crossesWall ? this.crossesWall(shot.x, shot.z, nextX, nextZ, shot.level, shot.y) : false;
      if (wall || nextY <= ground) {
        this.plant(shot, wall ? shot : { x: nextX, y: Math.max(nextY, ground), z: nextZ });
        return false;
      }
      shot.x = nextX;
      shot.y = nextY;
      shot.z = nextZ;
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

  clear() {
    for (const item of [...this.flying, ...this.stuck]) item.arrow.dispose();
    this.flying = [];
    this.stuck = [];
  }
}
