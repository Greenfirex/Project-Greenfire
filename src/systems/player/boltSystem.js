// Ohnivé koule hráče v letu a hoření zasažených tvorů (plameny tvora svítí): rovný let po první tvor, zeď nebo zem a poškození po vteřinách.
// Co je země, zeď a tvor, i co se stane při zásahu, dodá scéna; nic z toho se neukládá.
import { createFireBolt } from '../../effects/fireBolt.js';
import { createBurnFlames } from '../../effects/spellFire.js';

const STEP = 0.25;
const BURN_TICK = 1;
const FADE_SECONDS = 0.6;
const WEAK_FROM = 2;

export default class BoltSystem {

  constructor(scene) {
    this.s = scene;
    this.flying = [];
    this.burns = new Map();
    this.fading = [];
    this.groundAt = null;
    this.crossesWall = null;
    this.creatureAt = null;
    this.flameSpot = null;
    this.onHit = null;
    this.onBurn = null;
    this.onImpact = null;
    this.onLight = null;
  }

  launch({ from, to, speed, range, level = 0, payload }) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    const length = Math.hypot(dx, dy, dz) || 1;
    return {
      x: from.x, y: from.y, z: from.z,
      dirX: dx / length, dirY: dy / length, dirZ: dz / length,
      speed,
      left: range,
      level,
      payload,
      passed: new Set(),
    };
  }

  advance(shot, distance) {
    const travel = Math.min(distance, shot.left);
    const next = { x: shot.x + shot.dirX * travel, y: shot.y + shot.dirY * travel, z: shot.z + shot.dirZ * travel };
    const creature = this.creatureAt(shot, next, shot.level, shot.passed);
    if (creature) return { creature, next, stopped: true };
    if (this.crossesWall(shot.x, shot.z, next.x, next.z, shot.level, shot.y)) return { creature: null, next: { x: shot.x, y: shot.y, z: shot.z }, stopped: true };
    shot.left -= travel;
    const grounded = next.y <= this.groundAt(next.x, next.z, shot.level, shot.y);
    Object.assign(shot, next);
    return { creature: null, next, stopped: grounded || shot.left <= 0 };
  }

  predict(aimed) {
    const shot = this.launch(aimed);
    for (;;) {
      const { creature, next, stopped } = this.advance(shot, STEP);
      if (creature) return { x: creature.x, z: creature.z, creature };
      if (stopped) return { x: next.x, z: next.z, creature: null };
    }
  }

  shoot(aimed) {
    const shot = this.launch(aimed);
    shot.look = createFireBolt(this.s, shot.x, shot.y, shot.z, shot.level);
    if (this.onLight) this.onLight(shot.look.source, true);
    this.flying.push(shot);
  }

  fly(shot, dt) {
    let distance = shot.speed * dt;
    while (distance > 0) {
      const step = Math.min(STEP, distance);
      distance -= step;
      const { creature, next, stopped } = this.advance(shot, step);
      if (!stopped) continue;
      this.drop(shot);
      if (this.onImpact) this.onImpact(next, shot.payload);
      if (creature && this.onHit) this.onHit(creature, shot.payload);
      return false;
    }
    shot.look.place(shot.x, shot.y, shot.z, shot.dirX, shot.dirY, shot.dirZ);
    return true;
  }

  drop(shot) {
    if (this.onLight) this.onLight(shot.look.source, false);
    shot.look.dispose();
  }

  dropFlames(flames) {
    if (this.onLight) this.onLight(flames.source, false);
    flames.dispose();
  }

  ignite(creature, { damage, seconds }, radius, height) {
    const burning = this.burns.get(creature);
    const flames = burning ? burning.flames : createBurnFlames(this.s, radius, height);
    if (!burning && this.onLight) this.onLight(flames.source, true);
    this.burns.set(creature, { flames, damage, ticks: Math.round(seconds / BURN_TICK), wait: BURN_TICK, height });
  }

  burn(creature, burn, dt) {
    if (creature.dead) return false;
    const spot = this.flameSpot(creature);
    if (!spot) return false;
    burn.flames.place(spot.x, spot.y, spot.z, spot.level, dt);
    burn.flames.setStrength(spot.shown ? Math.min(1, (burn.ticks - 1 + burn.wait / BURN_TICK) / WEAK_FROM + 0.25) : 0);
    burn.wait -= dt;
    if (burn.wait > 0) return true;
    burn.wait += BURN_TICK;
    burn.ticks -= 1;
    if (this.onBurn) this.onBurn(creature, burn.damage);
    return burn.ticks > 0 && !creature.dead;
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.flying = this.flying.filter((shot) => this.fly(shot, dt));
    for (const [creature, burn] of this.burns) {
      if (this.burn(creature, burn, dt)) continue;
      burn.flames.setStrength(0);
      this.fading.push({ flames: burn.flames, left: FADE_SECONDS });
      this.burns.delete(creature);
    }
    this.fading = this.fading.filter((item) => {
      item.left -= dt;
      if (item.left > 0) return true;
      this.dropFlames(item.flames);
      return false;
    });
  }

  clear() {
    for (const shot of this.flying) this.drop(shot);
    for (const { flames } of [...this.burns.values(), ...this.fading]) this.dropFlames(flames);
    this.flying = [];
    this.fading = [];
    this.burns.clear();
  }
}
