// Motýli — třepotavě poletují kolem květin a ibišků, sedají na ně a pomalu otevírají křídla.
// Před hráčem z květu vzlétnou, v noci a v dešti zalezou pod květy. Jsou jen pro ozdobu.
// Kreslení mají společné s ostatními drobnými zvířaty (SmallAnimals).
import SmallAnimals from './smallAnimals.js';
import { BUTTERFLY } from '../../data/catalogs/butterflies.js';
import { cellToWorld } from '../../utils/gridMath.js';
import { hash01 } from '../../utils/noise.js';
import { levelOfEntry } from '../../data/maps/areaShape.js';

const MAX_STEP = 0.1;
const ACTIVE_RANGE = 45;
const BLOOM_RANGE = 8;
const MAX_BLOOMS = 8;
const WANDER_RANGE = 3.5;
const FLY_SPEED = 0.95;
const SCARED_SPEED = 2.1;
const SCARED_SECONDS = 1.3;
const SCARE_RANGE = 1.6;
const TURN_RATE = 5;
const WEAVE = 1.1;
const WEAVE_SPEED = 2.6;
const CRUISE_MIN = 0.6;
const CRUISE_SPREAD = 0.9;
const LEAST_HEIGHT = 0.25;
const ARRIVE_RANGE = 0.55;
const LEG_SECONDS = 7;
const LAND_SECONDS = 0.8;
const LAND_SHARE = 0.55;
const REST_MIN = 2.5;
const REST_SPREAD = 6;
const HIDE_MIN = 2;
const HIDE_SPREAD = 10;
const FLAP_SPEED = 40;
const FLAP_MIDDLE = 0.35;
const FLAP_SWING = 0.95;
const REST_MIDDLE = 0.78;
const REST_SWING = 0.62;
const REST_SPEED = 1.5;
const FLY_PITCH = -0.3;
const PATH_STEP = 0.5;
const PATH_RADIUS = 0.1;
const MAX_CLIMB = 1.2;
const LEG_TRIES = 6;

const KIND = { key: 'butterflies', name: 'butterfly', pose: 'butterflyPose', height: 0.1, tiltReach: 0.2 };

export default class ButterflySystem extends SmallAnimals {

  constructor(scene) {
    super(scene, KIND);
    this.isFree = null;
    this.bloomTop = null;
    this.badTime = false;
  }

  create(layout, { groundAt, playerAt, isFree, bloomTop }) {
    this.clear();
    if (!layout) return;
    this.groundAt = groundAt;
    this.playerAt = playerAt;
    this.isFree = isFree;
    this.bloomTop = bloomTop;
    this.time = 0;
    const seed = Number.isFinite(layout.seed) ? layout.seed : 1;
    const blooms = this.bloomsOf(layout);
    const spots = [
      ...this.brushSpots(layout.butterflies, BUTTERFLY.brushCount),
      ...blooms.filter(({ cx, cz }) => hash01(cx * 1.91 + seed, cz * 1.13 - seed) < BUTTERFLY.bloomShare),
    ].slice(0, BUTTERFLY.maxCount);
    this.populate(spots.map((spot, index) => this.makeButterfly(spot, index, blooms)).filter(Boolean));
  }

  bloomsOf(layout) {
    const kinds = new Set(BUTTERFLY.blooms);
    return (layout.decorations || [])
      .filter((entry) => entry && kinds.has(entry.key) && !entry.deck && levelOfEntry(entry) === 0)
      .map((entry) => ({
        key: entry.key,
        cx: entry.cx,
        cz: entry.cz,
        x: cellToWorld(entry.cx) + (entry.offsetX || 0),
        z: cellToWorld(entry.cz) + (entry.offsetZ || 0),
      }));
  }

  makeButterfly({ x, z }, index, blooms) {
    const ground = this.groundAt(x, z);
    if (!Number.isFinite(ground)) return null;
    return {
      ...this.newAnimal(x, z, index, BUTTERFLY),
      ground,
      blooms: blooms
        .map((bloom) => ({ bloom, gap: Math.hypot(bloom.x - x, bloom.z - z) }))
        .filter(({ gap }) => gap < BLOOM_RANGE)
        .sort((a, b) => a.gap - b.gap)
        .slice(0, MAX_BLOOMS)
        .map(({ bloom }) => bloom),
      bloom: null,
      state: 'hidden',
      sink: 1,
      flap: index,
      cruise: CRUISE_MIN,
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
    for (const butterfly of this.animals) {
      if (Math.hypot(focus.x - butterfly.x, focus.z - butterfly.z) > ACTIVE_RANGE) continue;
      this.think(butterfly, step, player);
    }
  }

  think(butterfly, dt, player) {
    butterfly.timer -= dt;
    butterfly.scared = Math.max(0, butterfly.scared - dt);
    const near = player && Math.hypot(player.x - butterfly.x, player.z - butterfly.z) < SCARE_RANGE;
    switch (butterfly.state) {
      case 'hidden':
        if (butterfly.timer > 0 || this.badTime || near) return;
        butterfly.sink = 0;
        this.takeOff(butterfly);
        break;
      case 'resting':
        if (near) this.escape(butterfly, player);
        else if (butterfly.timer <= 0) this.takeOff(butterfly);
        break;
      case 'flying':
        if (near && !butterfly.scared) this.escape(butterfly, player);
        this.fly(butterfly, dt);
        break;
      case 'landing':
        if (near && !this.badTime) this.escape(butterfly, player);
        else this.land(butterfly, dt);
        break;
      default:
        break;
    }
    this.moveWings(butterfly, dt);
  }

  moveWings(butterfly, dt) {
    const resting = butterfly.state === 'resting';
    if (resting) {
      const open = REST_MIDDLE + REST_SWING * Math.sin(this.time * REST_SPEED + butterfly.seed);
      butterfly.phase += (open - butterfly.phase) * Math.min(1, dt * 8);
    } else {
      butterfly.flap = (butterfly.flap + dt * FLAP_SPEED * (butterfly.scared ? 1.3 : 1)) % (Math.PI * 2);
      butterfly.phase = FLAP_MIDDLE + FLAP_SWING * Math.sin(butterfly.flap);
    }
    butterfly.pitch += ((resting ? 0 : FLY_PITCH) - butterfly.pitch) * Math.min(1, dt * 6);
  }

  takeOff(butterfly) {
    butterfly.bloom = null;
    if (this.badTime || this.random(butterfly) < LAND_SHARE) {
      const pick = Math.floor(this.random(butterfly) * butterfly.blooms.length);
      for (let index = 0; index < butterfly.blooms.length; index += 1) {
        const bloom = butterfly.blooms[(pick + index) % butterfly.blooms.length];
        if (Math.hypot(bloom.x - butterfly.x, bloom.z - butterfly.z) < ARRIVE_RANGE && !this.badTime) continue;
        if (!this.pathOk(butterfly, bloom.x, bloom.z)) continue;
        butterfly.bloom = bloom;
        this.flyTo(butterfly, bloom.x, bloom.z);
        return;
      }
    }
    this.wander(butterfly);
  }

  wander(butterfly) {
    for (let attempt = 0; attempt < LEG_TRIES; attempt += 1) {
      const angle = this.random(butterfly) * Math.PI * 2;
      const reach = Math.sqrt(this.random(butterfly)) * WANDER_RANGE;
      const x = butterfly.homeX + Math.cos(angle) * reach;
      const z = butterfly.homeZ + Math.sin(angle) * reach;
      if (!this.pathOk(butterfly, x, z)) continue;
      this.flyTo(butterfly, x, z);
      return;
    }
    this.flyTo(butterfly, butterfly.homeX, butterfly.homeZ);
  }

  escape(butterfly, player) {
    const away = Math.atan2(butterfly.x - player.x, butterfly.z - player.z);
    butterfly.scared = SCARED_SECONDS;
    butterfly.bloom = null;
    butterfly.landing = null;
    for (let attempt = 0; attempt < LEG_TRIES; attempt += 1) {
      const yaw = away + (this.random(butterfly) - 0.5) * (0.8 + attempt * 0.6);
      const x = butterfly.x + Math.sin(yaw) * 3;
      const z = butterfly.z + Math.cos(yaw) * 3;
      if (!this.pathOk(butterfly, x, z)) continue;
      this.flyTo(butterfly, x, z);
      butterfly.cruise = CRUISE_MIN + CRUISE_SPREAD;
      return;
    }
    this.flyTo(butterfly, butterfly.homeX, butterfly.homeZ);
  }

  flyTo(butterfly, x, z) {
    butterfly.state = 'flying';
    butterfly.targetX = x;
    butterfly.targetZ = z;
    butterfly.timer = LEG_SECONDS;
    butterfly.cruise = CRUISE_MIN + this.random(butterfly) * CRUISE_SPREAD;
  }

  fly(butterfly, dt) {
    const dx = butterfly.targetX - butterfly.x;
    const dz = butterfly.targetZ - butterfly.z;
    const distance = Math.hypot(dx, dz);
    if (distance < ARRIVE_RANGE || butterfly.timer <= 0) {
      if (distance < ARRIVE_RANGE && butterfly.bloom && this.startLanding(butterfly)) return;
      if (this.badTime) this.landOnGround(butterfly);
      else this.takeOff(butterfly);
      return;
    }
    const weave = Math.sin(this.time * WEAVE_SPEED + butterfly.seed) * WEAVE * Math.min(1, distance / 1.5);
    this.turnBy(butterfly, Math.atan2(dx, dz) + weave, TURN_RATE * dt);
    const speed = butterfly.scared ? SCARED_SPEED : FLY_SPEED;
    const x = butterfly.x + Math.sin(butterfly.yaw) * speed * dt;
    const z = butterfly.z + Math.cos(butterfly.yaw) * speed * dt;
    const ground = this.groundAt(x, z);
    if (!Number.isFinite(ground)) {
      butterfly.timer = 0;
      return;
    }
    butterfly.x = x;
    butterfly.z = z;
    const bob = Math.sin(this.time * 3.7 + butterfly.seed * 2) * 0.16 + Math.sin(this.time * 8.3 + butterfly.seed) * 0.06;
    const wanted = ground + butterfly.cruise + bob;
    butterfly.ground = Math.max(ground + LEAST_HEIGHT, butterfly.ground + (wanted - butterfly.ground) * Math.min(1, dt * 3));
  }

  startLanding(butterfly) {
    const top = this.bloomTop(butterfly.bloom, this.random(butterfly));
    if (!top) {
      butterfly.blooms = butterfly.blooms.filter((bloom) => bloom !== butterfly.bloom);
      return false;
    }
    this.landAt(butterfly, top.x, this.badTime ? this.groundAt(top.x, top.z) : top.y, top.z);
    return true;
  }

  landOnGround(butterfly) {
    this.landAt(butterfly, butterfly.x, this.groundAt(butterfly.x, butterfly.z), butterfly.z);
  }

  landAt(butterfly, x, y, z) {
    butterfly.state = 'landing';
    butterfly.landing = { fromX: butterfly.x, fromY: butterfly.ground, fromZ: butterfly.z, x, y, z, t: 0 };
  }

  land(butterfly, dt) {
    const { landing } = butterfly;
    landing.t = Math.min(1, landing.t + dt / LAND_SECONDS);
    const t = landing.t * landing.t * (3 - 2 * landing.t);
    butterfly.x = landing.fromX + (landing.x - landing.fromX) * t;
    butterfly.ground = landing.fromY + (landing.y - landing.fromY) * t;
    butterfly.z = landing.fromZ + (landing.z - landing.fromZ) * t;
    if (landing.t < 1) return;
    butterfly.landing = null;
    butterfly.state = this.badTime ? 'hidden' : 'resting';
    butterfly.sink = this.badTime ? 1 : 0;
    butterfly.timer = this.badTime
      ? HIDE_MIN + this.random(butterfly) * HIDE_SPREAD
      : REST_MIN + this.random(butterfly) * REST_SPREAD;
  }

  pathOk(butterfly, x, z) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x - butterfly.x, z - butterfly.z) / PATH_STEP));
    let previous = this.groundAt(butterfly.x, butterfly.z);
    for (let step = 1; step <= steps; step += 1) {
      const atX = butterfly.x + (x - butterfly.x) * (step / steps);
      const atZ = butterfly.z + (z - butterfly.z) * (step / steps);
      const ground = this.groundAt(atX, atZ);
      if (!Number.isFinite(ground) || Math.abs(ground - previous) > MAX_CLIMB || !this.isFree(atX, atZ, PATH_RADIUS)) return false;
      previous = ground;
    }
    return true;
  }

  pitchOf(butterfly) {
    return butterfly.pitch;
  }
}
