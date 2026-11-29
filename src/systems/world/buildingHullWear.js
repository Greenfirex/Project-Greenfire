// Část staveb: stopy stáří a nárazu na lodním vraku — promáčknutý trup kolem díry, porost a lastury pod starou čárou ponoru,
// solný pruh nad ní, roztříštěné konce zlomených prken, žeber a trámů a písek navátý k trupu zvenku i dírou dovnitř.
// Patří k BuildingSystem (sdílí jeho this), tvar trupu je v buildingHull.js.
import { createBuffer, pushSheet, pushSweep, pushCylinder } from '../../utils/buildingGeometry.js';
import { smoothstep } from '../../utils/noise.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { getDecoration } from '../../data/catalogs/decorations.js';
import { SURFACE_VERTEX_TINT } from '../terrain/terrainSettings.js';
import { between } from './buildingHull.js';

const ORIGIN = { x: 0, y: 0, z: 0 };
const SIDES = [-1, 1];
const PROBE = 0.02;
const TIP = 0.12;
const CONTACT_STEP = 0.02;
const CONTACT_TOP = 1.2;

const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
const unit = (v) => {
  const length = Math.hypot(...v) || 1;
  return v.map((value) => value / length);
};
const centerOf = (points) => [0, 1, 2].map((i) => points.reduce((sum, p) => sum + p[i], 0) / points.length);

export default {
  hullDent(hull, side, s, k) {
    let depth = 0;
    for (const dent of hull.dents) {
      if (dent.side !== side) continue;
      const r2 = ((s - dent.at) / dent.length) ** 2 + ((k - dent.k) / dent.height) ** 2;
      if (r2 < 1) depth += dent.depth * (1 - r2) ** 2;
    }
    return depth;
  },

  hullFoul(hull, tint, k) {
    const cfg = hull.fouling;
    if (k < cfg.line) return [mix(tint, cfg.tint, cfg.mix), cfg.moss];
    if (k < cfg.line + cfg.salt) return [mix(tint, cfg.saltTint, cfg.saltMix), 0];
    return [tint, 0];
  },

  hullBarnacles(plan, hull, side, lo, hi, segments) {
    const { rng } = plan;
    const cfg = hull.fouling.barnacles;
    const paint = this.hullPaint(plan, cfg.tint, cfg.shadeSpread, 0, 0);
    for (const [s0, s1] of segments) {
      const mid = (s0 + s1) / 2;
      const width = Math.hypot(...[0, 1, 2].map((i) => this.hullSurface(plan, hull, side, mid, hi, 0)[i] - this.hullSurface(plan, hull, side, mid, lo, 0)[i]));
      const clusters = Math.floor((s1 - s0) * hull.length * width * cfg.density + rng());
      for (let n = 0; n < clusters; n++) {
        const s = between(rng, [s0, s1]);
        const k = between(rng, [lo, hi]);
        const count = 1 + Math.floor(rng() * cfg.cluster);
        for (let j = 0; j < count; j++) {
          const q = Math.min(s1, Math.max(s0, s + (rng() - 0.5) * cfg.spread / hull.length));
          const kk = Math.min(hi, Math.max(lo, k + (rng() - 0.5) * cfg.spread * (hi - lo) / Math.max(width, 0.05)));
          const radius = between(rng, cfg.radius);
          const base = this.hullSurface(plan, hull, side, q, kk, radius * 0.2);
          const tip = this.hullSurface(plan, hull, side, q, kk, -radius * cfg.height);
          pushCylinder(plan.painted, ORIGIN, base, tip, radius, paint, { sides: cfg.sides, taper: cfg.taper, segments: 1 });
        }
      }
    }
  },

  hullSpikes(plan, hull, points, toward, paint, uv) {
    const { rng } = plan;
    const cfg = hull.splinters;
    const [p0, p1, p2, p3] = points;
    for (let i = 0; i < cfg.count; i++) {
      const [t0, t1] = [i / cfg.count, (i + 1) / cfg.count];
      const strip = [mix(p0, p1, t0), mix(p0, p1, t1), mix(p3, p2, t1), mix(p3, p2, t0)];
      const center = centerOf(strip);
      const length = between(rng, cfg.length);
      const tip = strip.map((p) => p.map((v, axis) => center[axis] + (v - center[axis]) * TIP + toward[axis] * length));
      pushSweep(plan.planks, [{ points: strip, along: 0 }, { points: tip, along: length }], paint, uv);
    }
  },

  hullSplinterAt(plan, hull, near, far, paint, uv) {
    if (plan.rng() > hull.splinters.chance) return;
    const toward = unit([0, 1, 2].map((i) => centerOf(far)[i] - centerOf(near)[i]));
    this.hullSpikes(plan, hull, near, toward, paint, uv);
  },

  hullBeamEnd(plan, hull, cfg, a, top, c, dir, [thick, height]) {
    const w = thick / 2;
    const end = (cc) => [[-w, top], [w, top], [w, top - height], [-w, top - height]].map(([da, h]) => plan.hullFrame(a + da, h, cc));
    this.hullSplinterAt(plan, hull, end(c), end(c + dir * PROBE), this.hullPaint(plan, cfg.tint, cfg.shadeSpread), this.hullUv(plan, hull.planks));
  },

  hullCrossBeam(plan, hull, cfg, a, top, h, half) {
    const breach = hull.breach;
    const s = this.hullS(hull, a);
    if (!this.hullBreached(hull, breach.side, s, this.hullKAt(hull, s, h), 1)) {
      this.hullBox(plan, hull, cfg, a, top, -half, half, [cfg.beam, cfg.beam]);
      return;
    }
    const end = breach.side * (half - breach.beamCut);
    this.hullBox(plan, hull, cfg, a, top, Math.min(-breach.side * half, end), Math.max(-breach.side * half, end), [cfg.beam, cfg.beam]);
    this.hullBeamEnd(plan, hull, cfg, a, top, end, breach.side, [cfg.beam, cfg.beam]);
  },

  hullSandSheet(plan, hull, cols, rows, pointAt) {
    const { tile } = getDecoration(hull.sand.surface).surface;
    const buffer = createBuffer();
    pushSheet(buffer, cols, rows, pointAt, () => SURFACE_VERTEX_TINT);
    const [i0, i1, i2] = buffer.indices.slice(0, 3).map((i) => buffer.positions.slice(i * 3, i * 3 + 3));
    const e1 = [0, 1, 2].map((i) => i0[i] - i1[i]);
    const e2 = [0, 1, 2].map((i) => i2[i] - i1[i]);
    if (e1[2] * e2[0] - e1[0] * e2[2] < 0) {
      for (let i = 0; i < buffer.indices.length; i += 3) [buffer.indices[i + 1], buffer.indices[i + 2]] = [buffer.indices[i + 2], buffer.indices[i + 1]];
    }
    for (let i = 0; i < buffer.positions.length / 3; i++) {
      const world = Vector3.TransformCoordinates(Vector3.FromArray(buffer.positions, i * 3), plan.world);
      buffer.uvs[i * 2] = world.x / tile;
      buffer.uvs[i * 2 + 1] = world.z / tile;
    }
    plan.sheets.push({ suffix: `sand${plan.sheets.length}`, buffer, material: this.groundMaterial(hull.sand.surface), part: plan.layer });
  },

  hullContact(plan, hull, side, s) {
    for (let k = 0; k <= CONTACT_TOP; k += CONTACT_STEP) {
      const point = this.hullSurface(plan, hull, side, s, k, 0);
      if (point[1] > plan.groundAt(point[0], point[2])) {
        if (k === 0) return null;
        const [, h] = this.hullSection(hull, s, k);
        const axis = plan.hullFrame(this.hullA(hull, s), h, 0);
        return { point, out: unit([point[0] - axis[0], 0, point[2] - axis[2]]) };
      }
    }
    return null;
  },

  hullSand(plan, hull, piece) {
    const cfg = hull.sand;
    const level = Number.isFinite(plan.seaLevel) ? plan.seaLevel - plan.top : -Infinity;
    const drift = cfg.drift;
    const steps = Math.ceil(((piece.to - piece.from) * hull.length) / drift.step);
    for (const side of SIDES) {
      let strip = [];
      const flushStrip = () => {
        if (strip.length > 1) {
          const columns = strip.map((column, index) => {
            const edge = Math.min(index, strip.length - 1 - index) / drift.taper;
            return { ...column, height: column.height * smoothstep(0, 1, edge) };
          });
          this.hullSandSheet(plan, hull, columns.length - 1, drift.rows, (u, v) => {
            const column = columns[Math.round(u * (columns.length - 1))];
            const d = drift.inside + (drift.width - drift.inside) * v;
            const x = column.point[0] + column.out[0] * d;
            const z = column.point[2] + column.out[2] * d;
            const fall = Math.max(0, 1 - Math.max(0, d) / drift.width);
            return [x, plan.groundAt(x, z) + column.height * fall ** drift.sharp - drift.bury * (1 - fall), z];
          });
        }
        strip = [];
      };
      for (let i = 0; i <= steps; i++) {
        const s = piece.from + ((piece.to - piece.from) * i) / steps;
        const contact = s <= drift.to ? this.hullContact(plan, hull, side, s) : null;
        const ground = contact ? plan.groundAt(contact.point[0], contact.point[2]) : -Infinity;
        if (!contact || ground < level + drift.dry) {
          flushStrip();
          continue;
        }
        const breach = hull.breach;
        if (side === breach.side && Math.abs(s - breach.at) < breach.passage * cfg.path) {
          flushStrip();
          continue;
        }
        const swell = 1 + drift.swell * Math.sin(s * hull.length * drift.wave + side * 1.7);
        const push = side === breach.side ? Math.max(0, 1 - ((s - breach.at) / (breach.length * drift.breachReach)) ** 2) : 0;
        const dry = smoothstep(level + drift.dry, level + drift.dry + drift.fade, ground);
        strip.push({ ...contact, height: drift.height * swell * dry * (1 + push * drift.breachBoost) });
      }
      flushStrip();
    }
    if (piece.main) this.hullSandInside(plan, hull);
  },

  hullSandInside(plan, hull) {
    const cfg = hull.sand.inside;
    const breach = hull.breach;
    const floor = hull.hold.height;
    const gap = breach.passage * hull.sand.path;
    const reach = breach.length * cfg.reach;
    for (const [from, to] of [[breach.at - reach, breach.at - gap], [breach.at + gap, breach.at + reach]]) {
      this.hullSandSheet(plan, hull, cfg.cols, cfg.rows, (u, v) => {
        const s = from + (to - from) * u;
        const along = Math.sin(Math.PI * u);
        const wall = this.hullInnerHalf(hull, s, floor + cfg.bury) + hull.ribs.depth + hull.planks.thickness + cfg.lip * along;
        const c = breach.side * (wall - cfg.depth * v);
        const heap = along * (1 - v) ** cfg.slope;
        return plan.hullFrame(this.hullA(hull, s), floor + cfg.height * heap - cfg.bury * (1 - heap), c);
      });
    }
  },
};
