// Část staveb: kulatá kamenná základna — kruh z kvádrů zapuštěný do země, nahoře dlažba z desek,
// kamenné schody a na jedné straně rozpadlý okraj s kameny spadlými do trávy. Patří k BuildingSystem (sdílí jeho this).
import { pushBox, pushCylinder } from '../../utils/buildingGeometry.js';

const TAU = Math.PI * 2;
const RIM_SAMPLES = 36;
const STRIP = 0.5;
const BLOCK_HALF = 0.05;
const STEP_CLIMB = 0.6;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const between = (rng, [low, high]) => low + rng() * (high - low);
const angleGap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export default {
  buildBase(plan, base) {
    const { rng } = plan;
    plan.stone = base;
    const rimGround = Math.min(...Array.from({ length: RIM_SAMPLES }, (_, i) => {
      const a = (i / RIM_SAMPLES) * TAU;
      return plan.groundAt(Math.cos(a) * base.radius, Math.sin(a) * base.radius);
    }));
    const bottom = rimGround - base.sink;
    plan.baseBottom = bottom;
    const ruinAt = rng() * TAU;
    const steps = this.baseStepSide(plan, base);

    pushCylinder(plan.stones, { x: 0, y: 0, z: 0 }, [0, bottom, 0], [0, -base.paving.thickness, 0], base.radius - base.depth + 0.03,
      this.stonePaint(plan, base.core), { sides: 32, tile: base.tile });
    this.baseRing(plan, base, bottom, ruinAt);
    this.basePaving(plan, base);
    if (steps) this.baseSteps(plan, base, steps);
    this.baseWalk(plan, base);
    this.baseRim(plan, base);
  },

  stonePaint(plan, tint, extra = 0) {
    const shade = 1 + (plan.rng() - 0.5) * plan.stone.shadeSpread;
    const color = tint.map((value) => value * shade);
    return (x, y, z, up) => plan.paint(color, x, y - plan.groundAt(x, z), z, up, extra, plan.stone.weather);
  },

  stoneBox(plan, center, size, yaw, tint, extra = 0) {
    const { rng } = plan;
    const tilt = plan.stone.tilt;
    pushBox(plan.stones, {
      center,
      size,
      yaw,
      tiltX: (rng() - 0.5) * tilt,
      tiltZ: (rng() - 0.5) * tilt,
      shiftU: rng(),
      shiftV: rng(),
    }, this.stonePaint(plan, tint, extra), plan.stone.tile);
  },

  baseRing(plan, base, bottom, ruinAt) {
    const { rng } = plan;
    const ruin = base.ruin;
    const count = Math.max(8, Math.round((TAU * base.radius) / base.block));
    const span = TAU / count;
    const chord = 2 * base.radius * Math.sin(span / 2);
    let top = 0;
    let gapsAbove = [];
    for (let course = 0; top > bottom + 1e-3; course += 1) {
      const height = Math.min(base.course * (1 + (rng() - 0.5) * base.courseSpread), top - bottom);
      const phase = (course % 2) * 0.5 + (rng() - 0.5) * 0.2;
      const missChance = ruin.missing[course] || 0;
      const gaps = [];
      for (let j = 0; j < count; j += 1) {
        const a = (j + phase) * span;
        const near = Math.max(0, 1 - angleGap(a, ruinAt) / ruin.spread);
        const opened = course === 0 || [a - span * 0.4, a + span * 0.4].every((t) => gapsAbove.some((gap) => angleGap(t, gap) < span / 2));
        if (opened && rng() < missChance * (ruin.elsewhere + (1 - ruin.elsewhere) * near)) {
          gaps.push(a);
          if (rng() < ruin.fallen.chance) this.fallenStone(plan, base, a, [chord, height, base.depth]);
          continue;
        }
        const out = (rng() - 0.5) * 2 * base.jut;
        const r = base.radius - base.depth / 2 + out;
        const length = chord * (1 - rng() * base.blockSpread) - base.gap;
        const shift = (rng() - 0.5) * (chord - length);
        const along = a + shift / base.radius;
        this.stoneBox(plan, [Math.cos(along) * r, top - height / 2, Math.sin(along) * r], [length, height - base.gap, base.depth], -along - Math.PI / 2, base.tint);
      }
      gapsAbove = gaps;
      top -= height;
    }
  },

  fallenStone(plan, base, a, size) {
    const { rng } = plan;
    const turn = a + (rng() - 0.5) * 0.5;
    const r = base.radius + between(rng, base.ruin.fallen.out);
    const x = Math.cos(turn) * r;
    const z = Math.sin(turn) * r;
    const scale = between(rng, base.ruin.fallen.size);
    const box = size.map((value) => value * scale);
    pushBox(plan.stones, {
      center: [x, plan.groundAt(x, z) + box[1] * (0.5 - base.ruin.fallen.sink), z],
      size: box,
      yaw: rng() * TAU,
      tiltX: (rng() - 0.5) * base.ruin.fallen.tilt,
      tiltZ: (rng() - 0.5) * base.ruin.fallen.tilt,
      shiftU: rng(),
      shiftV: rng(),
    }, this.stonePaint(plan, base.tint, base.ruin.fallen.moss), base.tile);
    if (rng() < plan.growth.ring.fallenChance) this.addGrassSpot(plan, x, plan.groundAt(x, z), z, this.growthPick(plan), between(rng, plan.growth.ring.size));
  },

  basePaving(plan, base) {
    const { rng } = plan;
    const paving = base.paving;
    const edge = base.radius - base.depth;
    pushCylinder(plan.stones, { x: 0, y: 0, z: 0 }, [0, -paving.thickness, 0], [0, 0, 0], paving.center, this.stonePaint(plan, paving.tint, paving.moss), { sides: 16, tile: base.tile });
    let inner = paving.center;
    while (inner < edge - 1e-3) {
      let outer = Math.min(edge, inner + paving.ring);
      if (edge - outer < paving.ring * 0.4) outer = edge;
      const mid = (inner + outer) / 2;
      const count = Math.max(6, Math.round((TAU * mid) / paving.slab));
      const span = TAU / count;
      const phase = rng();
      for (let j = 0; j < count; j += 1) {
        const a = (j + phase) * span;
        const x = Math.cos(a) * mid;
        const z = Math.sin(a) * mid;
        if (rng() < paving.missing) {
          if (rng() < plan.growth.holes.chance) this.addGrassSpot(plan, x, -paving.thickness, z, this.growthPick(plan, plan.growth.holes.species), between(rng, plan.growth.holes.size));
          continue;
        }
        const sink = rng() < paving.cracked ? between(rng, [0.3, 1]) * paving.sink : 0;
        const length = 2 * mid * Math.sin(span / 2) - paving.gap;
        this.stoneBox(plan, [x, -paving.thickness / 2 - sink, z], [length, paving.thickness, outer - inner - paving.gap], -a - Math.PI / 2, paving.tint, paving.moss);
      }
      inner = outer;
    }
  },

  baseStepSide(plan, base) {
    let best = null;
    for (const [dx, dz] of SIDES) {
      const reach = base.radius + base.steps.run;
      const ground = plan.groundAt(dx * reach, dz * reach);
      if (!best || ground > best.ground) best = { dx, dz, ground };
    }
    const count = Math.ceil(-best.ground / base.steps.rise) - 1;
    return count > 0 ? { ...best, count } : null;
  },

  baseSteps(plan, base, side) {
    const { rng } = plan;
    const cfg = base.steps;
    const { dx, dz } = side;
    const alongX = dx !== 0;
    const place = (r, s) => [dx * r - dz * s, dz * r + dx * s];
    const pieces = Math.max(1, Math.round(cfg.width / cfg.piece));
    const pieceWidth = cfg.width / pieces;
    for (let i = 0; i < side.count; i += 1) {
      const top = -cfg.rise * (i + 1);
      const r0 = i === 0 ? base.radius - cfg.tuck : base.radius + i * cfg.run - cfg.overlap;
      const r1 = base.radius + (i + 1) * cfg.run;
      for (let p = 0; p < pieces; p += 1) {
        const s = -cfg.width / 2 + pieceWidth * (p + 0.5);
        const [x, z] = place((r0 + r1) / 2, s);
        const foot = Math.min(plan.groundAt(x, z), top) - base.sink;
        const across = pieceWidth - base.gap;
        const length = r1 - r0 - base.gap;
        const sink = rng() < cfg.cracked ? between(rng, [0.3, 1]) * cfg.sink : 0;
        const size = alongX ? [length, top - foot, across] : [across, top - foot, length];
        this.stoneBox(plan, [x, (top + foot) / 2 - sink, z], size, 0, base.tint);
      }
      const [ax, az] = place(base.radius + i * cfg.run, -cfg.width / 2);
      const [bx, bz] = place(r1, cfg.width / 2);
      plan.walk.push({ x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz), y: top });
    }
    plan.baseSteps = { ...side, width: cfg.width };
  },

  baseWalk(plan, base) {
    const r = base.radius;
    plan.baseStrips = [];
    for (let z0 = -r; z0 < r - 1e-6; z0 += STRIP) {
      const z1 = Math.min(r, z0 + STRIP);
      const far = z0 < 0 && z1 > 0 ? Math.max(-z0, z1) : Math.max(Math.abs(z0), Math.abs(z1));
      const half = Math.sqrt(Math.max(0, r * r - far * far));
      plan.baseStrips.push({ z0, z1, half });
      if (half > 0.05) plan.walk.push({ x0: -half, x1: half, z0, z1, y: 0 });
    }
  },

  baseRim(plan, base) {
    const strips = plan.baseStrips;
    const low = plan.baseBottom - 1;
    const reach = 0.3;
    const block = (alongX, at, from, to, x, z) => {
      if (Math.abs(to - from) < 1e-3) return;
      if (-plan.groundAt(x, z) <= STEP_CLIMB) return;
      if (this.onBaseSteps(plan, x, z)) return;
      plan.blocks.push({ alongX, at, from: Math.min(from, to), to: Math.max(from, to), bottom: low, top: 0, half: BLOCK_HALF });
    };
    strips.forEach((strip, i) => {
      const mid = (strip.z0 + strip.z1) / 2;
      const prev = i > 0 ? strips[i - 1].half : 0;
      const outside = strip.z0 + (prev < strip.half ? -reach : reach);
      for (const sign of [-1, 1]) {
        block(false, sign * strip.half, strip.z0, strip.z1, sign * (strip.half + reach), mid);
        block(true, strip.z0, sign * prev, sign * strip.half, (sign * (prev + strip.half)) / 2, outside);
      }
    });
    const last = strips[strips.length - 1];
    for (const sign of [-1, 1]) block(true, last.z1, 0, sign * last.half, (sign * last.half) / 2, last.z1 + reach);
  },

  onBaseSteps(plan, x, z) {
    const steps = plan.baseSteps;
    if (!steps) return false;
    const r = x * steps.dx + z * steps.dz;
    const s = -x * steps.dz + z * steps.dx;
    return r > 0 && Math.abs(s) < steps.width / 2;
  },

  growthPick(plan, species = plan.growth.ring.species) {
    return species[Math.floor(plan.rng() * species.length)];
  },

  ringGrowth(plan, ring) {
    const { rng } = plan;
    const r = plan.stone.radius;
    const count = Math.round((TAU * r) / ring.step);
    for (let i = 0; i < count; i += 1) {
      if (rng() > ring.chance) continue;
      const a = (i / count) * TAU + (rng() - 0.5) * 0.1;
      const out = r + between(rng, ring.out);
      const x = Math.cos(a) * out;
      const z = Math.sin(a) * out;
      if (this.onBaseSteps(plan, x, z)) continue;
      const ground = plan.groundAt(x, z);
      if (ground > -0.05) continue;
      this.addGrassSpot(plan, x, ground, z, this.growthPick(plan), between(rng, ring.size));
    }
  },
};
