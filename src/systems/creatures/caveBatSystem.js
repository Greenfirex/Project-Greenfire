// Netopýři v jeskyni — visí ve skupinkách na stěnách a občas se zavrtí.
// Když hráč projde těsně pod nimi, jeden nebo dva plynule přeletí na jiné místo a zase se zavěsí.
import BatSystem from './batSystem.js';
import { BAT } from '../../data/catalogs/bats.js';
import { CELL_SIZE, cellToWorld, worldToCellCoords } from '../../utils/gridMath.js';
import { hash01, smoothstep } from '../../utils/noise.js';

const MAX_STEP = 0.1;
const ACTIVE_RANGE = 45;
const WALLS_IN_VIEW = [[-1, 0], [0, 1]];
const WALL_SLACK = 0.05;
const BODY_LENGTH = 0.2;
const ROCK_TOUCH = 0.025;
const NEAREST_ROCK = 0.2;
const MOST_LEAN = 0.5;
const MOST_BUMP = 0.04;
const SPOT_APART = 0.35;
const SPOT_TRIES = 10;
const WALL_JITTER = 1.3;
const HANG_HEIGHT = 2.35;
const HANG_SPREAD = 0.45;
const CEILING_GAP = 0.22;
const GROUP_CELLS = 2.3;
const DOOR_CELLS = 2;
const SPARE_SPOTS = 6;
const SCARE_RANGE = 1.6;
const SECOND_SHARE = 0.4;
const SECOND_DELAY = 0.45;
const PEACE_MIN = 60;
const PEACE_SPREAD = 50;
const FLIGHT_MIN = 3;
const FLIGHT_MAX = 14;
const FLIGHT_SPEED = 3;
const BOWS = [0.12, -0.12, 0.25, -0.25, 0.4, -0.4, 0.6, -0.6];
const DIP = 0.4;
const HEAD_ROOM = 1.15;
const SIDE_ROOM = 0.35;
const PATH_STEP = 0.4;
const STIR_MIN = 6;
const STIR_SPREAD = 22;
const STIR_SECONDS = 1.3;
const STIR_SPEED = 10;
const STIR_REACH = 0.3;

export default class CaveBatSystem extends BatSystem {

  constructor(scene) {
    super(scene, 'caveBats', 'caveBat');
    this.cells = new Map();
    this.spots = [];
  }

  create(layout, { groundAt, playerAt, viewLevel, doors, rockGap }) {
    this.clear();
    this.cells = new Map();
    this.spots = [];
    if (!layout) return;
    this.groundAt = groundAt;
    this.playerAt = playerAt;
    this.viewLevel = viewLevel;
    this.rockGap = rockGap;
    this.time = 0;
    for (const entry of layout.floor || []) {
      if (entry && entry.level < 0 && Number.isFinite(entry.ceilY)) this.cells.set(`${entry.level}|${entry.cx},${entry.cz}`, entry);
    }
    this.populate(this.settleGroups(doors, Number.isFinite(layout.seed) ? layout.seed : 1));
  }

  settleGroups(doors, seed) {
    const walls = this.wallsInView(doors, seed);
    const centers = [];
    for (const wall of walls) {
      if (centers.length >= BAT.maxGroups) break;
      const { cell } = wall;
      if (centers.every((other) => other.level !== cell.level || Math.hypot(other.cx - cell.cx, other.cz - cell.cz) >= BAT.groupSpacing)) centers.push(cell);
    }
    const bats = [];
    for (const center of centers) {
      const near = walls.filter(({ cell }) => cell.level === center.level && Math.hypot(cell.cx - center.cx, cell.cz - center.cz) < GROUP_CELLS);
      const group = { peace: 0, members: [] };
      const size = this.groupSize(center, BAT.groupMin, BAT.groupMax, seed);
      for (let index = 0; index < size + SPARE_SPOTS; index += 1) {
        const spot = this.wallSpot(near[index % near.length], index);
        if (!spot) continue;
        this.spots.push(spot);
        if (group.members.length >= size) continue;
        const bat = {
          ...this.newBat(spot, bats.length), group, spot, pitch: spot.lean, state: 'hanging', delay: 0, flight: null, stir: 0,
        };
        bat.timer = this.random(bat) * STIR_SPREAD;
        spot.taken = true;
        group.members.push(bat);
        bats.push(bat);
      }
    }
    return bats;
  }

  wallsInView(doors, seed) {
    const nearDoor = ({ cx, cz }) => doors.some((door) => Math.hypot(door.cx - cx, door.cz - cz) < DOOR_CELLS);
    const walls = [];
    for (const cell of this.cells.values()) {
      if (cell.ceilY - (cell.liftY || 0) < BAT.leastCeiling || nearDoor(cell)) continue;
      const side = WALLS_IN_VIEW.find(([dx, dz]) => !this.cells.has(`${cell.level}|${cell.cx + dx},${cell.cz + dz}`));
      if (side) walls.push({ cell, side, order: hash01(cell.cx * 1.37 + seed, cell.cz * 0.83 - cell.level) });
    }
    return walls.sort((a, b) => a.order - b.order);
  }

  wallSpot({ cell, side: [dx, dz] }, index) {
    for (let attempt = 0; attempt < SPOT_TRIES; attempt += 1) {
      const salt = index * 3.7 + attempt * 11.3;
      const along = (hash01(cell.cx + salt, cell.cz - salt) - 0.5) * WALL_JITTER;
      const x = cellToWorld(cell.cx) + dz * along;
      const z = cellToWorld(cell.cz) + dx * along;
      const low = hash01(salt * 1.4, cell.cx + cell.cz) * HANG_SPREAD;
      const y = Math.min(cell.ceilY - CEILING_GAP, this.groundAt(x, z, cell.level) + HANG_HEIGHT - low);
      const gapAt = (part) => this.rockGap(x, y - BODY_LENGTH * part, z, dx, dz, CELL_SIZE / 2 + WALL_SLACK);
      const feet = gapAt(0);
      if (!Number.isFinite(feet) || feet < NEAREST_ROCK) continue;
      const head = gapAt(1);
      const lean = Math.atan2(head - feet, BODY_LENGTH);
      if (!Number.isFinite(head) || Math.abs(lean) > MOST_LEAN) continue;
      if (!(Math.abs(gapAt(0.5) - (feet + head) / 2) < MOST_BUMP)) continue;
      const reach = Math.min(feet, CELL_SIZE / 2) - ROCK_TOUCH;
      const spot = {
        x: x + dx * reach, y, z: z + dz * reach, yaw: Math.atan2(-dx, -dz), lean, level: cell.level, taken: false,
      };
      if (this.spots.every((other) => other.level !== spot.level || Math.hypot(other.x - spot.x, other.y - y, other.z - spot.z) > SPOT_APART)) return spot;
    }
    return null;
  }

  update(dt, focus) {
    if (!this.mesh || !this.animals.length || !focus) return;
    const step = Math.min(dt, MAX_STEP);
    if (step <= 0) return;
    this.time += step;
    const player = this.playerAt();
    for (const bat of this.animals) {
      if (bat.state !== 'flying' && Math.hypot(focus.x - bat.x, focus.z - bat.z) > ACTIVE_RANGE) continue;
      this.think(bat, step, player);
    }
  }

  think(bat, dt, player) {
    if (bat.state === 'flying') {
      this.fly(bat, dt);
      return;
    }
    if (bat.state === 'leaving') {
      bat.delay -= dt;
      if (bat.delay <= 0) this.depart(bat, player);
      return;
    }
    if (player && player.level === bat.level && this.time > bat.group.peace
      && Math.hypot(player.x - bat.x, player.z - bat.z) < SCARE_RANGE) {
      this.startle(bat);
      return;
    }
    this.stir(bat, dt);
  }

  stir(bat, dt) {
    bat.timer -= dt;
    bat.stir = Math.max(0, bat.stir - dt);
    if (bat.timer > 0) return;
    bat.stir = STIR_SECONDS;
    bat.timer = STIR_MIN + this.random(bat) * STIR_SPREAD;
  }

  startle(bat) {
    const { group } = bat;
    group.peace = this.time + PEACE_MIN + this.random(bat) * PEACE_SPREAD;
    bat.state = 'leaving';
    bat.delay = 0;
    if (this.random(bat) >= SECOND_SHARE) return;
    const second = group.members.find((other) => other.state === 'hanging');
    if (!second) return;
    second.state = 'leaving';
    second.delay = SECOND_DELAY;
  }

  depart(bat, player) {
    const flight = this.planFlight(bat, player);
    if (!flight) {
      bat.state = 'hanging';
      bat.timer = 0;
      return;
    }
    bat.spot.taken = false;
    bat.spot = flight.to;
    bat.spot.taken = true;
    bat.flight = flight;
    bat.state = 'flying';
    bat.stir = 0;
    bat.walk = 1;
    bat.phase = 0;
    const ahead = this.pointOf(flight, 0.05);
    bat.yaw = Math.atan2(ahead.x - bat.x, ahead.z - bat.z);
    if (this.onWings) this.onWings(bat.x, bat.z, bat.level);
  }

  planFlight(bat, player) {
    const from = { x: bat.x, y: bat.ground, z: bat.z };
    const reachable = this.spots
      .map((spot) => ({ spot, gap: Math.hypot(spot.x - bat.x, spot.z - bat.z) }))
      .filter(({ spot, gap }) => !spot.taken && spot.level === bat.level && gap > FLIGHT_MIN && gap < FLIGHT_MAX
        && (!player || Math.hypot(player.x - spot.x, player.z - spot.z) > SCARE_RANGE * 1.5))
      .sort((a, b) => a.gap - b.gap);
    for (const { spot, gap } of reachable) {
      for (const bow of BOWS) {
        const middle = {
          x: (from.x + spot.x) / 2 - (spot.z - from.z) * bow,
          z: (from.z + spot.z) / 2 + (spot.x - from.x) * bow,
        };
        const flight = { from, middle, to: spot, time: 0, seconds: gap * (1 + bow * bow * 1.5) / FLIGHT_SPEED + 0.4 };
        if (this.flightFits(flight, bat.level, gap)) return flight;
      }
    }
    return null;
  }

  flightFits(flight, level, gap) {
    const steps = Math.ceil(gap * 1.3 / PATH_STEP);
    for (let step = 1; step < steps; step += 1) {
      const { x, y, z } = this.pointOf(flight, step / steps);
      const { cx, cz } = worldToCellCoords(x, z);
      const cell = this.cells.get(`${level}|${cx},${cz}`);
      if (!cell || y > cell.ceilY - CEILING_GAP || y < this.groundAt(x, z, level) + HEAD_ROOM) return false;
      const nearEnd = Math.min(Math.hypot(x - flight.from.x, z - flight.from.z), Math.hypot(x - flight.to.x, z - flight.to.z)) < CELL_SIZE / 2;
      if (!nearEnd && !this.hasSideRoom(x, z, level)) return false;
    }
    return true;
  }

  hasSideRoom(x, z, level) {
    return [[SIDE_ROOM, 0], [-SIDE_ROOM, 0], [0, SIDE_ROOM], [0, -SIDE_ROOM]].every(([dx, dz]) => {
      const { cx, cz } = worldToCellCoords(x + dx, z + dz);
      return this.cells.has(`${level}|${cx},${cz}`);
    });
  }

  pointOf({ from, middle, to }, t) {
    const u = 1 - t;
    return {
      x: u * u * from.x + 2 * u * t * middle.x + t * t * to.x,
      y: from.y + (to.y - from.y) * t - DIP * 4 * t * u,
      z: u * u * from.z + 2 * u * t * middle.z + t * t * to.z,
    };
  }

  fly(bat, dt) {
    const { flight } = bat;
    flight.time += dt;
    const t = Math.min(1, flight.time / flight.seconds);
    this.glideTo(bat, this.pointOf(flight, t + (smoothstep(0, 1, t) - t) * 0.6), dt);
    if (t < 1) return;
    Object.assign(bat, { state: 'hanging', flight: null, yaw: flight.to.yaw, walk: 0, phase: 0, gesture: 0, pitch: flight.to.lean, bank: 0 });
    bat.stir = STIR_SECONDS;
    bat.timer = STIR_MIN + this.random(bat) * STIR_SPREAD;
  }

  shakeOf(bat) {
    return bat.stir ? Math.sin(bat.stir * STIR_SPEED) * STIR_REACH * (bat.stir / STIR_SECONDS) : 0;
  }
}
