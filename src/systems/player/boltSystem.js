// Hozená kouzla hráče v letu a co po nich na tvorech zůstane: hoření (poškození po vteřinách) nebo prochladnutí (pomalejší tempo).
// Kouzlo letí rovně po první tvor, zeď nebo zem; blesk (`strike`) tu dráhu urazí naráz a není v letu vidět. Každý živel má na tvorovi jednu auru, nový zásah ji obnoví.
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
    this.auras = [];
    this.fading = [];
    this.groundAt = null;
    this.crossesWall = null;
    this.creatureAt = null;
    this.flameSpot = null;
    this.onHit = null;
    this.onBurn = null;
    this.onPace = null;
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
    };
  }

  advance(shot, distance) {
    const travel = Math.min(distance, shot.left);
    const next = { x: shot.x + shot.dirX * travel, y: shot.y + shot.dirY * travel, z: shot.z + shot.dirZ * travel };
    const creature = this.creatureAt(shot, next, shot.level);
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
    const { strike, damageType } = shot.payload.bolt;
    if (!strike) {
      shot.look = createFireBolt(this.s, shot.x, shot.y, shot.z, shot.level, damageType);
      if (this.onLight) this.onLight(shot.look.source, true);
    }
    this.flying.push(shot);
  }

  fly(shot, dt) {
    let distance = shot.payload.bolt.strike ? shot.left : shot.speed * dt;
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
    if (!shot.look) return;
    if (this.onLight) this.onLight(shot.look.source, false);
    shot.look.dispose();
  }

  dropFlames(flames) {
    if (this.onLight) this.onLight(flames.source, false);
    flames.dispose();
  }

  afflict(creature, element, { damage = 0, seconds, pace = 1 }, radius, height) {
    const known = this.auras.find((aura) => aura.creature === creature && aura.element === element);
    const flames = known ? known.flames : createBurnFlames(this.s, radius, height, element);
    if (!known && this.onLight) this.onLight(flames.source, true);
    if (known) this.auras.splice(this.auras.indexOf(known), 1);
    this.auras.push({ creature, element, flames, damage, pace, ticks: Math.round(seconds / BURN_TICK), wait: BURN_TICK });
    if (pace !== 1 && this.onPace) this.onPace(creature, pace);
  }

  release(aura) {
    if (aura.pace !== 1 && this.onPace) this.onPace(aura.creature, 1);
  }

  hold(aura, dt) {
    const { creature, flames } = aura;
    if (creature.dead) return false;
    const spot = this.flameSpot(creature);
    if (!spot) return false;
    flames.place(spot.x, spot.y, spot.z, spot.level, dt);
    flames.setStrength(spot.shown ? Math.min(1, (aura.ticks - 1 + aura.wait / BURN_TICK) / WEAK_FROM + 0.25) : 0);
    aura.wait -= dt;
    if (aura.wait > 0) return true;
    aura.wait += BURN_TICK;
    aura.ticks -= 1;
    if (aura.damage > 0 && this.onBurn) this.onBurn(creature, aura.damage, aura.element);
    return aura.ticks > 0 && !creature.dead;
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.flying = this.flying.filter((shot) => this.fly(shot, dt));
    this.auras = this.auras.filter((aura) => {
      if (this.hold(aura, dt)) return true;
      this.release(aura);
      aura.flames.setStrength(0);
      this.fading.push({ flames: aura.flames, left: FADE_SECONDS });
      return false;
    });
    this.fading = this.fading.filter((item) => {
      item.left -= dt;
      if (item.left > 0) return true;
      this.dropFlames(item.flames);
      return false;
    });
  }

  clear() {
    for (const shot of this.flying) this.drop(shot);
    for (const aura of this.auras) this.release(aura);
    for (const { flames } of [...this.auras, ...this.fading]) this.dropFlames(flames);
    this.flying = [];
    this.fading = [];
    this.auras = [];
  }
}
