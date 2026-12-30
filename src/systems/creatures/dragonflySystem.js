// Vážky — prudce přelétají nad vodou, visí na místě a občas usednou na rákos.
// Před hráčem uhnou, v noci a v dešti se schovají na břehu. Jsou jen pro ozdobu.
// Kreslení mají společné s ostatními drobnými zvířaty (SmallAnimals).
import SmallAnimals from './smallAnimals.js';
import { DRAGONFLY } from '../../data/catalogs/dragonflies.js';
import { cellToWorld } from '../../utils/gridMath.js';
import { hash01 } from '../../utils/noise.js';
import { levelOfEntry } from '../../data/maps/areaShape.js';

const MAX_STEP = 0.1;
const ACTIVE_RANGE = 45;
const HOME_RANGE = 5;
const STALK_RANGE = 7;
const MAX_STALKS = 8;
const DART_SPEED = 4.6;
const SCARED_SPEED = 6.5;
const BRAKE = 4.5;
const LEAST_SPEED = 0.35;
const TURN_RATE = 11;
const HOVER_MIN = 0.4;
const HOVER_SPREAD = 1.8;
const CRUISE_MIN = 0.35;
const CRUISE_SPREAD = 1;
const LAND_SHARE = 0.16;
const LAND_SECONDS = 0.5;
const REST_MIN = 3;
const REST_SPREAD = 7;
const HIDE_MIN = 1;
const HIDE_SPREAD = 9;
const LEG_SECONDS = 4;
const LEG_TRIES = 7;
const SCARE_RANGE = 1.8;
const ESCAPE_REACH = 3.2;
const ARRIVE_RANGE = 0.12;
const PATH_STEP = 0.5;
const PATH_RADIUS = 0.12;
const MAX_CLIMB = 1.1;
const FLAP_SPEED = 47;
const FLAP_SWING = 0.42;
const REST_DROOP = -0.12;
const DART_PITCH = 0.22;

const KIND = { key: 'dragonflies', name: 'dragonfly', pose: 'dragonflyPose', height: 0.16, tiltReach: 0.2 };

export default class DragonflySystem extends SmallAnimals {

  constructor(scene) {
    super(scene, KIND);
    this.surfaceAt = null;
    this.isClear = null;
    this.stalkTop = null;
    this.badTime = false;
  }

  create(layout, { groundAt, playerAt, shores, surfaceAt, isClear, stalkTop }) {
    this.clear();
    if (!layout) return;
    this.groundAt = groundAt;
    this.playerAt = playerAt;
    this.surfaceAt = surfaceAt;
    this.isClear = isClear;
    this.stalkTop = stalkTop;
    this.time = 0;
    const seed = Number.isFinite(layout.seed) ? layout.seed : 1;
    const stalks = this.stalksOf(layout);
    const wild = shores
      .filter(({ cx, cz, swamp }) => hash01(cx * 2.17 - seed, cz * 1.31 + seed) < DRAGONFLY.shoreShare + (DRAGONFLY.swampShare - DRAGONFLY.shoreShare) * swamp)
      .map(({ cx, cz }) => this.spotInCell(cx, cz, 5));
    const spots = [...this.brushSpots(layout.dragonflies, DRAGONFLY.brushCount), ...wild].slice(0, DRAGONFLY.maxCount);
    this.populate(spots.map((spot, index) => this.makeDragonfly(spot, index, stalks)).filter(Boolean));
  }

  stalksOf(layout) {
    const kinds = new Set(DRAGONFLY.stalks);
    return (layout.decorations || [])
      .filter((entry) => entry && kinds.has(entry.key) && !entry.deck && levelOfEntry(entry) === 0)
      .map((entry) => ({
        key: entry.key,
        x: cellToWorld(entry.cx) + (entry.offsetX || 0),
        z: cellToWorld(entry.cz) + (entry.offsetZ || 0),
      }));
  }

  makeDragonfly({ x, z }, index, stalks) {
    const ground = this.surfaceAt(x, z);
    if (!Number.isFinite(ground)) return null;
    return {
      ...this.newAnimal(x, z, index, DRAGONFLY),
      ground,
      targetY: ground,
      stalks: stalks
        .map((stalk) => ({ stalk, gap: Math.hypot(stalk.x - x, stalk.z - z) }))
        .filter(({ gap }) => gap < STALK_RANGE)
        .sort((a, b) => a.gap - b.gap)
        .slice(0, MAX_STALKS)
        .map(({ stalk }) => stalk),
      stalk: null,
      state: 'hidden',
      sink: 1,
      flap: index,
      scared: 0,
      landing: null,
      pitch: 0,
    };
  }

  update(dt, focus, badTime) {
    this.badTime = badTime;
    if (!this.mesh || !this.animals.length || !focus) return;
    const step = Math.min(dt, MAX_STEP);
    this.time += step;
    const player = this.playerAt();
    for (const dragonfly of this.animals) {
      if (Math.hypot(focus.x - dragonfly.x, focus.z - dragonfly.z) > ACTIVE_RANGE) continue;
      this.think(dragonfly, step, player);
    }
  }

  think(dragonfly, dt, player) {
    dragonfly.timer -= dt;
    dragonfly.scared = Math.max(0, dragonfly.scared - dt);
    const near = player && Math.hypot(player.x - dragonfly.x, player.z - dragonfly.z) < SCARE_RANGE;
    const startled = near && !dragonfly.scared && !this.badTime;
    let hurry = 0;
    switch (dragonfly.state) {
      case 'hidden':
        if (dragonfly.timer > 0 || this.badTime || near) return;
        dragonfly.sink = 0;
        this.chooseLeg(dragonfly);
        break;
      case 'resting':
        if (startled) this.escape(dragonfly, player);
        else if (dragonfly.timer <= 0 || this.badTime) this.chooseLeg(dragonfly);
        break;
      case 'hovering':
        if (startled) this.escape(dragonfly, player);
        else if (dragonfly.timer <= 0) this.chooseLeg(dragonfly);
        break;
      case 'darting':
        if (startled) this.escape(dragonfly, player);
        hurry = this.dart(dragonfly, dt);
        break;
      case 'landing':
        if (startled) this.escape(dragonfly, player);
        else this.land(dragonfly, dt);
        break;
      default:
        break;
    }
    this.moveWings(dragonfly, dt, hurry);
  }

  moveWings(dragonfly, dt, hurry) {
    const ease = Math.min(1, dt * 9);
    if (dragonfly.state === 'resting') {
      dragonfly.phase += (REST_DROOP - dragonfly.phase) * ease;
      dragonfly.walk += (REST_DROOP - dragonfly.walk) * ease;
    } else {
      dragonfly.flap = (dragonfly.flap + dt * FLAP_SPEED) % (Math.PI * 2);
      dragonfly.phase = 0.08 + FLAP_SWING * Math.sin(dragonfly.flap);
      dragonfly.walk = 0.08 + FLAP_SWING * Math.sin(dragonfly.flap + 2.2);
    }
    dragonfly.pitch += (DART_PITCH * hurry - dragonfly.pitch) * ease;
  }

  chooseLeg(dragonfly) {
    dragonfly.stalk = null;
    if (this.badTime || this.random(dragonfly) < LAND_SHARE) {
      const pick = Math.floor(this.random(dragonfly) * dragonfly.stalks.length);
      for (let index = 0; index < dragonfly.stalks.length; index += 1) {
        const stalk = dragonfly.stalks[(pick + index) % dragonfly.stalks.length];
        if (!this.pathOk(dragonfly, stalk.x, stalk.z)) continue;
        const top = this.stalkTop(stalk, 0);
        if (!top) continue;
        dragonfly.stalk = top;
        this.dartTo(dragonfly, top.x, top.y + 0.15, top.z);
        return;
      }
    }
    if (this.badTime) {
      this.dartHome(dragonfly);
      return;
    }
    for (let attempt = 0; attempt < LEG_TRIES; attempt += 1) {
      const angle = this.random(dragonfly) * Math.PI * 2;
      const reach = Math.sqrt(this.random(dragonfly)) * HOME_RANGE;
      if (this.tryDart(dragonfly, dragonfly.homeX + Math.cos(angle) * reach, dragonfly.homeZ + Math.sin(angle) * reach)) return;
    }
    this.dartHome(dragonfly);
  }

  tryDart(dragonfly, x, z) {
    if (!this.pathOk(dragonfly, x, z)) return false;
    this.dartTo(dragonfly, x, this.surfaceAt(x, z) + CRUISE_MIN + this.random(dragonfly) * CRUISE_SPREAD, z);
    return true;
  }

  dartHome(dragonfly) {
    this.dartTo(dragonfly, dragonfly.homeX, this.surfaceAt(dragonfly.homeX, dragonfly.homeZ) + CRUISE_MIN, dragonfly.homeZ);
  }

  dartTo(dragonfly, x, y, z) {
    dragonfly.state = 'darting';
    dragonfly.landing = null;
    dragonfly.targetX = x;
    dragonfly.targetY = y;
    dragonfly.targetZ = z;
    dragonfly.timer = LEG_SECONDS;
  }

  escape(dragonfly, player) {
    const away = Math.atan2(dragonfly.x - player.x, dragonfly.z - player.z);
    dragonfly.scared = 1;
    dragonfly.stalk = null;
    for (let attempt = 0; attempt < LEG_TRIES; attempt += 1) {
      const yaw = away + (this.random(dragonfly) - 0.5) * (0.8 + attempt * 0.6);
      if (this.tryDart(dragonfly, dragonfly.x + Math.sin(yaw) * ESCAPE_REACH, dragonfly.z + Math.cos(yaw) * ESCAPE_REACH)) return;
    }
    this.dartHome(dragonfly);
  }

  dart(dragonfly, dt) {
    const dx = dragonfly.targetX - dragonfly.x;
    const dy = dragonfly.targetY - dragonfly.ground;
    const dz = dragonfly.targetZ - dragonfly.z;
    const distance = Math.hypot(dx, dy, dz);
    if (distance < ARRIVE_RANGE || dragonfly.timer <= 0) {
      this.arrive(dragonfly);
      return 0;
    }
    if (Math.hypot(dx, dz) > ARRIVE_RANGE) this.turnBy(dragonfly, Math.atan2(dx, dz), TURN_RATE * dt);
    const most = dragonfly.scared ? SCARED_SPEED : DART_SPEED;
    const speed = Math.max(LEAST_SPEED, Math.min(most, distance * BRAKE));
    const share = Math.min(1, speed * dt / distance);
    const x = dragonfly.x + dx * share;
    const z = dragonfly.z + dz * share;
    const surface = this.surfaceAt(x, z);
    if (!Number.isFinite(surface)) {
      dragonfly.timer = 0;
      return 0;
    }
    dragonfly.x = x;
    dragonfly.z = z;
    dragonfly.ground = Math.max(surface + 0.1, dragonfly.ground + dy * share);
    return speed / most;
  }

  arrive(dragonfly) {
    if (dragonfly.stalk) this.landAt(dragonfly, dragonfly.stalk.x, dragonfly.stalk.y, dragonfly.stalk.z);
    else if (this.badTime) this.landAt(dragonfly, dragonfly.x, this.surfaceAt(dragonfly.x, dragonfly.z), dragonfly.z);
    else {
      dragonfly.state = 'hovering';
      dragonfly.timer = HOVER_MIN + this.random(dragonfly) * HOVER_SPREAD;
    }
  }

  landAt(dragonfly, x, y, z) {
    dragonfly.state = 'landing';
    dragonfly.landing = { fromX: dragonfly.x, fromY: dragonfly.ground, fromZ: dragonfly.z, x, y, z, t: 0 };
  }

  land(dragonfly, dt) {
    const { landing } = dragonfly;
    landing.t = Math.min(1, landing.t + dt / LAND_SECONDS);
    const t = landing.t * landing.t * (3 - 2 * landing.t);
    dragonfly.x = landing.fromX + (landing.x - landing.fromX) * t;
    dragonfly.ground = landing.fromY + (landing.y - landing.fromY) * t;
    dragonfly.z = landing.fromZ + (landing.z - landing.fromZ) * t;
    if (landing.t < 1) return;
    dragonfly.landing = null;
    dragonfly.state = this.badTime ? 'hidden' : 'resting';
    dragonfly.sink = this.badTime ? 1 : 0;
    dragonfly.timer = this.badTime
      ? HIDE_MIN + this.random(dragonfly) * HIDE_SPREAD
      : REST_MIN + this.random(dragonfly) * REST_SPREAD;
  }

  pathOk(dragonfly, x, z) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x - dragonfly.x, z - dragonfly.z) / PATH_STEP));
    let previous = this.surfaceAt(dragonfly.x, dragonfly.z);
    for (let step = 1; step <= steps; step += 1) {
      const atX = dragonfly.x + (x - dragonfly.x) * (step / steps);
      const atZ = dragonfly.z + (z - dragonfly.z) * (step / steps);
      const surface = this.surfaceAt(atX, atZ);
      if (!Number.isFinite(surface) || Math.abs(surface - previous) > MAX_CLIMB || !this.isClear(atX, atZ, PATH_RADIUS)) return false;
      previous = surface;
    }
    return true;
  }

  liftOf(dragonfly) {
    return dragonfly.state === 'hovering' ? Math.sin(this.time * 3.1 + dragonfly.seed) * 0.03 : 0;
  }

  pitchOf(dragonfly) {
    return dragonfly.pitch;
  }
}
