// Netopýři na nočním lovu — po setmění vyletí z jeskyní, krouží ve velkých hladkých smyčkách
// před vchodem a občas se snesou po hmyzu. K ránu a v dešti se vrátí. Ve dne venku nejsou.
import BatSystem from './batSystem.js';
import { BAT } from '../../data/catalogs/bats.js';
import { cellToWorld } from '../../utils/gridMath.js';
import { smoothstep } from '../../utils/noise.js';

const MAX_STEP = 0.1;
const ACTIVE_RANGE = 55;
const DOOR_STEP = 0.65;
const DOOR_RISE = 0.7;
const CENTER_REACHES = [7, 10, 13];
const CENTER_TURNS = [0, 0.5, -0.5, 1, -1];
const LOOP_MIN = 5;
const LOOP_SPREAD = 2.5;
const LOOP_WAVE = 0.1;
const LOOP_SAMPLES = 64;
const LOOP_SMOOTH = 6;
const FLY_SPEED = 4.4;
const HEIGHT_MIN = 3.4;
const HEIGHT_SPREAD = 1.6;
const SWOOP_DEPTH = 1.9;
const SWOOP_SECONDS = 2.2;
const SWOOP_MIN = 7;
const SWOOP_SPREAD = 14;
const LEAVE_SPREAD = 9;
const TRAVEL_SECONDS = 6;

export default class NightBatSystem extends BatSystem {

  constructor(scene) {
    super(scene, 'bats', 'bat');
  }

  create(layout, { groundAt, playerAt, viewLevel, doors }) {
    this.clear();
    if (!layout) return;
    this.groundAt = groundAt;
    this.playerAt = playerAt;
    this.viewLevel = viewLevel;
    this.time = 0;
    const seed = Number.isFinite(layout.seed) ? layout.seed : 1;
    const bats = [];
    for (const door of doors) {
      const home = {
        x: cellToWorld(door.cx + door.dx * DOOR_STEP),
        y: door.floor + (door.top - door.floor) * DOOR_RISE,
        z: cellToWorld(door.cz + door.dz * DOOR_STEP),
        yaw: Math.atan2(door.dx, door.dz),
        level: 0,
      };
      const size = this.groupSize(door, BAT.huntersMin, BAT.huntersMax, seed);
      for (let index = 0; index < size; index += 1) {
        const bat = { ...this.newBat(home, bats.length), home, loop: null, out: 0, angle: 0, swoop: 0, away: false, sink: 1 };
        bat.timer = this.random(bat) * LEAVE_SPREAD;
        bats.push(bat);
      }
    }
    this.populate(bats);
  }

  update(dt, focus, night) {
    if (!this.mesh || !this.animals.length || !focus) return;
    const step = Math.min(dt, MAX_STEP);
    if (step <= 0) return;
    this.time += step;
    for (const bat of this.animals) {
      if (Math.hypot(focus.x - bat.home.x, focus.z - bat.home.z) > ACTIVE_RANGE) continue;
      this.think(bat, step, night);
    }
  }

  think(bat, dt, night) {
    bat.timer -= dt;
    if (!bat.away) {
      if (!night || bat.timer > 0) return;
      if (!bat.loop) bat.loop = this.planLoop(bat);
      bat.away = true;
      bat.sink = 0;
      bat.walk = 1;
      bat.angle = this.joinAngle(bat);
      bat.yaw = bat.home.yaw;
      bat.timer = SWOOP_MIN + this.random(bat) * SWOOP_SPREAD;
      if (this.onWings) this.onWings(bat.x, bat.z, bat.level);
    }
    bat.out = Math.max(0, Math.min(1, bat.out + (night ? dt : -dt) / TRAVEL_SECONDS));
    if (bat.out <= 0) {
      Object.assign(bat, { away: false, sink: 1, x: bat.home.x, ground: bat.home.y, z: bat.home.z, swoop: 0 });
      bat.timer = this.random(bat) * LEAVE_SPREAD;
      return;
    }
    if (bat.timer <= 0) {
      bat.swoop = SWOOP_SECONDS;
      bat.timer = SWOOP_MIN + this.random(bat) * SWOOP_SPREAD;
    }
    bat.swoop = Math.max(0, bat.swoop - dt);
    this.glideTo(bat, this.nextPoint(bat, dt), dt);
  }

  nextPoint(bat, dt) {
    const { loop, home } = bat;
    const here = this.loopPoint(loop, bat.angle);
    const ahead = this.loopPoint(loop, bat.angle + 0.02 * loop.way);
    const stretch = Math.hypot(ahead.x - here.x, ahead.z - here.z) / 0.02;
    bat.angle += loop.way * FLY_SPEED * dt / Math.max(1, stretch);
    const point = this.loopPoint(loop, bat.angle);
    const swoop = Math.sin(bat.swoop / SWOOP_SECONDS * Math.PI) ** 2 * SWOOP_DEPTH;
    const share = smoothstep(0, 1, bat.out);
    return {
      x: home.x + (point.x - home.x) * share,
      y: home.y + (this.safeHeight(loop, bat.angle) + loop.height - swoop - home.y) * share,
      z: home.z + (point.z - home.z) * share,
    };
  }

  joinAngle({ loop, home }) {
    const toDoor = Math.atan2(home.x - loop.x, home.z - loop.z);
    return toDoor + loop.way * Math.PI / 2;
  }

  planLoop(bat) {
    const { home } = bat;
    const radius = LOOP_MIN + this.random(bat) * LOOP_SPREAD;
    const shape = {
      radius,
      wave: this.random(bat) * Math.PI * 2,
      way: this.random(bat) < 0.5 ? -1 : 1,
      height: HEIGHT_MIN + this.random(bat) * HEIGHT_SPREAD,
    };
    let best = null;
    for (const reach of CENTER_REACHES) {
      for (const turn of CENTER_TURNS) {
        const yaw = home.yaw + turn;
        const loop = { ...shape, x: home.x + Math.sin(yaw) * reach, z: home.z + Math.cos(yaw) * reach };
        const heights = Array.from({ length: LOOP_SAMPLES }, (_, index) => {
          const { x, z } = this.loopPoint(loop, index / LOOP_SAMPLES * Math.PI * 2);
          const ground = this.groundAt(x, z, 0);
          return Number.isFinite(ground) ? ground : home.y;
        });
        const top = Math.max(...heights);
        if (!best || top < best.top) best = { loop, heights, top };
      }
    }
    return { ...best.loop, safe: this.smoothOver(best.heights) };
  }

  smoothOver(heights) {
    const around = (list, index) => Array.from({ length: LOOP_SMOOTH * 2 + 1 }, (_, step) => (
      list[(index + step - LOOP_SMOOTH + LOOP_SAMPLES) % LOOP_SAMPLES]));
    const highest = heights.map((_, index) => Math.max(...around(heights, index)));
    return highest.map((_, index) => around(highest, index).reduce((sum, value) => sum + value, 0) / (LOOP_SMOOTH * 2 + 1));
  }

  safeHeight({ safe }, angle) {
    const turns = angle / (Math.PI * 2);
    const at = (turns - Math.floor(turns)) * LOOP_SAMPLES;
    const from = Math.floor(at) % LOOP_SAMPLES;
    const share = at - Math.floor(at);
    return safe[from] + (safe[(from + 1) % LOOP_SAMPLES] - safe[from]) * share;
  }

  loopPoint({ x, z, radius, wave }, angle) {
    const reach = radius * (1 + LOOP_WAVE * Math.sin(angle * 2 + wave));
    return { x: x + Math.sin(angle) * reach, z: z + Math.cos(angle) * reach };
  }
}
