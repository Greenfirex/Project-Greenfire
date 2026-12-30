// Netopýři — v jeskyni visí ve skupinkách na stěnách a vyplašení chvíli poletují hráči nad hlavou.
// Druhá část žije u vchodů: v noci loví venku, ve dne vyletí, jen když ke vchodu někdo přijde. Jsou jen pro ozdobu.
// Kreslení mají společné s ostatními drobnými zvířaty (SmallAnimals).
import SmallAnimals from './smallAnimals.js';
import { BAT } from '../../data/catalogs/bats.js';
import { CELL_SIZE, cellToWorld, worldToCellCoords } from '../../utils/gridMath.js';
import { hash01 } from '../../utils/noise.js';

const MAX_STEP = 0.1;
const ACTIVE_RANGE = 45;
const WALLS_IN_VIEW = [[-1, 0], [0, 1]];
const WALL_GAP = 0.42;
const WALL_JITTER = 1.3;
const HANG_HEIGHT = 2.35;
const CEILING_GAP = 0.45;
const GROUP_CELLS = 2.3;
const DOOR_CELLS = 2;
const DOOR_STEP = 0.65;
const TURN_RATE = 7;
const WEAVE = 0.9;
const WEAVE_SPEED = 5.3;
const ARRIVE_RANGE = 0.7;
const LEG_SECONDS = 2.2;
const LEG_TRIES = 8;
const PATH_STEP = 0.5;
const ROCK_GAP = 0.7;
const LAND_SECONDS = 0.35;
const RETURN_TRIES = 12;
const RETURN_AGAIN = 1.2;
const HOLD_BACK = 0.5;
const WING_REST = 0.35;
const INSIDE = { scare: 3.8, calm: 4.6, reach: 4.5, low: 1.5, spread: 0.9, speed: 3.1, airMin: 4, airSpread: 5, cooldown: 3 };
const OUTSIDE = { scare: 6.5, calm: 0, reach: 9, low: 2.2, spread: 3, speed: 4.4, airMin: 7, airSpread: 5, cooldown: 45 };

export default class BatSystem extends SmallAnimals {

  constructor(scene, underground) {
    super(scene, {
      key: underground ? 'caveBats' : 'bats', name: underground ? 'caveBat' : 'bat', pose: 'birdPose', height: 0.5, tiltReach: 0.2,
    });
    this.underground = underground;
    this.ways = underground ? INSIDE : OUTSIDE;
    this.cells = new Map();
    this.viewLevel = null;
    this.onWings = null;
    this.night = false;
  }

  create(layout, { groundAt, playerAt, viewLevel, doors }) {
    this.clear();
    this.cells = new Map();
    if (!layout) return;
    this.groundAt = groundAt;
    this.playerAt = playerAt;
    this.viewLevel = viewLevel;
    this.time = 0;
    const seed = Number.isFinite(layout.seed) ? layout.seed : 1;
    const groups = this.underground ? this.wallGroups(layout, doors, seed) : this.doorGroups(doors, seed);
    this.populate(groups.flat().map((roost, index) => this.makeBat(roost, index)));
  }

  cellAt(x, z, level) {
    const { cx, cz } = worldToCellCoords(x, z);
    return this.cells.get(`${level}|${cx},${cz}`);
  }

  sizeOf(cx, cz, seed) {
    return BAT.groupMin + Math.floor(hash01(cx * 1.7 + seed, cz * 2.9 - seed) * (BAT.groupMax - BAT.groupMin + 1));
  }

  wallGroups(layout, doors, seed) {
    for (const entry of layout.floor || []) {
      if (entry && entry.level < 0 && Number.isFinite(entry.ceilY)) this.cells.set(`${entry.level}|${entry.cx},${entry.cz}`, entry);
    }
    const nearDoor = ({ cx, cz }) => doors.some((door) => Math.hypot(door.cx - cx, door.cz - cz) < DOOR_CELLS);
    const walls = [];
    for (const cell of this.cells.values()) {
      if (cell.ceilY - (cell.liftY || 0) < BAT.leastCeiling || nearDoor(cell)) continue;
      const side = WALLS_IN_VIEW.find(([dx, dz]) => !this.cells.has(`${cell.level}|${cell.cx + dx},${cell.cz + dz}`));
      if (side) walls.push({ cell, side, order: hash01(cell.cx * 1.37 + seed, cell.cz * 0.83 - cell.level) });
    }
    const centers = [];
    for (const wall of walls.sort((a, b) => a.order - b.order)) {
      if (centers.length >= BAT.maxGroups) break;
      const { cell } = wall;
      if (centers.every((other) => other.cell.level !== cell.level || Math.hypot(other.cell.cx - cell.cx, other.cell.cz - cell.cz) >= BAT.groupSpacing)) centers.push(wall);
    }
    return centers.map(({ cell }) => {
      const near = walls.filter((wall) => wall.cell.level === cell.level && Math.hypot(wall.cell.cx - cell.cx, wall.cell.cz - cell.cz) < GROUP_CELLS);
      return Array.from({ length: this.sizeOf(cell.cx, cell.cz, seed) }, (_, index) => this.wallRoost(near[index % near.length], index));
    });
  }

  wallRoost({ cell, side: [dx, dz] }, index) {
    const reach = CELL_SIZE / 2 - WALL_GAP;
    const along = (hash01(cell.cx + index * 3.7, cell.cz - index * 1.9) - 0.5) * WALL_JITTER;
    const x = cellToWorld(cell.cx) + dx * reach + dz * along;
    const z = cellToWorld(cell.cz) + dz * reach + dx * along;
    const floor = this.groundAt(x, z, cell.level);
    const low = hash01(index * 5.1, cell.cx + cell.cz) * 0.35;
    return { x, y: Math.min(cell.ceilY - CEILING_GAP * 0.5, floor + HANG_HEIGHT - low), z, yaw: Math.atan2(-dx, -dz), level: cell.level };
  }

  doorGroups(doors, seed) {
    return doors.map((door) => {
      const x = cellToWorld(door.cx + door.dx * DOOR_STEP);
      const z = cellToWorld(door.cz + door.dz * DOOR_STEP);
      const y = door.floor + (door.top - door.floor) * 0.7;
      return Array.from({ length: this.sizeOf(door.cx, door.cz, seed) }, () => ({ x, y, z, yaw: Math.atan2(door.dx, door.dz), level: 0 }));
    });
  }

  makeBat(roost, index) {
    return {
      ...this.newAnimal(roost.x, roost.z, index, BAT),
      ground: roost.y,
      yaw: roost.yaw,
      level: roost.level,
      roost,
      state: 'roosting',
      sink: this.underground ? 0 : 1,
      targetY: roost.y,
      air: 0,
      tries: 0,
      delay: 0,
      hushed: 0,
      landing: null,
      pitch: 0,
      bank: 0,
    };
  }

  update(dt, focus, night) {
    this.night = night;
    if (!this.mesh || !this.animals.length || !focus) return;
    const step = Math.min(dt, MAX_STEP);
    this.time += step;
    const player = this.playerAt();
    for (const bat of this.animals) {
      if (Math.hypot(focus.x - bat.roost.x, focus.z - bat.roost.z) > ACTIVE_RANGE) continue;
      const sameFloor = player && (player.level || 0) === bat.level;
      const gap = sameFloor ? Math.hypot(player.x - bat.roost.x, player.z - bat.roost.z) : Infinity;
      this.think(bat, step, gap);
    }
  }

  think(bat, dt, gap) {
    bat.hushed = Math.max(0, bat.hushed - dt);
    const hunting = this.night && !this.underground;
    if (bat.state === 'roosting') {
      if (!hunting && (gap > this.ways.scare || bat.hushed)) return;
      bat.state = 'leaving';
      bat.delay = this.random(bat) * (hunting ? 6 : HOLD_BACK);
      return;
    }
    if (bat.state === 'leaving') {
      bat.delay -= dt;
      if (bat.delay <= 0) this.takeOff(bat);
      return;
    }
    if (bat.state === 'landing') {
      this.land(bat, dt);
      return;
    }
    bat.air -= dt;
    bat.timer -= dt;
    if (bat.state === 'flying' && bat.air <= 0 && !hunting) this.tryReturn(bat, gap);
    this.fly(bat, dt);
  }

  takeOff(bat) {
    const { roost } = bat;
    bat.state = 'flying';
    bat.sink = 0;
    bat.walk = 1;
    bat.gesture = 1;
    bat.phase = this.random(bat) * Math.PI * 2;
    bat.yaw = roost.yaw + (this.random(bat) - 0.5) * 0.8;
    bat.air = this.ways.airMin + this.random(bat) * this.ways.airSpread;
    bat.tries = 0;
    this.chooseLeg(bat);
    if (this.onWings) this.onWings(bat.x, bat.z, bat.level);
  }

  tryReturn(bat, gap) {
    bat.tries += 1;
    if (gap < this.ways.calm || (bat.tries < RETURN_TRIES && !this.pathOk(bat, bat.roost.x, bat.roost.z))) {
      bat.air = RETURN_AGAIN;
      return;
    }
    bat.state = 'returning';
    bat.targetX = bat.roost.x;
    bat.targetY = bat.roost.y;
    bat.targetZ = bat.roost.z;
    bat.timer = LEG_SECONDS * 2;
  }

  chooseLeg(bat) {
    bat.timer = LEG_SECONDS;
    for (let attempt = 0; attempt < LEG_TRIES; attempt += 1) {
      const angle = this.random(bat) * Math.PI * 2;
      const reach = Math.sqrt(this.random(bat)) * this.ways.reach;
      const x = bat.roost.x + Math.cos(angle) * reach;
      const z = bat.roost.z + Math.sin(angle) * reach;
      if (!this.pathOk(bat, x, z)) continue;
      bat.targetX = x;
      bat.targetY = this.heightOver(bat, x, z);
      bat.targetZ = z;
      return;
    }
    const cell = this.underground ? worldToCellCoords(bat.x, bat.z) : null;
    bat.targetX = cell ? cellToWorld(cell.cx) : bat.roost.x + Math.sin(bat.roost.yaw) * CELL_SIZE * 1.5;
    bat.targetZ = cell ? cellToWorld(cell.cz) : bat.roost.z + Math.cos(bat.roost.yaw) * CELL_SIZE * 1.5;
    bat.targetY = this.heightOver(bat, bat.targetX, bat.targetZ);
  }

  heightOver(bat, x, z) {
    const height = this.groundAt(x, z, bat.level) + this.ways.low + this.random(bat) * this.ways.spread;
    const cell = this.cellAt(x, z, bat.level);
    return cell ? Math.min(height, cell.ceilY - CEILING_GAP) : height;
  }

  isOpen(bat, x, z, y) {
    if (this.underground) return Boolean(this.cellAt(x, z, bat.level));
    const ground = this.groundAt(x, z, 0);
    return Number.isFinite(ground) && ground + ROCK_GAP < y;
  }

  pathOk(bat, x, z) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x - bat.x, z - bat.z) / PATH_STEP));
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps;
      const height = this.underground ? 0 : Math.max(bat.ground, bat.roost.y);
      if (!this.isOpen(bat, bat.x + (x - bat.x) * t, bat.z + (z - bat.z) * t, height)) return false;
    }
    return true;
  }

  fly(bat, dt) {
    const dx = bat.targetX - bat.x;
    const dz = bat.targetZ - bat.z;
    const distance = Math.hypot(dx, dz);
    const returning = bat.state === 'returning';
    if (distance < ARRIVE_RANGE || bat.timer <= 0) {
      if (returning) {
        bat.state = 'landing';
        bat.landing = { x: bat.x, y: bat.ground, z: bat.z, t: 0 };
        return;
      }
      this.chooseLeg(bat);
      return;
    }
    const weave = Math.sin(this.time * WEAVE_SPEED + bat.seed) * WEAVE * Math.min(1, distance / 2.5) * (returning ? 0.3 : 1);
    const { applied } = this.turnBy(bat, Math.atan2(dx, dz) + weave, TURN_RATE * dt);
    const x = bat.x + Math.sin(bat.yaw) * this.ways.speed * dt;
    const z = bat.z + Math.cos(bat.yaw) * this.ways.speed * dt;
    if (this.isOpen(bat, x, z, bat.ground + ROCK_GAP / 2)) {
      bat.x = x;
      bat.z = z;
    } else if (!returning) this.chooseLeg(bat);
    const bob = Math.sin(this.time * 6.1 + bat.seed * 3) * 0.22;
    const climb = (bat.targetY + bob - bat.ground) * Math.min(1, dt * 2.6);
    const floor = this.groundAt(bat.x, bat.z, bat.level);
    bat.ground = Number.isFinite(floor) ? Math.max(floor + ROCK_GAP, bat.ground + climb) : bat.ground + climb;
    bat.pitch += (Math.max(-0.5, Math.min(0.5, -climb / Math.max(1e-3, this.ways.speed * dt))) - bat.pitch) * Math.min(1, dt * 7);
    bat.bank += (Math.max(-0.7, Math.min(0.7, -applied / Math.max(1e-3, dt) * 0.12)) - bat.bank) * Math.min(1, dt * 8);
    const gliding = Math.sin(this.time * 2.3 + bat.seed * 5) > 0.75;
    bat.gesture += ((gliding ? WING_REST : 1) - bat.gesture) * Math.min(1, dt * 10);
    bat.phase = (bat.phase + dt * BAT.flapSpeed) % (Math.PI * 2);
  }

  land(bat, dt) {
    const { landing, roost } = bat;
    landing.t = Math.min(1, landing.t + dt / LAND_SECONDS);
    bat.x = landing.x + (roost.x - landing.x) * landing.t;
    bat.ground = landing.y + (roost.y - landing.y) * landing.t;
    bat.z = landing.z + (roost.z - landing.z) * landing.t;
    bat.phase = (bat.phase + dt * BAT.flapSpeed) % (Math.PI * 2);
    if (landing.t < 1) return;
    Object.assign(bat, { state: 'roosting', landing: null, yaw: roost.yaw, walk: 0, phase: 0, gesture: 0, pitch: 0, bank: 0 });
    bat.sink = this.underground ? 0 : 1;
    bat.hushed = this.ways.cooldown;
  }

  isShown(bat) {
    return this.viewLevel() === bat.level;
  }

  pitchOf(bat) {
    return bat.pitch;
  }

  rollOf(bat) {
    return bat.bank;
  }
}
