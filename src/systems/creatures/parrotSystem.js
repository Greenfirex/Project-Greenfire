// Papoušci v hejnech — posedávají na zemi, na kamenech a v korunách, rozhlížejí se a zobou.
// Když se hráč přiblíží nebo se poblízku bojuje, celé hejno s křikem vzlétne a usadí se jinde. Jsou jen pro ozdobu.
// Kreslení a obrys pod myší má společné s ostatními drobnými zvířaty (SmallAnimals).
import SmallAnimals, { wrapAngle } from './smallAnimals.js';
import { PARROT } from '../../data/catalogs/parrots.js';
import { cellToWorld } from '../../utils/gridMath.js';
import { hash01, smoothstep } from '../../utils/noise.js';
import { levelOfEntry } from '../../data/maps/areaShape.js';

const MAX_STEP = 0.1;
const ACTIVE_RANGE = 55;
const SITE_RANGE = 34;
const MAX_TREES = 7;
const MAX_PERCHES = 5;
const MEADOWS = 5;
const MEADOW_FROM = 4;
const MEADOW_SPREAD = 20;
const LOW_SHARE = 0.65;
const SCARE_LOW = 6.5;
const SCARE_TREE = 12.5;
const SCARE_FIGHT = 15;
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
const FLAP_SPEED = 21;
const GLIDE_FLAP = 0.12;
const MAX_PITCH = 0.7;
const MAX_ROLL = 0.6;
const LOOK_SPEED = 9;
const LOOK_REACH = 1.1;
const PECK_LEAN = 1.08;
const NOD_LEAN = 0.35;
const SLEEP_LEAN = 0.25;
const BRUSH_SPACING = 6;

const KIND = { key: 'parrots', name: 'parrot', pose: 'parrotPose', height: 0.55, tiltReach: 0.2 };

export default class ParrotSystem extends SmallAnimals {

  constructor(scene) {
    super(scene, KIND);
    this.flocks = [];
    this.isFree = null;
    this.perchPoints = null;
    this.onCall = null;
    this.onScatter = null;
    this.onWings = null;
    this.quiet = false;
    this.nearby = false;
  }

  create(layout, { groundAt, playerAt, isFree, perchPoints }) {
    this.clear();
    this.flocks = [];
    this.nearby = false;
    if (!layout) return;
    this.groundAt = groundAt;
    this.playerAt = playerAt;
    this.isFree = isFree;
    this.perchPoints = perchPoints;
    this.time = 0;
    const trees = this.placesOf(layout, PARROT.trees, 'tree');
    const perches = this.placesOf(layout, PARROT.perches, 'perch');
    const seed = Number.isFinite(layout.seed) ? layout.seed : 1;
    this.flocks = this.homes(layout, trees, seed).map((home, index) => this.makeFlock(home, index, trees, perches));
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

  homes(layout, trees, seed) {
    const homes = [];
    const add = (place, spacing) => {
      if (homes.length >= PARROT.maxFlocks) return;
      if (homes.every((home) => Math.hypot(home.x - place.x, home.z - place.z) >= spacing)) homes.push(place);
    };
    for (const spot of this.brushSpots(layout.parrots, PARROT.brushCount)) add(spot, BRUSH_SPACING);
    trees
      .map((tree) => ({ tree, order: hash01(tree.cx * 1.37 + seed, tree.cz * 0.83 - seed) }))
      .sort((a, b) => a.order - b.order)
      .forEach(({ tree }) => add(tree, PARROT.flockSpacing));
    return homes;
  }

  makeFlock(home, index, trees, perches) {
    const near = (places, most) => places
      .map((place) => ({ place, gap: Math.hypot(place.x - home.x, place.z - home.z) }))
      .filter(({ gap }) => gap < SITE_RANGE)
      .sort((a, b) => a.gap - b.gap)
      .slice(0, most)
      .map(({ place }) => place);
    const flock = {
      seed: hash01(home.x * 0.61 + index, home.z * 0.37 - index) * 100,
      roll: 0,
      x: home.x,
      z: home.z,
      site: null,
      timer: 0,
      callTimer: 0,
      members: [],
      sites: [...near(trees, MAX_TREES), ...near(perches, MAX_PERCHES)],
    };
    for (let count = 0; count < MEADOWS; count += 1) {
      const angle = this.random(flock) * Math.PI * 2;
      const reach = MEADOW_FROM + this.random(flock) * MEADOW_SPREAD;
      flock.sites.push({ kind: 'meadow', x: home.x + Math.cos(angle) * reach, z: home.z + Math.sin(angle) * reach });
    }
    const size = PARROT.flockMin + Math.floor(this.random(flock) * (PARROT.flockMax - PARROT.flockMin + 1));
    for (let member = 0; member < size; member += 1) {
      flock.members.push({
        ...this.newAnimal(home.x, home.z, index * 10 + member, PARROT),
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
      if (!awake && !flock.members.some((parrot) => parrot.state === 'flying')) continue;
      if (!flock.site) this.settle(flock);
      if (!flock.site) continue;
      this.thinkFlock(flock, step, player, fight);
      for (const parrot of flock.members) this.think(parrot, step);
    }
  }

  settle(flock) {
    const player = this.playerAt();
    const found = this.findSite(flock, player);
    if (!found) return;
    flock.members.forEach((parrot, index) => {
      this.moveTo(parrot, found.spots[index]);
      parrot.sink = 0;
      this.sit(parrot, found.site);
    });
    this.arriveAt(flock, found.site);
  }

  moveTo(parrot, { x, y, z }) {
    parrot.x = x;
    parrot.z = z;
    parrot.ground = y;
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
    if (flock.members.some((parrot) => parrot.state !== 'sitting')) return;
    flock.timer -= dt;
    flock.callTimer -= dt;
    if (player && flock.members.some((parrot) => this.scares(parrot, player, fight))) {
      this.takeOff(flock, player, true);
      return;
    }
    if (this.quiet) return;
    if (flock.timer <= 0) {
      this.takeOff(flock, player, false);
      return;
    }
    if (flock.callTimer > 0) return;
    flock.callTimer = CALL_MIN + this.random(flock) * CALL_SPREAD;
    this.call(flock.members[Math.floor(this.random(flock) * flock.members.length)]);
  }

  scares(parrot, player, fight) {
    const range = fight ? SCARE_FIGHT : parrot.low ? SCARE_LOW : SCARE_TREE;
    return Math.hypot(player.x - parrot.x, player.z - parrot.z) < range;
  }

  call({ x, z }, alarm = false) {
    if (this.onCall) this.onCall(x, z, alarm);
  }

  takeOff(flock, player, scared) {
    const found = this.findSite(flock, player);
    if (!found) {
      flock.timer = REST_MIN;
      return;
    }
    if (!scared) this.call(flock.members[0]);
    const delay = scared ? SCARED_DELAY : LAZY_DELAY;
    const bow = (this.random(flock) < 0.5 ? -1 : 1) * FLY_BOW * (0.4 + 0.6 * this.random(flock));
    flock.members.forEach((parrot, index) => {
      parrot.state = 'leaving';
      parrot.delay = index ? this.random(flock) * delay : 0;
      const ownBow = scared ? (this.random(flock) * 2 - 1) * SCARED_BOW : bow * (0.8 + 0.4 * this.random(flock));
      parrot.flight = this.planFlight(parrot, found.spots[index], found.site, ownBow, scared);
      parrot.flight.wings = (scared ? SCARED_WINGS : LAZY_WINGS)[index] || 0;
    });
    this.arriveAt(flock, found.site);
  }

  findSite(flock, player) {
    const low = this.random(flock) < LOW_SHARE && !this.quiet;
    const order = flock.sites
      .filter((site) => site !== flock.site && (!player || Math.hypot(site.x - player.x, site.z - player.z) > SAFE_FROM_PLAYER))
      .map((site) => ({ site, order: this.random(flock) + ((site.kind !== 'tree') === low ? 0 : 1) }))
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
    if (site.kind !== 'meadow') {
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

  planFlight(parrot, to, site, bow, scared) {
    const from = { x: parrot.x, y: parrot.ground, z: parrot.z };
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const middle = { x: from.x + dx / 2 - dz * bow, z: from.z + dz / 2 + dx * bow };
    let highest = Math.max(from.y, to.y);
    for (let step = 1; step < PATH_SAMPLES; step += 1) {
      const point = this.pathAt({ from, middle, to }, step / PATH_SAMPLES);
      const ground = this.groundAt(point.x, point.z);
      if (Number.isFinite(ground)) highest = Math.max(highest, ground + CRUISE_CLEARANCE);
    }
    const seconds = Math.max(FLY_MIN_SECONDS, (Math.hypot(dx, dz) * (1 + Math.abs(bow))) / (scared ? SCARED_SPEED : FLY_SPEED));
    return {
      from,
      middle,
      to,
      site,
      seconds,
      scared,
      time: 0,
      rise: highest - Math.max(from.y, to.y) + (scared ? SCARED_RISE : 1),
      cryAt: scared && this.random(parrot) < CRY_AGAIN ? CRY_MIN + this.random(parrot) * CRY_SPREAD : Infinity,
    };
  }

  pathAt({ from, middle, to }, t) {
    const u = 1 - t;
    return {
      x: u * u * from.x + 2 * u * t * middle.x + t * t * to.x,
      z: u * u * from.z + 2 * u * t * middle.z + t * t * to.z,
    };
  }

  sit(parrot, site) {
    parrot.state = 'sitting';
    parrot.flight = null;
    parrot.low = site.kind !== 'tree';
    parrot.walk = 0;
    parrot.phase = 0;
    parrot.gesture = 0;
    parrot.pitch = 0;
    parrot.bank = 0;
    parrot.look = 0;
    parrot.lean = 0;
    parrot.lookTimer = this.random(parrot) * 2;
  }

  think(parrot, dt) {
    if (parrot.state === 'leaving') {
      parrot.delay -= dt;
      if (parrot.delay > 0) return;
      parrot.state = 'flying';
      parrot.walk = 1;
      parrot.phase = 0;
      parrot.gesture = 1;
      if (parrot.flight.wings && this.onWings) this.onWings(parrot.x, parrot.z, parrot.flight.wings);
      if (parrot.flight.scared) {
        this.call(parrot, true);
        if (this.onScatter) this.onScatter(parrot.x, parrot.ground, parrot.z);
      }
    }
    if (parrot.state === 'flying') this.fly(parrot, dt);
    else if (parrot.state === 'sitting') this.lookAround(parrot, dt);
  }

  fly(parrot, dt) {
    const { flight } = parrot;
    flight.time += dt;
    const t = Math.min(1, flight.time / flight.seconds);
    if (flight.time >= flight.cryAt) {
      flight.cryAt = Infinity;
      this.call(parrot, true);
    }
    const eased = flight.scared ? 1 - (1 - t) ** 1.25 : t + (smoothstep(0, 1, t) - t) * 0.6;
    const { x, z } = this.pathAt(flight, eased);
    const arch = 1 - Math.abs(2 * eased - 1) ** (flight.scared ? SCARED_CLIMB_CURVE : CLIMB_CURVE);
    const y = flight.from.y + (flight.to.y - flight.from.y) * eased + flight.rise * arch;
    const forward = Math.hypot(x - parrot.x, z - parrot.z);
    const climb = y - parrot.ground;
    if (forward > 1e-4) {
      const yaw = Math.atan2(x - parrot.x, z - parrot.z);
      const turn = wrapAngle(yaw - parrot.yaw);
      const ease = Math.min(1, dt * (flight.scared ? 13 : 7));
      parrot.yaw = wrapAngle(parrot.yaw + turn * ease);
      const pitch = -Math.max(-MAX_PITCH, Math.min(MAX_PITCH, Math.atan2(climb, forward)));
      const braking = smoothstep(0.88, 1, t) * MAX_PITCH;
      parrot.pitch += (pitch * (1 - smoothstep(0.8, 0.95, t)) - braking - parrot.pitch) * ease;
      parrot.bank += (Math.max(-MAX_ROLL, Math.min(MAX_ROLL, -turn * 5)) - parrot.bank) * ease;
    }
    this.moveTo(parrot, { x, y, z });
    const gliding = t > (flight.scared ? 0.6 : 0.35) && t < 0.85 && Math.sin(this.time * 1.7 + parrot.seed) > 0.1;
    parrot.gesture += ((gliding ? GLIDE_FLAP : 1) - parrot.gesture) * Math.min(1, dt * 6);
    parrot.phase = (parrot.phase + dt * FLAP_SPEED * (climb > 0 ? 1.15 : 0.9) * (flight.scared ? 1.25 : 1)) % (Math.PI * 2);
    if (t >= 1) this.sit(parrot, flight.site);
  }

  lookAround(parrot, dt) {
    parrot.lookTimer -= dt;
    if (parrot.lookTimer <= 0) {
      const pick = this.random(parrot);
      parrot.lookTimer = 0.5 + this.random(parrot) * 2.6;
      parrot.look = this.quiet ? 0 : (this.random(parrot) * 2 - 1) * LOOK_REACH;
      parrot.lean = this.quiet ? SLEEP_LEAN : 0;
      if (!this.quiet && pick < 0.3) {
        parrot.look *= 0.2;
        parrot.lean = parrot.low ? PECK_LEAN : NOD_LEAN;
        parrot.lookTimer = 0.35 + this.random(parrot) * 0.5;
      }
    }
    const ease = Math.min(1, dt * LOOK_SPEED);
    parrot.phase += (parrot.look - parrot.phase) * ease;
    parrot.gesture += (parrot.lean - parrot.gesture) * ease;
  }

  pitchOf(parrot) {
    return parrot.pitch;
  }

  rollOf(parrot) {
    return parrot.bank;
  }
}
