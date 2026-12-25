// Část staveb: kulatá kamenná základna — kruh z kvádrů zapuštěný do země, nahoře dlažba z desek,
// kamenné schody (šachta poklopu v ní nechá díru) a na jedné straně rozpadlý okraj s kameny spadlými do trávy. Patří k BuildingSystem (sdílí jeho this).
import { createRng, rngIn, seedFor } from '../../utils/rng.js';
import { createBuffer, pushBox, pushCylinder } from '../../utils/buildingGeometry.js';
import { pushBlock } from '../../utils/masonry.js';

const TAU = Math.PI * 2;
const RIM_SAMPLES = 36;
const STRIP = 0.5;
const BLOCK_HALF = 0.05;
const STEP_CLIMB = 0.6;
const PATCH = [4, 3];
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const inShaft = (shaft, x, z, room = 0) => Boolean(shaft) && x > shaft.x0 - room && x < shaft.x1 + room && z > shaft.z0 - room && z < shaft.z1 + room;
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

    const core = this.stonePaint(plan, base.core);
    const coreRadius = base.radius - base.depth + 0.03;
    pushCylinder(plan.stones, { x: 0, y: 0, z: 0 }, [0, bottom, 0], [0, -base.paving.thickness, 0], coreRadius, core, { sides: 32, tile: base.tile, caps: !plan.shaft });
    if (plan.shaft) this.coreAroundShaft(plan, base, coreRadius, core);
    this.baseRing(plan, base, bottom, ruinAt);
    this.basePaving(plan, base);
    if (steps) this.baseSteps(plan, base, steps);
    this.baseWalk(plan, base);
    this.baseRim(plan, base);
  },

  coreAroundShaft(plan, base, radius, paint) {
    const { x0, x1, z0, z1 } = plan.shaft;
    const thick = 0.06;
    const cuts = [z0, z1];
    for (let z = -radius; z < radius; z += STRIP) cuts.push(z);
    cuts.push(radius);
    cuts.sort((a, b) => a - b);
    for (let i = 0; i < cuts.length - 1; i += 1) {
      const [from, to] = [cuts[i], cuts[i + 1]];
      if (to - from < 1e-3) continue;
      const near = from < 0 && to > 0 ? 0 : Math.min(Math.abs(from), Math.abs(to));
      const half = Math.sqrt(Math.max(0, radius * radius - near * near));
      const middle = (from + to) / 2;
      for (const [a, b] of middle > z0 && middle < z1 ? [[-half, x0], [x1, half]] : [[-half, half]]) {
        if (b - a > 1e-3) pushBox(plan.stones, { center: [(a + b) / 2, -base.paving.thickness - thick / 2, middle], size: [b - a, thick, to - from] }, paint, base.tile);
      }
    }
  },

  patchPaving(plan, base, at, size, paint, rng) {
    const [across, deep] = PATCH;
    const piece = [size[0] / across, size[1], size[2] / deep];
    for (let i = 0; i < across; i += 1) {
      for (let j = 0; j < deep; j += 1) {
        const u = (i + 0.5) * piece[0] - size[0] / 2;
        const w = (j + 0.5) * piece[2] - size[2] / 2;
        const [x, , z] = at(u, 0, w);
        if (inShaft(plan.shaft, x, z, 0.03)) continue;
        const part = [piece[0] - base.paving.gap * 0.5, piece[1], piece[2] - base.paving.gap * 0.5];
        pushBlock(plan.stones, (pu, v, pw) => at(u + pu, v, w + pw), part, paint, { rng, bevel: base.paving.bevel * 0.6, jitter: 0.008, tile: base.tile });
      }
    }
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
    const r = base.radius + rngIn(rng, base.ruin.fallen.out);
    const x = Math.cos(turn) * r;
    const z = Math.sin(turn) * r;
    const scale = rngIn(rng, base.ruin.fallen.size);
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
    if (rng() < plan.growth.ring.fallenChance) this.addGrassSpot(plan, x, plan.groundAt(x, z), z, this.growthPick(plan), rngIn(rng, plan.growth.ring.size));
  },

  basePaving(plan, base) {
    const { rng } = plan;
    const paving = base.paving;
    const edge = base.radius - base.depth;
    const centerPaint = this.stonePaint(plan, paving.tint, paving.moss);
    if (!inShaft(plan.shaft, 0, 0)) pushCylinder(plan.stones, { x: 0, y: 0, z: 0 }, [0, -paving.thickness, 0], [0, 0, 0], paving.center, centerPaint, { sides: 16, tile: base.tile });
    const patchRng = createRng(seedFor(0, plan.name, 0, 0));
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
          if (rng() >= plan.growth.holes.chance) continue;
          const species = this.growthPick(plan, plan.growth.holes.species);
          const size = rngIn(rng, plan.growth.holes.size);
          if (!plan.shaft) this.addGrassSpot(plan, x, -paving.thickness, z, species, size);
          continue;
        }
        const sink = rng() < paving.cracked ? rngIn(rng, [0.3, 1]) * paving.sink : 0;
        const at = (u, v, w) => [Math.cos(a + u / mid) * (mid + w), v - paving.thickness / 2 - sink, Math.sin(a + u / mid) * (mid + w)];
        const size = [span * mid - paving.gap, paving.thickness, outer - inner - paving.gap];
        const paint = this.stonePaint(plan, paving.tint, paving.moss);
        const cut = [-0.5, -0.25, 0, 0.25, 0.5].some((u) => [-0.5, 0, 0.5].some((w) => {
          const [px, , pz] = at(u * size[0], 0, w * size[2]);
          return inShaft(plan.shaft, px, pz);
        }));
        if (cut) this.patchPaving(plan, base, at, size, paint, patchRng);
        pushBlock(cut ? createBuffer() : plan.stones, at, size, paint, { rng, bevel: paving.bevel, jitter: 0.01, tile: base.tile });
      }
      inner = outer;
    }
  },

  baseStepSide(plan, base) {
    let best = null;
    for (const [dx, dz] of base.steps.side ? [base.steps.side] : SIDES) {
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
        const sink = rng() < cfg.cracked ? rngIn(rng, [0.3, 1]) * cfg.sink : 0;
        const size = alongX ? [length, top - foot, across] : [across, top - foot, length];
        this.stoneBox(plan, [x, (top + foot) / 2 - sink, z], size, 0, base.tint);
      }
      const [ax, az] = place(base.radius + i * cfg.run, -cfg.width / 2);
      const [bx, bz] = place(r1, cfg.width / 2);
      plan.walk.push({ x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz), y: top });
    }
    const [ax, az] = place(base.radius - 1, -cfg.width / 2);
    const [bx, bz] = place(base.radius, cfg.width / 2);
    plan.walk.push({ x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz), y: 0 });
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
      for (const [start, end] of this.besideSteps(plan, alongX, at, Math.min(from, to), Math.max(from, to))) {
        plan.blocks.push({ alongX, at, from: start, to: end, bottom: low, top: 0, half: BLOCK_HALF });
      }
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

  besideSteps(plan, alongX, at, from, to) {
    const steps = plan.baseSteps;
    if (!steps || at * (alongX ? steps.dz : steps.dx) <= 0) return [[from, to]];
    const half = steps.width / 2;
    return [[from, Math.min(to, -half)], [Math.max(from, half), to]].filter(([start, end]) => end - start > 1e-3);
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
      const out = r + rngIn(rng, ring.out);
      const x = Math.cos(a) * out;
      const z = Math.sin(a) * out;
      if (this.onBaseSteps(plan, x, z)) continue;
      const ground = plan.groundAt(x, z);
      if (ground > -0.05) continue;
      this.addGrassSpot(plan, x, ground, z, this.growthPick(plan), rngIn(rng, ring.size));
    }
  },
};
