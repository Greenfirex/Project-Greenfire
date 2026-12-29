// Ještěrky na souši — dlouho se vyhřívají, pak trhaně popoběhnou a znovu ztuhnou.
// Před hráčem, v noci a v dešti utečou pod nejbližší keř nebo kámen a zmizí. Jsou jen pro ozdobu.
// Kreslení, sklon a obrys pod myší má společné s ostatními drobnými zvířaty (SmallAnimals).
import SmallAnimals from './smallAnimals.js';
import { LIZARD } from '../../data/catalogs/lizards.js';
import { cellToWorld } from '../../utils/gridMath.js';
import { hash01 } from '../../utils/noise.js';
import { levelOfEntry } from '../../data/maps/areaShape.js';

const MAX_STEP = 0.1;
const BODY_RADIUS = 0.12;
const HOME_RADIUS = 2.6;
const COVER_RADIUS = 7;
const COVER_TRIES = 4;
const DASH_SPEED = 1.5;
const FLEE_SPEED = 3;
const TURN_RATE = 10;
const TURN_BEFORE_MOVE = 0.7;
const STRIDE_PER_LENGTH = 11;
const TURN_STRIDE = 2;
const MAX_CLIMB = 0.35;
const PATH_STEP = 0.4;
const SCARE_RANGE = 3.6;
const CLEAR_RANGE = 7;
const FLEE_DISTANCE = 2.5;
const FLEE_ANGLES = [0, 0.6, -0.6, 1.2, -1.2];
const CALM_SECONDS = 1.2;
const SLIP_SECONDS = 0.2;
const HIDE_MIN = 4;
const HIDE_SPREAD = 8;
const BASK_MIN = 2.5;
const BASK_SPREAD = 7;
const PAUSE_MIN = 0.25;
const PAUSE_SPREAD = 0.7;
const DASH_MIN = 0.4;
const DASH_SPREAD = 1.2;
const DASH_AGAIN = 0.55;
const NOD_SHARE = 0.4;
const NOD_SECONDS = 1.4;
const NOD_SPEED = 13;
const ACTIVE_RANGE = 45;
const HOME_TRIES = 8;

const KIND = { key: 'lizards', name: 'lizard', pose: 'lizardPose', height: 0.12, tiltReach: 0.22 };

export default class LizardSystem extends SmallAnimals {

  constructor(scene) {
    super(scene, KIND);
    this.isFree = null;
    this.coverStands = null;
    this.badTime = false;
  }

  create(layout, { groundAt, playerAt, floorAt, isFree, coverStands }) {
    this.clear();
    if (!layout) return;
    this.groundAt = groundAt;
    this.playerAt = playerAt;
    this.isFree = isFree;
    this.coverStands = coverStands;
    this.time = 0;
    const covers = this.coversOf(layout);
    const spots = [
      ...this.brushSpots(layout.lizards, LIZARD.brushCount),
      ...this.wildSpots(covers, floorAt, Number.isFinite(layout.seed) ? layout.seed : 1),
    ].slice(0, LIZARD.maxCount);
    this.populate(spots.map((spot, index) => this.makeLizard(spot, index, covers)).filter(Boolean));
  }

  coversOf(layout) {
    const kinds = new Set(LIZARD.covers);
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

  wildSpots(covers, floorAt, seed) {
    return covers.filter(({ cx, cz }) => hash01(cx * 1.73 - seed, cz * 0.91 + seed) < LIZARD.coverShare
      && LIZARD.floors.includes(floorAt(cx, cz)));
  }

  makeLizard({ x, z }, index, covers) {
    if (!Number.isFinite(this.groundAt(x, z))) return null;
    return {
      ...this.newAnimal(x, z, index, LIZARD),
      covers: covers.filter((cover) => Math.hypot(cover.x - x, cover.z - z) < COVER_RADIUS),
      cover: null,
      state: 'unsettled',
      sink: 1,
      calm: 0,
      nod: 0,
    };
  }

  settle(lizard) {
    const { x, z } = lizard;
    for (let attempt = 0; attempt < HOME_TRIES; attempt += 1) {
      const angle = this.random(lizard) * Math.PI * 2;
      const reach = 0.7 + this.random(lizard) * 1.3;
      const homeX = x + Math.cos(angle) * reach;
      const homeZ = z + Math.sin(angle) * reach;
      if (!this.isFree(homeX, homeZ, BODY_RADIUS) || !this.climbOk(x, z, homeX, homeZ)) continue;
      lizard.homeX = homeX;
      lizard.homeZ = homeZ;
      if (this.badTime) {
        this.hide(lizard);
        return;
      }
      lizard.x = homeX;
      lizard.z = homeZ;
      lizard.ground = this.groundAt(homeX, homeZ);
      lizard.sink = 0;
      this.measureSlope(lizard);
      this.startBask(lizard);
      return;
    }
    lizard.state = 'homeless';
  }

  update(dt, focus, badTime) {
    this.badTime = badTime;
    if (!this.mesh || !this.animals.length || !focus) return;
    const step = Math.min(dt, MAX_STEP);
    this.time += step;
    const player = this.playerAt();
    for (const lizard of this.animals) {
      if (Math.hypot(focus.x - lizard.x, focus.z - lizard.z) > ACTIVE_RANGE) continue;
      const gap = player ? Math.hypot(player.x - lizard.x, player.z - lizard.z) : Infinity;
      this.think(lizard, step, player, gap);
    }
  }

  think(lizard, dt, player, gap) {
    let running = 0;
    lizard.timer -= dt;
    lizard.calm = Math.max(0, lizard.calm - dt);
    lizard.nod = Math.max(0, lizard.nod - dt);
    switch (lizard.state) {
      case 'unsettled':
        this.settle(lizard);
        break;
      case 'bask':
        if (gap < SCARE_RANGE && !lizard.calm) this.startFlee(lizard, player);
        else if (lizard.timer <= 0 && this.badTime) this.runToCover(lizard, null);
        else if (lizard.timer <= 0) this.startDash(lizard);
        break;
      case 'dash':
        if (gap < SCARE_RANGE && !lizard.calm) {
          this.startFlee(lizard, player);
          break;
        }
        running = 1;
        if (this.moveToward(lizard, DASH_SPEED, dt) !== 'moving') this.pauseOrBask(lizard);
        break;
      case 'flee': {
        running = 1;
        const result = this.moveToward(lizard, FLEE_SPEED, dt);
        if (result === 'moving') break;
        if (result === 'arrived' && lizard.cover) lizard.state = 'slip';
        else {
          this.startBask(lizard);
          lizard.calm = CALM_SECONDS;
        }
        break;
      }
      case 'slip':
        running = 1;
        lizard.sink = Math.min(1, lizard.sink + dt / SLIP_SECONDS);
        if (lizard.sink >= 1) this.hide(lizard);
        break;
      case 'hidden':
        if (lizard.timer <= 0 && gap > CLEAR_RANGE && !this.badTime) this.comeOut(lizard);
        break;
      default:
        break;
    }
    lizard.walk += (running - lizard.walk) * Math.min(1, dt * 14);
    lizard.gesture = lizard.nod ? Math.max(0, Math.sin(lizard.nod * NOD_SPEED)) : lizard.gesture * Math.max(0, 1 - dt * 8);
    lizard.phase %= Math.PI * 2;
  }

  hide(lizard) {
    lizard.state = 'hidden';
    lizard.sink = 1;
    lizard.timer = HIDE_MIN + this.random(lizard) * HIDE_SPREAD;
  }

  comeOut(lizard) {
    lizard.ground = this.groundAt(lizard.x, lizard.z);
    lizard.sink = 0;
    lizard.cover = null;
    lizard.targetX = lizard.homeX;
    lizard.targetZ = lizard.homeZ;
    lizard.yaw = Math.atan2(lizard.homeX - lizard.x, lizard.homeZ - lizard.z);
    lizard.state = 'dash';
  }

  startBask(lizard) {
    lizard.state = 'bask';
    lizard.timer = BASK_MIN + this.random(lizard) * BASK_SPREAD;
    lizard.nod = this.random(lizard) < NOD_SHARE ? NOD_SECONDS : 0;
  }

  pauseOrBask(lizard) {
    if (this.random(lizard) >= DASH_AGAIN) {
      this.startBask(lizard);
      return;
    }
    lizard.state = 'bask';
    lizard.timer = PAUSE_MIN + this.random(lizard) * PAUSE_SPREAD;
  }

  startDash(lizard) {
    const away = Math.hypot(lizard.x - lizard.homeX, lizard.z - lizard.homeZ);
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const homeward = away > HOME_RADIUS * 0.6 && attempt < 3;
      const yaw = homeward
        ? Math.atan2(lizard.homeX - lizard.x, lizard.homeZ - lizard.z) + (this.random(lizard) - 0.5) * 0.8
        : lizard.yaw + (this.random(lizard) - 0.5) * (2 + attempt);
      const reach = DASH_MIN + this.random(lizard) * DASH_SPREAD;
      const x = lizard.x + Math.sin(yaw) * reach;
      const z = lizard.z + Math.cos(yaw) * reach;
      if (Math.hypot(x - lizard.homeX, z - lizard.homeZ) > HOME_RADIUS) continue;
      if (!this.pathOk(lizard, x, z)) continue;
      this.runTo(lizard, 'dash', x, z);
      return;
    }
    this.startBask(lizard);
  }

  startFlee(lizard, player) {
    if (this.runToCover(lizard, player)) return;
    const base = Math.atan2(lizard.x - player.x, lizard.z - player.z);
    for (const offset of FLEE_ANGLES) {
      const x = lizard.x + Math.sin(base + offset) * FLEE_DISTANCE;
      const z = lizard.z + Math.cos(base + offset) * FLEE_DISTANCE;
      if (!this.pathOk(lizard, x, z)) continue;
      this.runTo(lizard, 'flee', x, z);
      return;
    }
    lizard.calm = CALM_SECONDS;
  }

  runToCover(lizard, player) {
    const costOf = (cover) => {
      const distance = Math.hypot(cover.x - lizard.x, cover.z - lizard.z);
      if (!player || distance < 0.01) return distance;
      const toPlayer = Math.hypot(player.x - lizard.x, player.z - lizard.z) || 1;
      const toward = ((cover.x - lizard.x) * (player.x - lizard.x) + (cover.z - lizard.z) * (player.z - lizard.z)) / (distance * toPlayer);
      return distance + Math.max(0, toward) * COVER_RADIUS;
    };
    const nearest = lizard.covers
      .map((cover) => ({ cover, cost: costOf(cover) }))
      .sort((a, b) => a.cost - b.cost)
      .slice(0, COVER_TRIES);
    for (const { cover } of nearest) {
      if (!this.climbOk(lizard.x, lizard.z, cover.x, cover.z) || !this.coverStands(cover)) continue;
      this.runTo(lizard, 'flee', cover.x, cover.z, cover);
      return true;
    }
    if (!player) this.startBask(lizard);
    return false;
  }

  runTo(lizard, state, x, z, cover = null) {
    lizard.state = state;
    lizard.targetX = x;
    lizard.targetZ = z;
    lizard.cover = cover;
    lizard.nod = 0;
  }

  climbOk(fromX, fromZ, x, z) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x - fromX, z - fromZ) / PATH_STEP));
    let previous = this.groundAt(fromX, fromZ);
    for (let step = 1; step <= steps; step += 1) {
      const ground = this.groundAt(fromX + (x - fromX) * (step / steps), fromZ + (z - fromZ) * (step / steps));
      if (!Number.isFinite(ground) || Math.abs(ground - previous) > MAX_CLIMB) return false;
      previous = ground;
    }
    return true;
  }

  pathOk(lizard, x, z) {
    if (!this.climbOk(lizard.x, lizard.z, x, z)) return false;
    const steps = Math.max(1, Math.ceil(Math.hypot(x - lizard.x, z - lizard.z) / PATH_STEP));
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps;
      if (!this.isFree(lizard.x + (x - lizard.x) * t, lizard.z + (z - lizard.z) * t, BODY_RADIUS)) return false;
    }
    return true;
  }

  moveToward(lizard, speed, dt) {
    const dx = lizard.targetX - lizard.x;
    const dz = lizard.targetZ - lizard.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.05) return 'arrived';
    const { applied, left } = this.turnBy(lizard, Math.atan2(dx, dz), TURN_RATE * dt);
    lizard.phase += Math.abs(applied) * TURN_STRIDE;
    if (Math.abs(left) > TURN_BEFORE_MOVE) return 'moving';
    const length = Math.min(distance, speed * dt);
    const x = lizard.x + (dx / distance) * length;
    const z = lizard.z + (dz / distance) * length;
    const ground = this.groundAt(x, z);
    if (!Number.isFinite(ground) || Math.abs(ground - lizard.ground) > MAX_CLIMB) return 'blocked';
    lizard.phase += (length / lizard.scale) * STRIDE_PER_LENGTH;
    lizard.x = x;
    lizard.z = z;
    lizard.ground = ground;
    this.measureSlope(lizard);
    return 'moving';
  }
}
