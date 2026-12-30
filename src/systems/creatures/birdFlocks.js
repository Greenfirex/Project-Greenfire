// Společný základ ptačích hejn (papoušci, racci) — posedávají, rozhlížejí se, zobou a přeletují mezi místy.
// Když se hráč přiblíží nebo se poblízku bojuje, celé hejno s křikem vzlétne a usadí se jinde.
// Kde hejno žije, kam sedá a co ho vyplaší, si určuje každý druh sám.
import SmallAnimals, { wrapAngle } from './smallAnimals.js';
import { cellToWorld } from '../../utils/gridMath.js';
import { hash01, smoothstep } from '../../utils/noise.js';
import { levelOfEntry } from '../../data/maps/areaShape.js';

const MAX_STEP = 0.1;
const ACTIVE_RANGE = 55;
const SAFE_FROM_PLAYER = 15;
const REST_MIN = 25;
const REST_SPREAD = 50;
const LAZY_DELAY = 2.5;
const SCARED_DELAY = 0.45;
const SCARED_SPEED = 7.5;
const SCARED_BOW = 0.55;
const SCARED_RISE = 0.5;
const CLIMB_CURVE = 4;
const SCARED_CLIMB_CURVE = 2.3;
const WALL_CLIMB_CURVE = 12;
const SCARED_WINGS = [2.3, 0, 1.5];
const LAZY_WINGS = [0.8];
const CRY_AGAIN = 0.6;
const CRY_MIN = 0.4;
const CRY_SPREAD = 1.4;
const CALL_MIN = 9;
const CALL_SPREAD = 22;
const LANDING_TRIES = 12;
const LANDING_RADIUS = 0.3;
const ELBOW_ROOM = 0.7;
const LOW_SPREAD = 2.6;
const FLY_SPEED = 6.5;
const FLY_MIN_SECONDS = 1.6;
const FLY_BOW = 0.28;
const CRUISE_CLEARANCE = 5;
const PATH_SAMPLES = 10;
const DETOURS = [1, -1, 2, -2, 3, -3];
const ROCK_STEP = 0.6;
const ROCK_CLEARANCE = 0.9;
const ROCK_SIDE = 0.5;
const PERCH_CLEAR = 0.6;
const EASY_RISE = 9;
const RISE_SPEED = 3.5;
const WALL_RISE_SPEED = 2;
const GLIDE_FLAP = 0.12;
const MAX_PITCH = 0.7;
const MAX_ROLL = 0.6;
const LOOK_SPEED = 9;
const LOOK_REACH = 1.1;
const PECK_LEAN = 1.08;
const NOD_LEAN = 0.35;
const SLEEP_LEAN = 0.25;

export default class BirdFlocks extends SmallAnimals {

  constructor(scene, kind, def) {
    super(scene, kind);
    this.def = def;
    this.flocks = [];
    this.isFree = null;
    this.perchPoints = null;
    this.onCall = null;
    this.onScatter = null;
    this.onWings = null;
    this.quiet = false;
    this.nearby = false;
  }

  prepare(layout, { groundAt, playerAt, isFree, perchPoints }) {
    this.clear();
    this.flocks = [];
    this.nearby = false;
    if (!layout) return false;
    this.groundAt = groundAt;
    this.playerAt = playerAt;
    this.isFree = isFree;
    this.perchPoints = perchPoints;
    this.time = 0;
    return true;
  }

  settleHomes(homes, sitesOf) {
    this.flocks = homes.map((home, index) => this.makeFlock(home, index, sitesOf));
    this.populate(this.flocks.flatMap((flock) => flock.members));
  }

  placesOf(layout, keys, kind) {
    const kinds = new Set(keys);
    return (layout.decorations || [])
      .filter((entry) => entry && kinds.has(entry.key) && !entry.deck && levelOfEntry(entry) === 0)
      .map((entry) => ({
        kind,
        key: entry.key,
        cx: entry.cx,
        cz: entry.cz,
        x: cellToWorld(entry.cx) + (entry.offsetX || 0),
        z: cellToWorld(entry.cz) + (entry.offsetZ || 0),
      }));
  }

  near(places, home, range, most) {
    return places
      .map((place) => ({ place, gap: Math.hypot(place.x - home.x, place.z - home.z) }))
      .filter(({ gap }) => gap < range)
      .sort((a, b) => a.gap - b.gap)
      .slice(0, most)
      .map(({ place }) => place);
  }

  spreadHomes(homes, places, spacing, mapSeed, fits) {
    const seed = Number.isFinite(mapSeed) ? mapSeed : 1;
    const ordered = places
      .map((place) => ({ place, order: hash01(place.cx * 1.37 + seed, place.cz * 0.83 - seed) }))
      .sort((a, b) => a.order - b.order);
    for (const { place } of ordered) this.addHome(homes, place, spacing, fits);
  }

  addHome(homes, place, spacing, fits = null) {
    if (homes.length >= this.def.maxFlocks) return;
    if (homes.some((home) => Math.hypot(home.x - place.x, home.z - place.z) < spacing)) return;
    if (!fits || fits(place)) homes.push(place);
  }

  makeFlock(home, index, sitesOf) {
    const flock = {
      seed: hash01(home.x * 0.61 + index, home.z * 0.37 - index) * 100,
      roll: 0,
      x: home.x,
      z: home.z,
      site: null,
      timer: 0,
      callTimer: 0,
      members: [],
      sites: [],
    };
    flock.sites = sitesOf(home, flock);
    const size = this.def.flockMin + Math.floor(this.random(flock) * (this.def.flockMax - this.def.flockMin + 1));
    for (let member = 0; member < size; member += 1) {
      flock.members.push({
        ...this.newAnimal(home.x, home.z, index * 10 + member, this.def),
        state: 'waiting',
        sink: 1,
        delay: 0,
        flight: null,
        pitch: 0,
        bank: 0,
        low: false,
        look: 0,
        lookTimer: 0,
        lean: 0,
      });
    }
    return flock;
  }

  update(dt, focus, { quiet, fight }) {
    this.quiet = quiet;
    this.nearby = false;
    if (!this.mesh || !this.flocks.length || !focus) return;
    const step = Math.min(dt, MAX_STEP);
    this.time += step;
    const player = this.playerAt();
    for (const flock of this.flocks) {
      const awake = Math.hypot(focus.x - flock.x, focus.z - flock.z) < ACTIVE_RANGE;
      if (!awake && !flock.members.some((bird) => bird.state === 'flying')) continue;
      if (!flock.site) this.settle(flock);
      if (!flock.site) continue;
      this.thinkFlock(flock, step, player, fight);
      for (const bird of flock.members) this.think(bird, step);
    }
  }

  settle(flock) {
    const player = this.playerAt();
    const found = this.findSite(flock, player);
    if (!found) return;
    flock.members.forEach((bird, index) => {
      this.moveTo(bird, found.spots[index]);
      bird.sink = 0;
      this.arrive(bird, found.spots[index], found.site);
    });
    this.arriveAt(flock, found.site);
  }

  moveTo(bird, { x, y, z }) {
    bird.x = x;
    bird.z = z;
    bird.ground = y;
  }

  arriveAt(flock, site) {
    flock.site = site;
    flock.x = site.x;
    flock.z = site.z;
    flock.timer = REST_MIN + this.random(flock) * REST_SPREAD;
    flock.callTimer = CALL_MIN + this.random(flock) * CALL_SPREAD;
  }

  thinkFlock(flock, dt, player, fight) {
    this.nearby = true;
    if (flock.members.some((bird) => bird.state !== 'sitting' && bird.state !== 'soaring')) return;
    flock.timer -= dt;
    flock.callTimer -= dt;
    if (player && flock.members.some((bird) => this.scares(bird, player, fight))) {
      this.takeOff(flock, player, true);
      return;
    }
    if (this.quiet && !this.mustLeave(flock)) return;
    if (flock.timer <= 0 || this.mustLeave(flock)) {
      this.takeOff(flock, player, false);
      return;
    }
    if (flock.callTimer > 0) return;
    flock.callTimer = CALL_MIN + this.random(flock) * CALL_SPREAD;
    this.call(flock.members[Math.floor(this.random(flock) * flock.members.length)]);
  }

  scares(bird, player, fight) {
    return Math.hypot(player.x - bird.x, player.z - bird.z) < this.scareRange(bird, fight);
  }

  call({ x, z }, alarm = false) {
    if (this.onCall) this.onCall(x, z, alarm);
  }

  takeOff(flock, player, scared) {
    const found = this.findSite(flock, player, scared);
    if (!found) {
      flock.timer = REST_MIN;
      return;
    }
    if (!scared) this.call(flock.members[0]);
    const delay = scared ? SCARED_DELAY : LAZY_DELAY;
    const bow = (this.random(flock) < 0.5 ? -1 : 1) * FLY_BOW * (0.4 + 0.6 * this.random(flock));
    flock.members.forEach((bird, index) => {
      bird.state = 'leaving';
      bird.delay = index ? this.random(flock) * delay : 0;
      const ownBow = scared ? (this.random(flock) * 2 - 1) * SCARED_BOW : bow * (0.8 + 0.4 * this.random(flock));
      bird.flight = this.planFlight(bird, found.spots[index], found.site, ownBow, scared);
      bird.flight.wings = (scared ? SCARED_WINGS : LAZY_WINGS)[index] || 0;
    });
    this.arriveAt(flock, found.site);
  }

  findSite(flock, player, scared = false) {
    const costOf = this.siteCost(flock, scared);
    const order = flock.sites
      .filter((site) => site !== flock.site && (!player || site.kind === 'sky' || Math.hypot(site.x - player.x, site.z - player.z) > SAFE_FROM_PLAYER))
      .map((site) => ({ site, order: this.random(flock) + costOf(site) }))
      .sort((a, b) => a.order - b.order);
    for (const { site } of order) {
      const spots = this.spotsAt(site, flock);
      if (spots) return { site, spots };
    }
    return null;
  }

  spotsAt(site, flock) {
    const need = flock.members.length;
    const spots = [];
    const roomy = ({ x, z }) => spots.every((spot) => Math.hypot(spot.x - x, spot.z - z) >= ELBOW_ROOM);
    if (site.kind !== 'ground') {
      for (const point of this.perchPoints(site)) {
        if (spots.length < need && roomy(point)) spots.push(point);
      }
    }
    if (site.kind === 'tree') return spots.length === need ? spots : null;
    for (let attempt = 0; attempt < LANDING_TRIES && spots.length < need; attempt += 1) {
      const angle = this.random(flock) * Math.PI * 2;
      const reach = 0.4 + this.random(flock) * LOW_SPREAD;
      const x = site.x + Math.cos(angle) * reach;
      const z = site.z + Math.sin(angle) * reach;
      if (this.isFree(x, z, LANDING_RADIUS) && roomy({ x, z })) spots.push({ x, y: this.groundAt(x, z), z });
    }
    return spots.length === need ? spots : null;
  }

  planFlight(bird, to, site, bow, scared) {
    const from = { x: bird.x, y: bird.ground, z: bird.z };
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const usual = scared ? SCARED_CLIMB_CURVE : CLIMB_CURVE;
    const ways = [usual, WALL_CLIMB_CURVE].flatMap((curve) => DETOURS.map((detour) => ({ curve, detour })));
    let best = null;
    for (const { curve, detour } of ways) {
      const side = bow * detour;
      const path = { from, middle: { x: from.x + dx / 2 - dz * side, z: from.z + dz / 2 + dx * side }, to };
      const need = this.riseOverRocks(path, curve);
      if (!best || need < best.need) best = { middle: path.middle, need, curve };
      if (best.need <= EASY_RISE) break;
    }
    const { middle, need, curve } = best;
    let highest = Math.max(from.y, to.y);
    for (let step = 1; step < PATH_SAMPLES; step += 1) {
      const point = this.pathAt({ from, middle, to }, step / PATH_SAMPLES);
      const ground = this.groundAt(point.x, point.z);
      if (Number.isFinite(ground)) highest = Math.max(highest, ground + CRUISE_CLEARANCE);
    }
    const rise = Math.max(need, highest - Math.max(from.y, to.y) + (scared ? SCARED_RISE : 1));
    const seconds = Math.max(FLY_MIN_SECONDS, rise / (curve === WALL_CLIMB_CURVE ? WALL_RISE_SPEED : RISE_SPEED), (Math.hypot(dx, dz) * (1 + Math.abs(bow))) / (scared ? SCARED_SPEED : FLY_SPEED));
    return {
      from,
      middle,
      to,
      site,
      bow,
      seconds,
      scared,
      time: 0,
      rise,
      curve,
      cryAt: scared && this.random(bird) < CRY_AGAIN ? CRY_MIN + this.random(bird) * CRY_SPREAD : Infinity,
    };
  }

  riseOverRocks(path, curve) {
    const { from, to } = path;
    const steps = Math.max(PATH_SAMPLES, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) * 1.3 / ROCK_STEP));
    let need = 0;
    for (let step = 1; step < steps; step += 1) {
      const t = step / steps;
      const { x, z } = this.pathAt(path, t);
      const gap = Math.min(Math.hypot(x - from.x, z - from.z), Math.hypot(x - to.x, z - to.z));
      if (gap < PERCH_CLEAR) continue;
      const heights = [[0, 0], [ROCK_SIDE, 0], [-ROCK_SIDE, 0], [0, ROCK_SIDE], [0, -ROCK_SIDE]].map(([dx, dz]) => this.groundAt(x + dx, z + dz)).filter(Number.isFinite);
      const lowest = Math.max(...heights, -Infinity) + Math.min(ROCK_CLEARANCE, gap * 0.4);
      need = Math.max(need, (lowest - from.y - (to.y - from.y) * t) / this.archAt(t, curve));
    }
    return need;
  }

  archAt(t, curve) {
    return 1 - Math.abs(2 * t - 1) ** curve;
  }

  pathAt({ from, middle, to }, t) {
    const u = 1 - t;
    return {
      x: u * u * from.x + 2 * u * t * middle.x + t * t * to.x,
      z: u * u * from.z + 2 * u * t * middle.z + t * t * to.z,
    };
  }

  arrive(bird, spot, site) {
    this.sit(bird, site);
  }

  depart(bird) {
    const { from, to, site, bow, scared, wings } = bird.flight;
    if (Math.hypot(bird.x - from.x, bird.z - from.z) > 0.1) bird.flight = { ...this.planFlight(bird, to, site, bow, scared), wings };
    bird.state = 'flying';
    bird.walk = 1;
    bird.phase = 0;
    bird.gesture = 1;
  }

  mustLeave() {
    return false;
  }

  sit(bird, site) {
    bird.state = 'sitting';
    bird.flight = null;
    bird.low = site.kind !== 'tree';
    bird.walk = 0;
    bird.phase = 0;
    bird.gesture = 0;
    bird.pitch = 0;
    bird.bank = 0;
    bird.look = 0;
    bird.lean = 0;
    bird.lookTimer = this.random(bird) * 2;
  }

  think(bird, dt) {
    if (bird.state === 'leaving') {
      bird.delay -= dt;
      if (bird.delay > 0) {
        this.waitForTakeOff(bird, dt);
        return;
      }
      this.depart(bird);
      if (bird.flight.wings && this.onWings) this.onWings(bird.x, bird.z, bird.flight.wings);
      if (bird.flight.scared) {
        this.call(bird, true);
        if (this.onScatter) this.onScatter(bird);
      }
    }
    if (bird.state === 'flying') this.fly(bird, dt);
    else if (bird.state === 'sitting') this.lookAround(bird, dt);
  }

  waitForTakeOff() {}

  fly(bird, dt) {
    const { flight } = bird;
    flight.time += dt;
    const t = Math.min(1, flight.time / flight.seconds);
    if (flight.time >= flight.cryAt) {
      flight.cryAt = Infinity;
      this.call(bird, true);
    }
    const eased = flight.scared ? 1 - (1 - t) ** 1.25 : t + (smoothstep(0, 1, t) - t) * 0.6;
    const { x, z } = this.pathAt(flight, eased);
    const arch = this.archAt(eased, flight.curve);
    const y = flight.from.y + (flight.to.y - flight.from.y) * eased + flight.rise * arch;
    const forward = Math.hypot(x - bird.x, z - bird.z);
    const climb = y - bird.ground;
    if (forward > 1e-4) {
      const yaw = Math.atan2(x - bird.x, z - bird.z);
      const turn = wrapAngle(yaw - bird.yaw);
      const ease = Math.min(1, dt * (flight.scared ? 13 : 7));
      bird.yaw = wrapAngle(bird.yaw + turn * ease);
      const pitch = -Math.max(-MAX_PITCH, Math.min(MAX_PITCH, Math.atan2(climb, forward)));
      const braking = flight.site.kind === 'sky' ? 0 : smoothstep(0.88, 1, t) * MAX_PITCH;
      bird.pitch += (pitch * (1 - smoothstep(0.8, 0.95, t)) - braking - bird.pitch) * ease;
      bird.bank += (Math.max(-MAX_ROLL, Math.min(MAX_ROLL, -turn * 5)) - bird.bank) * ease;
    }
    this.moveTo(bird, { x, y, z });
    const gliding = t > (flight.scared ? 0.6 : 0.35) && t < 0.85 && Math.sin(this.time * 1.7 + bird.seed) > 0.1;
    bird.gesture += ((gliding ? GLIDE_FLAP : 1) - bird.gesture) * Math.min(1, dt * 6);
    bird.phase = (bird.phase + dt * this.def.flapSpeed * (climb > 0 ? 1.15 : 0.9) * (flight.scared ? 1.25 : 1)) % (Math.PI * 2);
    if (t >= 1) this.arrive(bird, flight.to, flight.site);
  }

  lookAround(bird, dt) {
    bird.lookTimer -= dt;
    if (bird.lookTimer <= 0) {
      const pick = this.random(bird);
      bird.lookTimer = 0.5 + this.random(bird) * 2.6;
      bird.look = this.quiet ? 0 : (this.random(bird) * 2 - 1) * LOOK_REACH;
      bird.lean = this.quiet ? SLEEP_LEAN : 0;
      if (!this.quiet && pick < 0.3) {
        bird.look *= 0.2;
        bird.lean = bird.low ? PECK_LEAN : NOD_LEAN;
        bird.lookTimer = 0.35 + this.random(bird) * 0.5;
      }
    }
    const ease = Math.min(1, dt * LOOK_SPEED);
    bird.phase += (bird.look - bird.phase) * ease;
    bird.gesture += (bird.lean - bird.gesture) * ease;
  }

  pitchOf(bird) {
    return bird.pitch;
  }

  rollOf(bird) {
    return bird.bank;
  }
}
