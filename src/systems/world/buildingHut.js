// Část staveb: kulatá chýše z ohnutých prutů pokrytá palmovými listy v řadách přes sebe, s nízkým vchodem,
// pelechem z listů uvnitř a u větší chýše s malovaným totemem. Patří k BuildingSystem (sdílí jeho this).
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { createBuffer, pushSheet, pushCylinder } from '../../utils/buildingGeometry.js';

const TAU = Math.PI * 2;
const ORIGIN = { x: 0, y: 0, z: 0 };
const DOOR_ANGLE = Math.PI / 2;
const RIB_STEPS = 9;
const RIB_SINK = 0.18;
const RING_STEP = 0.35;
const MERIDIAN_SAMPLES = 40;
const FROND_COLS = 5;
const FROND_ROWS = 2;
const BLOCK_CHORDS = 16;
const BLOCK_HALF = 0.12;
const BLOCK_BOTTOM = -5;
const OUTLINE_POINTS = 20;

const angleGap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const between = (rng, [low, high]) => low + rng() * (high - low);
const pick = (rng, list) => list[Math.floor(rng() * list.length)];

export default {
  buildHut(plan, hut) {
    const dome = this.hutDome(plan, hut);
    this.useLayer(plan, 'lower');
    this.hutDoorFrame(plan, hut, dome);
    if (hut.bed) this.hutBed(plan, hut, dome);
    if (hut.totem) this.hutTotem(plan, hut, hut.totem);
    this.useLayer(plan, 'roof');
    this.hutRibs(plan, hut, dome);
    this.hutRings(plan, hut, dome);
    this.hutShell(plan, hut, dome);
    this.hutThatch(plan, hut, dome);
    this.useLayer(plan, 'lower');
    this.hutWalls(plan, hut, dome);
  },

  hutDome(plan, hut) {
    const { radius, height, fullness } = hut;
    const shape = (t) => Math.pow(Math.max(0, Math.cos(Math.min(1, t) * Math.PI / 2)), fullness);
    const rise = (t) => Math.sin(Math.min(1, t) * Math.PI / 2);
    const base = (a) => plan.groundAt(Math.cos(a) * radius, Math.sin(a) * radius);
    const at = (a, t, out = 0) => {
      const k = Math.min(1, t) * Math.PI / 2;
      const r = radius * shape(t) + out * Math.cos(k);
      const floor = base(a);
      return [Math.cos(a) * r, floor + (height - floor) * rise(t) + out * Math.sin(k), Math.sin(a) * r];
    };
    const tAtHeight = (a, y) => {
      const floor = base(a);
      return (Math.asin(Math.max(0, Math.min(1, (y - floor) / (height - floor)))) * 2) / Math.PI;
    };
    let meridian = 0;
    for (let i = 0; i < MERIDIAN_SAMPLES; i += 1) {
      const t0 = i / MERIDIAN_SAMPLES;
      const t1 = (i + 1) / MERIDIAN_SAMPLES;
      meridian += Math.hypot(radius * (shape(t1) - shape(t0)), height * (rise(t1) - rise(t0)));
    }
    const doorHalf = hut.door.width / 2 / radius;
    const inDoor = (a, pad = 0) => angleGap(a, DOOR_ANGLE) < doorHalf + pad;
    return { shape, at, tAtHeight, meridian, doorHalf, inDoor, ringRadius: (t) => radius * shape(t) };
  },

  hutStickPaint(plan, hut) {
    const shade = 1 + (plan.rng() - 0.5) * hut.sticks.shadeSpread;
    const tint = hut.sticks.tint.map((value) => value * shade);
    return (x, y, z, up) => plan.paint(tint, x, y, z, up);
  },

  hutStick(plan, hut, points, radius) {
    const paint = this.hutStickPaint(plan, hut);
    for (let i = 0; i < points.length - 1; i += 1) {
      pushCylinder(plan.logs, ORIGIN, points[i], points[i + 1], radius, paint, { caps: false, sides: 6, tile: hut.sticks.tile });
    }
  },

  hutRibs(plan, hut, dome) {
    const { rng } = plan;
    const count = hut.sticks.ribs;
    for (let k = 0; k < count; k += 1) {
      const a = ((k + 0.5) / count) * TAU + (rng() - 0.5) * hut.sticks.jitter;
      const from = dome.inDoor(a, 0.08) ? dome.tAtHeight(a, hut.door.height) : 0;
      const points = [];
      for (let i = 0; i <= RIB_STEPS; i += 1) {
        const t = from + (hut.sticks.ribTop - from) * (i / RIB_STEPS);
        const point = dome.at(a, t, hut.sticks.radius);
        if (i === 0 && from === 0) point[1] -= RIB_SINK;
        points.push(point);
      }
      this.hutStick(plan, hut, points, hut.sticks.radius);
    }
    const top = dome.at(0, 1);
    this.hutStick(plan, hut, [[0, top[1] - 0.35, 0], [0.04, top[1] + hut.sticks.spike, -0.03]], hut.sticks.radius * 1.4);
  },

  hutRings(plan, hut, dome) {
    for (const share of hut.sticks.rings) {
      const radius = dome.ringRadius(share);
      const steps = Math.max(8, Math.ceil((TAU * radius) / RING_STEP));
      let run = [];
      for (let i = 0; i <= steps; i += 1) {
        const a = (i / steps) * TAU;
        const blocked = dome.inDoor(a, 0.04) && dome.at(a, share)[1] < hut.door.height + 0.1;
        if (blocked) {
          if (run.length > 1) this.hutStick(plan, hut, run, hut.sticks.radius * 0.8);
          run = [];
          continue;
        }
        run.push(dome.at(a, share, hut.sticks.radius * 2.2));
      }
      if (run.length > 1) this.hutStick(plan, hut, run, hut.sticks.radius * 0.8);
    }
  },

  hutShell(plan, hut, dome) {
    const { shell } = hut.thatch;
    const paint = (x, y, z, up) => plan.paint(shell.tint, x, y, z, up);
    for (let j = 0; j < shell.columns; j += 1) {
      const a0 = (j / shell.columns) * TAU;
      const a1 = ((j + 1) / shell.columns) * TAU;
      const middle = (a0 + a1) / 2;
      const from = dome.inDoor(middle) ? dome.tAtHeight(middle, hut.door.height + 0.04) : -0.02;
      pushSheet(plan.painted, 1, shell.rows, (u, v) => dome.at(a0 + (a1 - a0) * u, 1 - v * (1 - from), shell.out), paint);
    }
  },

  hutDoorFrame(plan, hut, dome) {
    const { door } = hut;
    const tops = [];
    for (const side of [-1, 1]) {
      const a = DOOR_ANGLE + side * dome.doorHalf;
      const foot = dome.at(a, 0, 0.04);
      const t = dome.tAtHeight(a, door.height);
      const head = dome.at(a, t, 0.04);
      const top = [head[0], door.height + door.post, head[2]];
      this.hutStick(plan, hut, [[foot[0], foot[1] - RIB_SINK, foot[2]], top], door.post);
      tops.push([head[0], door.height, head[2]]);
    }
    const lintel = [[tops[0][0] - 0.12, tops[0][1], tops[0][2]], [tops[1][0] + 0.12, tops[1][1], tops[1][2]]];
    this.hutStick(plan, hut, lintel, door.post * 0.9);
  },

  hutFrondMaterial(plan, hut) {
    return this.drawnMaterial(`buildingFrondMat_${plan.key}`, () => new Texture(hut.thatch.texture, this.s), true);
  },

  hutFrond(buffer, plan, hut, dome, frond) {
    const { thatch } = hut;
    const shade = 1 + (plan.rng() - 0.5) * thatch.shadeSpread;
    const tint = pick(plan.rng, thatch.colors).map((value) => value * shade);
    const paint = (x, y, z, up) => plan.paint(tint, x, y, z, up);
    pushSheet(buffer, FROND_COLS, FROND_ROWS, (u, v) => {
      const t = frond.top - u * (frond.top - frond.tip);
      const across = (v - 0.5) * thatch.width * (1 - 0.35 * u);
      const reach = Math.max(thatch.minReach, dome.ringRadius(t));
      const a = frond.angle + across / reach + frond.twist * u;
      const ridge = 1 - (2 * Math.abs(v - 0.5)) ** 2;
      const out = frond.lift + thatch.droop * u * u + thatch.ridge * ridge;
      return dome.at(a, t, out);
    }, paint);
  },

  hutThatch(plan, hut, dome) {
    const { rng } = plan;
    const { thatch } = hut;
    const buffer = createBuffer();
    const span = thatch.length / dome.meridian;
    const step = span * (1 - thatch.overlap);
    const doorTop = (a) => dome.tAtHeight(a, hut.door.height + 0.08);
    let row = 0;
    for (let tip = -0.04; tip < thatch.upTo; tip += step, row += 1) {
      const middle = Math.min(1, tip + span / 2);
      const count = Math.max(5, Math.ceil((TAU * dome.ringRadius(middle)) / (thatch.width * thatch.spacing)));
      const offset = (row % 2) * 0.5 + rng() * 0.2;
      for (let j = 0; j < count; j += 1) {
        const angle = ((j + offset) / count) * TAU + (rng() - 0.5) * thatch.jitter / count;
        const reach = Math.max(thatch.minReach, dome.ringRadius(middle));
        let low = tip + (rng() - 0.5) * step * 0.4;
        if (dome.inDoor(angle, (thatch.width * 0.35) / reach)) low = Math.max(low, doorTop(angle));
        const top = tip + span;
        if (top - low < span * 0.3) continue;
        this.hutFrond(buffer, plan, hut, dome, {
          angle,
          top,
          tip: low,
          lift: thatch.lift + row * thatch.layer,
          twist: (rng() - 0.5) * thatch.twist,
        });
      }
    }
    for (let j = 0; j < thatch.tuft; j += 1) {
      this.hutFrond(buffer, plan, hut, dome, {
        angle: (j / thatch.tuft) * TAU + rng() * 0.3,
        top: 1,
        tip: thatch.upTo - span * 0.2,
        lift: thatch.lift + row * thatch.layer + 0.04,
        twist: (rng() - 0.5) * thatch.twist,
      });
    }
    plan.sheets.push({ suffix: 'thatch', buffer, material: this.hutFrondMaterial(plan, hut), part: 'roof' });
  },

  hutBed(plan, hut) {
    const { rng } = plan;
    const { bed, thatch } = hut;
    const buffer = createBuffer();
    for (let i = 0; i < bed.fronds; i += 1) {
      const yaw = bed.yaw + (rng() - 0.5) * 0.9;
      const length = between(rng, bed.length);
      const width = thatch.width * 0.8;
      const cx = bed.at[0] + (rng() - 0.5) * bed.spread[0];
      const cz = bed.at[1] + (rng() - 0.5) * bed.spread[1];
      const dirX = Math.cos(yaw);
      const dirZ = Math.sin(yaw);
      const lift = 0.025 + i * 0.008;
      const shade = 1 + (rng() - 0.5) * thatch.shadeSpread;
      const tint = pick(rng, thatch.colors).map((value) => value * shade);
      pushSheet(buffer, FROND_COLS, FROND_ROWS, (u, v) => {
        const along = (u - 0.5) * length;
        const across = (v - 0.5) * width;
        const x = cx + dirX * along - dirZ * across;
        const z = cz + dirZ * along + dirX * across;
        return [x, plan.groundAt(x, z) + lift + 0.04 * (1 - (2 * Math.abs(v - 0.5)) ** 2), z];
      }, (x, y, z, up) => plan.paint(tint, x, y, z, up));
    }
    plan.sheets.push({ suffix: 'bed', buffer, material: this.hutFrondMaterial(plan, hut), part: 'lower' });
  },

  hutTotem(plan, hut, totem) {
    const [x, z] = totem.at;
    const foot = plan.groundAt(x, z) - totem.sink;
    const wood = hut.sticks.tint;
    const bands = totem.bands;
    const facing = totem.facing;
    const paint = (px, py, pz, up) => {
      const band = bands[Math.floor(Math.max(0, py - foot) / totem.band) % bands.length];
      return plan.paint(band || wood, px, py, pz, up);
    };
    const tile = hut.sticks.tile;
    const pole = (from, to, radius, bulge = 0) => pushCylinder(plan.logs, ORIGIN, from, to, radius, paint, { sides: 10, tile, bulge, segments: 6 });
    pole([x, foot, z], [x, totem.height, z], totem.radius, 0);
    totem.heads.forEach((y, i) => {
      pole([x, y, z], [x, y + totem.head, z], totem.radius * 1.35, 0.3);
      const nose = [x + Math.cos(facing) * totem.radius * 1.2, y + totem.head * 0.45, z + Math.sin(facing) * totem.radius * 1.2];
      const tip = [nose[0] + Math.cos(facing) * totem.nose, nose[1] - (i === 0 ? totem.nose * 0.6 : 0.02), nose[2] + Math.sin(facing) * totem.nose];
      pushCylinder(plan.logs, ORIGIN, nose, tip, totem.radius * 0.35, paint, { sides: 6, tile, taper: 0.6 });
    });
    const across = [-Math.sin(facing), Math.cos(facing)];
    const armY = totem.height - totem.head * 0.6;
    const arm = (side) => [x + across[0] * totem.arm * side, armY + 0.12, z + across[1] * totem.arm * side];
    pushCylinder(plan.logs, ORIGIN, arm(-1), arm(1), totem.radius * 0.4, paint, { sides: 6, tile });
    const buffer = createBuffer();
    for (const side of [-1, 1]) {
      const [ax, ay, az] = arm(side * 0.85);
      const shade = 1 + (plan.rng() - 0.5) * hut.thatch.shadeSpread;
      const tint = pick(plan.rng, hut.thatch.colors).map((value) => value * shade);
      pushSheet(buffer, FROND_COLS, FROND_ROWS, (u, v) => [
        ax + across[0] * (v - 0.5) * 0.25,
        ay - u * totem.hang,
        az + across[1] * (v - 0.5) * 0.25 + 0.03 * u * u,
      ], (px, py, pz, up) => plan.paint(tint, px, py, pz, up));
    }
    plan.sheets.push({ suffix: 'totem', buffer, material: this.hutFrondMaterial(plan, hut), part: 'lower' });
  },

  hutWalls(plan, hut, dome) {
    const r = hut.radius * 0.95;
    const point = (i) => {
      const a = (i / BLOCK_CHORDS) * TAU;
      return [Math.cos(a) * r, Math.sin(a) * r];
    };
    for (let i = 0; i < BLOCK_CHORDS; i += 1) {
      const middle = ((i + 0.5) / BLOCK_CHORDS) * TAU;
      if (dome.inDoor(middle, 0.05)) continue;
      const [x1, z1] = point(i);
      const [x2, z2] = point(i + 1);
      plan.blocks.push({ alongX: true, at: z1, from: Math.min(x1, x2), to: Math.max(x1, x2), bottom: BLOCK_BOTTOM, top: hut.height, half: BLOCK_HALF });
      plan.blocks.push({ alongX: false, at: x2, from: Math.min(z1, z2), to: Math.max(z1, z2), bottom: BLOCK_BOTTOM, top: hut.height, half: BLOCK_HALF });
    }
    plan.outline = Array.from({ length: OUTLINE_POINTS }, (_, i) => {
      const a = (i / OUTLINE_POINTS) * TAU;
      return [Math.cos(a) * hut.radius * 0.9, Math.sin(a) * hut.radius * 0.9];
    });
    const [x0, z0, x1, z1] = [-hut.radius, -hut.radius, hut.radius, hut.radius];
    plan.keepClear.push({ x0, z0, x1, z1 });
    if (hut.totem) {
      const [tx, tz] = hut.totem.at;
      const half = hut.totem.radius * 1.6;
      plan.keepClear.push({ x0: tx - 0.4, z0: tz - 0.4, x1: tx + 0.4, z1: tz + 0.4 });
      plan.blocks.push({ alongX: true, at: tz, from: tx - half, to: tx + half, bottom: BLOCK_BOTTOM, top: hut.totem.height, half });
    }
  },
};
