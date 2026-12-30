// Rackové na pobřeží — krouží nad mořem a mezitím posedávají hlavně na kamenech trčících z vody, méně na hranách útesů a na molech,
// na pláži jen výjimečně. Jsou jen pro ozdobu.
// V noci a v dešti sednou a nekrouží. Posedávání, let i vyplašení mají společné s ostatními ptáky (BirdFlocks).
import BirdFlocks from './birdFlocks.js';
import { GULL } from '../../data/catalogs/gulls.js';
import { getDecoration } from '../../data/catalogs/decorations.js';
import { cellToWorld, worldToCell } from '../../utils/gridMath.js';
import { levelOfEntry } from '../../data/maps/areaShape.js';

const SEA_REACH = 3;
const SITE_RANGE = 26;
const PIER_RANGE = 40;
const PIER_REACH = 14;
const PIER_TRIES = 60;
const PIER_RADIUS = 0.25;
const MAX_PERCHES = 5;
const MAX_PIERS = 3;
const BEACHES = 2;
const BEACH_FROM = 2;
const BEACH_SPREAD = 20;
const SKIES = 3;
const SKY_FROM = 9;
const SKY_SPREAD = 14;
const SITE_TRIES = 30;
const SKY_SHARE = 0.45;
const BEACH_SKY_SHARE = 0.8;
const BEACH_SPACING = 45;
const CLIFF_HEIGHT = 1.8;
const CLIFF_DROP = 1.5;
const CLIFF_SEA_REACH = 4;
const CLIFF_LEVEL = 0.4;
const CLIFF_SPREAD = 3;
const CLIFF_TRIES = 90;
const EDGE_REACH = 0.7;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const CLIFF_RADIUS = 0.2;
const MAX_CLIFFS = 6;
const MAX_ROCKS = 10;
const ROCK_GROUP = 6;
const ROCK_SEATS = 4;
const ROCK_COST = 0;
const ROCK_ELBOW_ROOM = 0.65;
const CLIFF_COST = 0.9;
const FLOCK_GAP = 9;
const PLANT_MIN_RADIUS = 0.45;
const PLANT_ROOM = 0.1;
const PERCH_COST = 0.8;
const BEACH_COST = 1.4;
const SEA_DEPTH = 0.3;
const ELBOW_ROOM = 0.8;
const SCARE_RANGE = 6;
const SCARE_FIGHT = 14;
const BRUSH_SPACING = 6;
const SOAR_SPEED = 4.2;
const SOAR_RADIUS = 6;
const SOAR_RADIUS_SPREAD = 4;
const SOAR_HEIGHT = 5.5;
const SOAR_HEIGHT_SPREAD = 2.5;
const SOAR_CLEARANCE = 3.5;
const SOAR_SAMPLES = 28;
const SOAR_TURN = 3;
const SOAR_BANK = 0.32;
const SOAR_FLAP = 0.6;
const SOAR_STILL = 0.05;

const KIND = { key: 'gulls', name: 'gull', pose: 'birdPose', height: 0.5, tiltReach: 0.2 };

export default class GullSystem extends BirdFlocks {

  constructor(scene) {
    super(scene, KIND, GULL);
    this.pierSpot = null;
    this.seaRocks = null;
    this.rockPerches = null;
    this.plants = new Map();
  }

  create(layout, tools) {
    if (!this.prepare(layout, tools) || !Number.isFinite(layout.waterLevel)) return;
    this.level = layout.waterLevel;
    this.pierSpot = tools.pierSpot;
    this.seaRocks = tools.seaRocks;
    this.rockPerches = tools.rockPerches;
    const rocks = this.seaRocks().map(({ x, z }) => ({ kind: 'rock', x, z, cx: worldToCell(x), cz: worldToCell(z) }))
      .filter((place) => this.roomySpots(this.rockSpots(place), ROCK_SEATS).length === ROCK_SEATS);
    this.plants = this.plantsOf(layout);
    const cells = (layout.floor || [])
      .filter((entry) => entry && levelOfEntry(entry) === 0)
      .map(({ key, cx, cz }) => ({ key, cx, cz, x: cellToWorld(cx), z: cellToWorld(cz) }));
    const beach = cells.filter(({ key }) => key === GULL.sandFloor);
    const cliffs = cells.filter((cell) => this.isSeaCliff(cell)).map((cell) => ({ ...cell, kind: 'cliff' }));
    const perches = this.placesOf(layout, GULL.perches, 'perch');
    const piers = (layout.buildings || [])
      .filter((entry) => entry && GULL.piers.includes(entry.key))
      .map(({ cx, cz }) => ({ kind: 'pier', x: cellToWorld(cx), z: cellToWorld(cz) }));
    const homes = [];
    for (const spot of this.brushSpots(layout.gulls, GULL.brushCount)) this.addHome(homes, spot, BRUSH_SPACING);
    this.spreadHomes(homes, rocks, GULL.flockSpacing, layout.seed);
    this.spreadHomes(homes, cliffs, GULL.flockSpacing, layout.seed);
    this.spreadHomes(homes, beach, BEACH_SPACING, layout.seed, (place) => this.onShore(place.x, place.z));
    this.settleHomes(homes, (home, flock) => [
      ...this.pickSome(rocks, home, flock, MAX_ROCKS),
      ...this.pickSome(cliffs, home, flock, MAX_CLIFFS),
      ...this.near(perches, home, SITE_RANGE, MAX_PERCHES).filter(({ x, z }) => this.nearSea(worldToCell(x), worldToCell(z), SEA_REACH)),
      ...this.near(piers, home, PIER_RANGE, MAX_PIERS),
      ...this.sitesAround(home, flock, 'ground', BEACHES, BEACH_FROM, BEACH_SPREAD, (x, z) => this.onShore(x, z)),
      ...this.sitesAround(home, flock, 'sky', SKIES, SKY_FROM, SKY_SPREAD, (x, z) => this.groundAt(x, z) < this.level - SEA_DEPTH),
    ]);
  }

  pickSome(places, home, flock, most) {
    return this.near(places, home, SITE_RANGE, Infinity)
      .map((site) => ({ site, order: this.random(flock) }))
      .sort((a, b) => a.order - b.order)
      .slice(0, most)
      .map(({ site }) => site);
  }

  plantsOf(layout) {
    const plants = new Map();
    for (const entry of layout.decorations || []) {
      if (!entry || levelOfEntry(entry) !== 0) continue;
      const def = getDecoration(entry.key);
      if (!def || !(def.kind === 'bush' || def.bush || def.plant)) continue;
      const radius = def.radius * (Number.isFinite(entry.scale) ? entry.scale : 1);
      if (!(radius >= PLANT_MIN_RADIUS)) continue;
      const cell = `${entry.cx}|${entry.cz}`;
      if (!plants.has(cell)) plants.set(cell, []);
      plants.get(cell).push({
        x: cellToWorld(entry.cx) + (entry.offsetX || 0),
        z: cellToWorld(entry.cz) + (entry.offsetZ || 0),
        radius: radius + PLANT_ROOM,
      });
    }
    return plants;
  }

  inPlants(x, z) {
    const cx = worldToCell(x);
    const cz = worldToCell(z);
    for (let dz = -1; dz <= 1; dz += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const plants = this.plants.get(`${cx + dx}|${cz + dz}`) || [];
        if (plants.some((plant) => Math.hypot(plant.x - x, plant.z - z) < plant.radius)) return true;
      }
    }
    return false;
  }

  isSeaCliff({ cx, cz, x, z }) {
    const ground = this.groundAt(x, z);
    if (!Number.isFinite(ground) || ground < this.level + CLIFF_HEIGHT) return false;
    const onEdge = SIDES.some(([dx, dz]) => this.groundAt(cellToWorld(cx + dx), cellToWorld(cz + dz)) < ground - CLIFF_DROP);
    return onEdge && this.nearSea(cx, cz, CLIFF_SEA_REACH);
  }

  onShore(x, z) {
    return this.isDry(this.groundAt(x, z)) && this.nearSea(worldToCell(x), worldToCell(z), SEA_REACH);
  }

  sitesAround(home, flock, kind, count, from, spread, fits) {
    const sites = [];
    for (let attempt = 0; attempt < SITE_TRIES && sites.length < count; attempt += 1) {
      const angle = this.random(flock) * Math.PI * 2;
      const reach = from + this.random(flock) * spread;
      const x = home.x + Math.cos(angle) * reach;
      const z = home.z + Math.sin(angle) * reach;
      if (fits(x, z)) sites.push({ kind, x, z });
    }
    return sites;
  }

  siteCost(flock, scared) {
    const share = flock.sites.some(({ kind }) => kind === 'cliff' || kind === 'rock') ? SKY_SHARE : BEACH_SKY_SHARE;
    const fly = !this.quiet && (scared || this.random(flock) < share);
    return ({ kind }) => {
      if (kind === 'sky') return fly ? 0 : BEACH_COST * 2;
      const seat = { rock: ROCK_COST, cliff: CLIFF_COST, ground: BEACH_COST }[kind] ?? PERCH_COST;
      return seat + (fly ? 1 : 0);
    };
  }

  scareRange(gull, fight) {
    if (gull.circle) return 0;
    return fight ? SCARE_FIGHT : SCARE_RANGE;
  }

  mustLeave(flock) {
    return this.quiet && flock.site.kind === 'sky';
  }

  spotsAt(site, flock) {
    if (site.kind === 'sky') return this.circlesAt(site, flock);
    if (this.flocks.some((other) => other !== flock && other.site && other.site.kind !== 'sky' && Math.hypot(other.site.x - site.x, other.site.z - site.z) < FLOCK_GAP)) return null;
    if (site.kind === 'rock') return this.rockSpotsAt(site, flock);
    if (site.kind === 'cliff') return this.cliffSpotsAt(site, flock);
    if (site.kind === 'pier') return this.pierSpotsAt(site, flock);
    return super.spotsAt(site, flock);
  }

  rockSpots({ x, z }) {
    return this.seaRocks()
      .filter((rock) => Math.hypot(rock.x - x, rock.z - z) < ROCK_GROUP)
      .flatMap((rock) => this.rockPerches(rock));
  }

  roomySpots(places, need) {
    const spots = [];
    for (const place of places) {
      if (spots.length < need && spots.every(({ x, z }) => Math.hypot(place.x - x, place.z - z) >= ROCK_ELBOW_ROOM)) spots.push(place);
    }
    return spots;
  }

  rockSpotsAt(site, flock) {
    const shuffled = this.rockSpots(site)
      .map((spot) => ({ spot, order: this.random(flock) }))
      .sort((a, b) => a.order - b.order)
      .map(({ spot }) => spot);
    const spots = this.roomySpots(shuffled, flock.members.length);
    return spots.length === flock.members.length ? spots : null;
  }

  cliffSpotsAt(site, flock) {
    const top = this.groundAt(site.x, site.z);
    const spots = [];
    for (let attempt = 0; attempt < CLIFF_TRIES && spots.length < flock.members.length; attempt += 1) {
      const angle = this.random(flock) * Math.PI * 2;
      const reach = Math.sqrt(this.random(flock)) * CLIFF_SPREAD;
      const x = site.x + Math.cos(angle) * reach;
      const z = site.z + Math.sin(angle) * reach;
      const y = this.groundAt(x, z);
      if (!SIDES.some(([dx, dz]) => this.groundAt(x + dx * EDGE_REACH, z + dz * EDGE_REACH) < y - CLIFF_DROP)) continue;
      if (Math.abs(y - top) > CLIFF_LEVEL || this.inPlants(x, z) || !this.isFree(x, z, CLIFF_RADIUS)) continue;
      if (spots.every((spot) => Math.hypot(spot.x - x, spot.z - z) >= ELBOW_ROOM)) spots.push({ x, y, z });
    }
    return spots.length === flock.members.length ? spots : null;
  }

  pierSpotsAt(site, flock) {
    const spots = [];
    for (let attempt = 0; attempt < PIER_TRIES && spots.length < flock.members.length; attempt += 1) {
      const angle = this.random(flock) * Math.PI * 2;
      const reach = this.random(flock) * PIER_REACH;
      const x = site.x + Math.cos(angle) * reach;
      const z = site.z + Math.sin(angle) * reach;
      if (!(this.groundAt(x, z) < this.level) || spots.some((spot) => Math.hypot(spot.x - x, spot.z - z) < ELBOW_ROOM)) continue;
      const spot = this.pierSpot(x, z, PIER_RADIUS);
      if (spot) spots.push(spot);
    }
    return spots.length === flock.members.length ? spots : null;
  }

  circlesAt(site, flock) {
    const direction = this.random(flock) < 0.5 ? -1 : 1;
    const start = this.random(flock) * Math.PI * 2;
    return flock.members.map((gull, index) => {
      const radius = SOAR_RADIUS + this.random(flock) * SOAR_RADIUS_SPREAD;
      const circle = {
        x: site.x + (this.random(flock) - 0.5) * 3,
        z: site.z + (this.random(flock) - 0.5) * 3,
        radius,
        direction,
        angle: start + index * (0.8 + this.random(flock) * 0.8),
      };
      let y = this.level + SOAR_HEIGHT + this.random(flock) * SOAR_HEIGHT_SPREAD;
      for (let sample = 0; sample < SOAR_SAMPLES; sample += 1) {
        const point = this.pointOn(circle, sample / SOAR_SAMPLES * Math.PI * 2);
        const ground = this.groundAt(point.x, point.z);
        if (Number.isFinite(ground)) y = Math.max(y, ground + SOAR_CLEARANCE);
      }
      circle.y = y;
      return { ...this.pointOn(circle, circle.angle), y, circle };
    });
  }

  pointOn({ x, z, radius }, angle) {
    return { x: x + Math.sin(angle) * radius, z: z + Math.cos(angle) * radius };
  }

  arrive(gull, spot, site) {
    if (!spot.circle) {
      super.arrive(gull, spot, site);
      return;
    }
    gull.state = 'soaring';
    gull.circle = spot.circle;
    gull.flight = null;
    gull.low = false;
    gull.walk = 1;
  }

  waitForTakeOff(gull, dt) {
    if (gull.circle) this.soar(gull, dt);
  }

  depart(gull) {
    super.depart(gull);
    gull.circle = null;
  }

  think(gull, dt) {
    if (gull.state === 'soaring') this.soar(gull, dt);
    else super.think(gull, dt);
  }

  soar(gull, dt) {
    const { circle } = gull;
    circle.angle = (circle.angle + circle.direction * dt * SOAR_SPEED / circle.radius) % (Math.PI * 2);
    const point = this.pointOn(circle, circle.angle);
    const sway = Math.sin(this.time * 0.5 + gull.seed) * 0.4;
    this.moveTo(gull, { x: point.x, y: gull.ground + (circle.y + sway - gull.ground) * Math.min(1, dt * 2), z: point.z });
    const yaw = Math.atan2(Math.cos(circle.angle) * circle.direction, -Math.sin(circle.angle) * circle.direction);
    this.turnBy(gull, yaw, SOAR_TURN * dt);
    const ease = Math.min(1, dt * 3);
    gull.bank += (-SOAR_BANK * circle.direction - gull.bank) * ease;
    gull.pitch += (0 - gull.pitch) * ease;
    const flapping = Math.sin(this.time * 0.9 + gull.seed) > 0.75;
    gull.gesture += ((flapping ? SOAR_FLAP : SOAR_STILL) - gull.gesture) * ease;
    gull.phase = (gull.phase + dt * GULL.flapSpeed * 0.8) % (Math.PI * 2);
  }
}
