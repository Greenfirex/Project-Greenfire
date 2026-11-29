// Část staveb: stopy stáří a nárazu na lodním vraku — promáčknutý trup kolem díry, porost a lastury pod starou čárou ponoru,
// solný pruh nad ní, roztříštěné konce zlomených prken, žeber a trámů.
// Patří k BuildingSystem (sdílí jeho this), tvar trupu je v buildingHull.js.
import { pushSweep, pushCylinder } from '../../utils/buildingGeometry.js';
import { between } from './buildingHull.js';

const ORIGIN = { x: 0, y: 0, z: 0 };
const PROBE = 0.02;
const TIP = 0.12;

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
};
