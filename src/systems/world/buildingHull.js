// Část staveb: lodní vrak — trup z prken na žebrech s tmavým pásem, kýl s přídí, podpalubí s podlahou
// a díra v boku pod palubou, kudy se dá vejít dovnitř; nad zadní polovinou podpalubí je dělová paluba. Loď je přelomená: hlavní kus leží nakloněný na mělčině,
// odlomená záď stojí kus dál ve vodě. Paluba je v buildingHullDeck.js, okna, střílny a pláž v buildingHullTrim.js.
// Patří k BuildingSystem (sdílí jeho this).
import { pushSweep } from '../../utils/buildingGeometry.js';
import { smoothstep } from '../../utils/noise.js';
import { createRng, seedFor } from '../../utils/rng.js';

const HALF_PI = Math.PI / 2;
const SIDES = [-1, 1];
const GIRTH_SAMPLES = 120;
const SHEER_LOW = 0.45;
const BOW_FULLNESS = 0.55;
const FOREFOOT_TOP = 0.85;
const PLANK_END = 0.985;
const JAG_STEP = 2.4;
const SPRUNG_REACH = 1.2;
const RIB_FROM = 0.02;
const RIB_TO = 0.95;
const RIB_STEPS = 8;
const STEM_STEPS = 4;
const FLOOR_MARGIN = 0.05;
const WALL_STEP = 0.6;
const WALL_KS = [0.6, 0.8, 1];
const WAIST_HEIGHT = 0.9;
const WAIST_K_STEP = 0.05;
const WALL_BOTTOM = -50;
const BLOCK_HALF = 0.08;
const KNEE = 0.3;
const HOLD_REACH = 0.8;
export const EDGE_BELOW = 0.3;
const HOLE_COVER = 0.4;
const STEM_MARKS = [0.97, 0.985, 0.993, 0.998];

export const between = (rng, [low, high]) => low + rng() * (high - low);

export default {
  buildHull(plan, hull) {
    plan.hull = hull;
    const strakes = this.hullStrakes(hull);
    const cut = hull.break;
    const main = { from: cut.at, to: 1, main: true };
    const stern = { from: 0, to: cut.at - cut.gap, main: false };
    main.frame = this.hullMainFrame(plan, hull);
    stern.frame = this.hullSternFrame(plan, hull, stern);
    const base = Math.floor(plan.rng() * 4294967296);
    for (const [index, piece] of [main, stern].entries()) {
      const part = (label, side = 0) => {
        plan.rng = createRng(seedFor(base, label, index, side));
      };
      plan.hullFrame = piece.frame;
      this.useLayer(plan, 'lower');
      part('keel');
      this.hullKeel(plan, hull, piece);
      part('transom');
      if (piece.from === 0) this.hullTransom(plan, hull, strakes);
      part('hold');
      this.hullHold(plan, hull, piece);
      plan.hullHoles = this.hullHoles(hull, piece);
      for (const side of SIDES) {
        plan.hullSide = piece.main ? { side: side > 0 ? 'hullPlus' : 'hullMinus', alongX: true, at: 0, outward: side } : null;
        part('planks', side);
        this.hullPlanking(plan, hull, piece, side, strakes);
        part('ribs', side);
        this.hullRibs(plan, hull, piece, side, strakes);
        part('ceiling', side);
        this.hullCeiling(plan, hull, piece, side, strakes);
        this.hullSidePart(plan, hull, 2);
        part('wale', side);
        this.hullWale(plan, hull, piece, side);
        part('rail', side);
        this.hullRail(plan, hull, piece, side);
        part('gunports', side);
        this.hullGunports(plan, hull, piece, side);
      }
      plan.hullSide = null;
      this.useLayer(plan, piece.main ? 'roof' : 'lower');
      part('deck');
      this.hullDeck(plan, hull, piece);
      part('castles');
      this.hullCastles(plan, hull, piece);
      part('dress');
      if (piece.main) this.hullTopside(plan, hull);
      else this.hullSternDress(plan, hull);
      this.useLayer(plan, 'lower');
      if (piece.main) {
        part('gunDeck');
        this.hullGunDeck(plan, hull, piece);
        part('holdNet');
        this.hullHoldNet(plan, hull);
        part('shot');
        this.hullShotStore(plan, hull, piece);
      }
      part('sand');
      this.hullSand(plan, hull, piece);
      part('walls');
      this.hullWalls(plan, hull, piece);
      part('rocks');
      this.hullRocks(plan, hull, piece);
    }
    plan.rng = createRng(seedFor(base, 'beach', 0, 0));
    plan.hullFrame = main.frame;
    const clear = hull.clear;
    plan.keepClear.push({ x0: this.hullA(hull, 1) - clear.ahead, x1: this.hullA(hull, 0) + hull.stern.drift + clear.behind, z0: -hull.beam - clear.side, z1: hull.beam + clear.side });
    this.hullBeach(plan, hull);
  },

  hullPortSpan(hull, s) {
    const deck = this.hullDeckHeight(hull, s);
    return [deck - hull.gunports.below - hull.gunports.size, deck - hull.gunports.below];
  },

  hullPortSpots(hull, piece, side) {
    return hull.gunports.at.filter((s) => s >= piece.from + 0.02 && s <= piece.to - 0.02
      && !this.hullBreached(hull, side, s, this.hullKAt(hull, s, this.hullPortSpan(hull, s)[0]), 1.3));
  },

  hullHoles(hull, piece) {
    const holes = [];
    const add = (side, s, [h0, h1], width) => holes.push({
      side, s0: s - width / 2 / hull.length, s1: s + width / 2 / hull.length, k0: this.hullKAt(hull, s, h0), k1: this.hullKAt(hull, s, h1),
    });
    const quarter = hull.sternDress.quarter;
    const deck = this.hullDeckHeight(hull, 0);
    for (const side of SIDES) {
      for (const s of this.hullPortSpots(hull, piece, side)) add(side, s, this.hullPortSpan(hull, s), hull.gunports.size);
      if (piece.from === 0) for (const s of quarter.at) add(side, s, quarter.height.map((h) => deck + h), quarter.width);
    }
    return holes;
  },

  hullSternWindows(hull) {
    const win = hull.sternDress.windows;
    const deck = this.hullDeckHeight(hull, 0);
    const spread = this.hullBeam(hull, 0) * win.spread;
    const [k0, k1] = win.height.map((h) => this.hullKAt(hull, 0, deck + h));
    return Array.from({ length: win.count }, (_, i) => {
      const c = -spread + (2 * spread * (i + 0.5)) / win.count;
      return { c, c0: c - win.width / 2, c1: c + win.width / 2, k0, k1 };
    });
  },

  hullCovers(lo, hi, hole) {
    return Math.min(hi, hole.k1) - Math.max(lo, hole.k0) > (hi - lo) * HOLE_COVER;
  },

  hullSidePart(plan, hull, k) {
    if (plan.hullSide && k > hull.insideCut) this.useWallTop(plan, plan.hullSide);
    else this.usePart(plan, plan.layer);
  },

  hullTransform({ x, y, z, from, pitch, roll, yaw }) {
    const [cp, sp, cr, sr, cy, sy] = [Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll), Math.cos(yaw), Math.sin(yaw)];
    return (a, h, c) => {
      const da = a - from;
      const lift = h * cr - c * sr;
      const across = h * sr + c * cr;
      const along = da * cp - lift * sp;
      return [x + along * cy - across * sy, y + da * sp + lift * cp, z + along * sy + across * cy];
    };
  },

  hullMainFrame(plan, hull) {
    const rest = this.hullA(hull, hull.forefoot);
    return this.hullTransform({ x: rest, y: plan.groundAt(rest, 0) - hull.sink, z: 0, from: rest, pitch: hull.pitch, roll: hull.roll, yaw: 0 });
  },

  hullSternFrame(plan, hull, piece) {
    const cfg = hull.stern;
    const from = this.hullA(hull, piece.to);
    const x = from + cfg.drift;
    return this.hullTransform({ x, y: plan.groundAt(x, cfg.offset) - cfg.sink, z: cfg.offset, from, pitch: cfg.pitch, roll: cfg.roll, yaw: cfg.yaw });
  },

  hullSpan(plan, piece) {
    const jag = plan.rng() * plan.hull.break.ragged;
    return [piece.from + (piece.from > 0 ? jag : 0), piece.to - (piece.to < 1 ? jag : 0)];
  },

  hullA(hull, s) {
    return hull.length / 2 - s * hull.length;
  },

  hullS(hull, a) {
    return (hull.length / 2 - a) / hull.length;
  },

  hullBeam(hull, s) {
    if (s <= hull.widest) return hull.beam * (hull.transom + (1 - hull.transom) * Math.sin((HALF_PI * s) / hull.widest));
    const t = (s - hull.widest) / (1 - hull.widest);
    return hull.beam * Math.pow(Math.max(0, 1 - Math.pow(t, hull.entry)), BOW_FULLNESS);
  },

  hullDeckHeight(hull, s) {
    const [stern, bow] = hull.sheer;
    const t = s < SHEER_LOW ? (SHEER_LOW - s) / SHEER_LOW : (s - SHEER_LOW) / (1 - SHEER_LOW);
    return hull.depth + (s < SHEER_LOW ? stern : bow) * t * t;
  },

  hullCastleRise(hull, s) {
    let rise = 0;
    for (const castle of hull.castles) {
      rise = Math.max(rise, castle.rise * smoothstep(castle.from - castle.ramp, castle.from, s) * (1 - smoothstep(castle.to, castle.to + castle.ramp, s)));
    }
    return rise;
  },

  hullBottom(hull, s) {
    if (s <= hull.forefoot) return 0;
    const t = (s - hull.forefoot) / (1 - hull.forefoot);
    return this.hullDeckHeight(hull, 1) * FOREFOOT_TOP * Math.pow(t, 2.2);
  },

  hullSection(hull, s, k) {
    const deck = this.hullDeckHeight(hull, s);
    const beam = this.hullBeam(hull, s);
    if (k > 1) return [beam, deck + (k - 1) * (hull.bulwark + this.hullCastleRise(hull, s))];
    const bottom = this.hullBottom(hull, s);
    return [beam * Math.pow(Math.sin(k * HALF_PI), hull.bilge), bottom + k * (deck - bottom)];
  },

  hullNormal(hull, s, k) {
    const [w0, h0] = this.hullSection(hull, s, Math.max(0, k - 0.01));
    const [w1, h1] = this.hullSection(hull, s, k + 0.01);
    const length = Math.hypot(w1 - w0, h1 - h0) || 1;
    return [(h1 - h0) / length, -(w1 - w0) / length];
  },

  hullSurface(plan, hull, side, s, k, inward, along = 0) {
    const [w, h] = this.hullSection(hull, s, k);
    const [nw, nh] = this.hullNormal(hull, s, k);
    const deep = inward + this.hullDent(hull, side, s, k);
    return plan.hullFrame(this.hullA(hull, s) + along, h - nh * deep, side * Math.max(0, w - nw * deep));
  },

  hullInnerHalf(hull, s, h) {
    const bottom = this.hullBottom(hull, s);
    const deck = this.hullDeckHeight(hull, s);
    if (h <= bottom + FLOOR_MARGIN || h >= deck) return 0;
    const k = (h - bottom) / (deck - bottom);
    const w = this.hullBeam(hull, s) * Math.pow(Math.sin(k * HALF_PI), hull.bilge);
    return Math.max(0, w - hull.planks.thickness - hull.ribs.depth - FLOOR_MARGIN);
  },

  hullStrakes(hull) {
    const cfg = hull.planks;
    const girth = [0];
    let prev = this.hullSection(hull, hull.widest, 0);
    for (let i = 1; i <= GIRTH_SAMPLES; i++) {
      const point = this.hullSection(hull, hull.widest, i / GIRTH_SAMPLES);
      girth.push(girth[i - 1] + Math.hypot(point[0] - prev[0], point[1] - prev[1]));
      prev = point;
    }
    const total = girth[GIRTH_SAMPLES];
    const bounds = [0];
    let j = 0;
    for (let n = 1; n < cfg.strakes; n++) {
      const want = (total * n) / cfg.strakes;
      while (girth[j + 1] < want) j++;
      bounds.push((j + (want - girth[j]) / (girth[j + 1] - girth[j])) / GIRTH_SAMPLES);
    }
    bounds.push(1);
    for (let n = 1; n <= cfg.bulwarkStrakes; n++) bounds.push(1 + n / cfg.bulwarkStrakes);
    return bounds.slice(1).map((hi, i) => ({ lo: bounds[i], hi, high: hi > cfg.highFrom }));
  },

  hullPaint(plan, tint, spread, extra = 0, weather = plan.hull.weather) {
    const hull = plan.hull;
    const shade = 1 + (plan.rng() - 0.5) * spread;
    const color = tint.map((value) => value * shade);
    const wetLine = Number.isFinite(plan.seaLevel) ? plan.seaLevel - plan.top + hull.wet.above : null;
    return (x, y, z, up) => {
      const wet = wetLine === null ? 0 : 1 - smoothstep(wetLine - hull.wet.blend, wetLine + hull.wet.blend, y);
      return plan.paint(color, x, y - plan.groundAt(x, z), z, up, extra + wet * hull.wet.moss, weather);
    };
  },

  hullUv(plan, cfg) {
    const slot = Math.floor(plan.rng() * cfg.texturePlanks);
    const shift = plan.rng();
    return (face, across, along) => [(slot + 0.08 + 0.84 * across) / cfg.texturePlanks, along / cfg.tile + shift];
  },

  hullBreached(hull, side, s, k, ragged) {
    const breach = hull.breach;
    if (side !== breach.side) return false;
    const middle = (breach.low + breach.high) / 2;
    const half = (breach.high - breach.low) / 2;
    return ((s - breach.at) / breach.length) ** 2 + ((k - middle) / half) ** 2 < ragged;
  },

  hullKAt(hull, s, h) {
    const deck = this.hullDeckHeight(hull, s);
    if (h > deck) return 1 + (h - deck) / (hull.bulwark + this.hullCastleRise(hull, s));
    const bottom = this.hullBottom(hull, s);
    return (h - bottom) / (deck - bottom);
  },

  hullPlanking(plan, hull, piece, side, strakes) {
    const { rng } = plan;
    const cfg = hull.planks;
    const shortest = (cfg.pieceMin * 0.3) / hull.length;
    for (const [index, strake] of strakes.entries()) {
      const ragged = this.hullJag(hull, index);
      const [from, to] = this.hullSpan(plan, piece);
      const end = to;
      let s = from;
      let length = between(rng, [cfg.pieceMin * 0.3, cfg.pieceMax]) / hull.length;
      while (s < end - 1e-6) {
        const start = s;
        let stop = Math.min(end, s + length);
        if (end - stop < shortest) stop = end;
        s = stop;
        length = between(rng, [cfg.pieceMin, cfg.pieceMax]) / hull.length;
        if (rng() < (strake.high ? cfg.missingHigh : cfg.missing)) continue;
        this.hullSidePart(plan, hull, strake.lo + 1e-6);
        const splinterAt = start === from && piece.from > 0 ? start : stop === end && piece.to < 1 ? stop : null;
        this.hullPlankRun(plan, hull, side, strake, start, stop, ragged, { splinterAt });
      }
    }
  },

  hullCeiling(plan, hull, piece, side, strakes) {
    const { rng } = plan;
    const cfg = hull.ceiling;
    const pieces = hull.planks;
    const out = -(pieces.thickness + hull.ribs.depth);
    for (const [index, strake] of strakes.entries()) {
      if (strake.hi > 1 + 1e-6) continue;
      const ragged = this.hullJag(hull, index) * cfg.torn;
      const [from, to] = this.hullSpan(plan, piece);
      let s = from + (rng() * pieces.pieceMin) / hull.length;
      while (s < to - 1e-6) {
        const start = s;
        s = Math.min(to, s + between(rng, [pieces.pieceMin, pieces.pieceMax]) / hull.length);
        if (rng() < cfg.missing) continue;
        this.hullSidePart(plan, hull, strake.lo + 1e-6);
        this.hullPlankRun(plan, hull, side, strake, start, s, ragged, { out, thickness: cfg.thickness, tint: cfg.tint, spring: -1 });
      }
    }
  },

  hullPlankRun(plan, hull, side, strake, from, to, ragged, options = {}) {
    const { rng } = plan;
    const cfg = hull.planks;
    const steps = Math.max(1, Math.ceil(((to - from) * hull.length) / hull.step));
    const cut = hull.break;
    let sprung = null;
    if (options.splinterAt != null && rng() < cut.splinter) sprung = { end: options.splinterAt, out: cut.splinterOut * (0.4 + rng() * 0.6) };
    else if (rng() < cfg.sprung) sprung = { end: rng() < 0.5 ? from : to, out: cfg.sprungOut * (0.5 + rng() * 0.5) };
    const { lo, hi } = strake;
    const thickness = options.thickness || cfg.thickness;
    const lift = options.out || 0;
    const outer = lift >= 0;
    const [tint, growth] = outer ? this.hullFoul(hull, options.tint || cfg.tint, (lo + hi) / 2) : [options.tint || cfg.tint, 0];
    const paint = this.hullPaint(plan, tint, cfg.shadeSpread, growth);
    const uv = this.hullUv(plan, cfg);
    const ring = (s) => {
      const out = lift + (sprung ? (options.spring || 1) * sprung.out * Math.max(0, 1 - (Math.abs(s - sprung.end) * hull.length) / SPRUNG_REACH) ** 2 : 0);
      const points = [[lo, -out], [hi, -out], [hi, thickness - out], [lo, thickness - out]]
        .map(([k, inward]) => this.hullSurface(plan, hull, side, s, k, inward));
      return { points, along: s * hull.length };
    };
    let run = [];
    const kept = [];
    const flush = () => {
      if (run.length > 1) {
        pushSweep(plan.planks, run, paint, uv);
        kept.push([run[0].along / hull.length, run[run.length - 1].along / hull.length]);
      }
      run = [];
    };
    const splinter = (s, dir) => this.hullSplinterAt(plan, hull, ring(s).points, ring(s + dir * 0.01).points, paint, uv);
    let torn = false;
    const holes = (plan.hullHoles || []).filter((hole) => hole.side === side && hole.s1 > from && hole.s0 < to && this.hullCovers(lo, hi, hole));
    const add = (s0, s1) => {
      if (!run.length) {
        run.push(ring(s0));
        if (torn) splinter(s0, -1);
      }
      torn = false;
      run.push(ring(s1));
    };
    const marks = [...Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps), ...STEM_MARKS.filter((s) => s > from && s < to)].sort((p, q) => p - q);
    for (let i = 0; i < marks.length - 1; i++) {
      const [s0, s1] = [marks[i], marks[i + 1]];
      if (this.hullBreached(hull, side, (s0 + s1) / 2, (lo + hi) / 2, ragged)) {
        if (run.length) splinter(s0, 1);
        flush();
        torn = true;
        continue;
      }
      let cursor = s0;
      for (const hole of holes) {
        if (hole.s1 <= cursor || hole.s0 >= s1) continue;
        if (hole.s0 > cursor) add(cursor, hole.s0);
        flush();
        cursor = hole.s1;
      }
      if (cursor < s1) add(cursor, s1);
    }
    flush();
    const end = options.splinterAt;
    if (end != null && !this.hullBreached(hull, side, end, (lo + hi) / 2, ragged)) splinter(end, end === from ? -1 : 1);
    if (outer && !sprung && (lo + hi) / 2 < hull.fouling.line) this.hullBarnacles(plan, hull, side, lo, hi, kept);
  },

  hullWale(plan, hull, piece, side) {
    const wale = hull.wale;
    const [from, to] = this.hullSpan(plan, piece);
    this.hullPlankRun(plan, hull, side, { lo: wale.k[0], hi: wale.k[1] }, from, to, 1, { out: wale.out, thickness: wale.thickness, tint: wale.tint });
  },

  hullJag(hull, index) {
    return 1 + hull.breach.ragged * Math.sin(index * JAG_STEP);
  },

  hullRibs(plan, hull, piece, side, strakes) {
    const { rng } = plan;
    const cfg = hull.ribs;
    const reach = cfg.width / 2 / hull.length;
    const count = Math.floor(((RIB_TO - RIB_FROM) * hull.length) / cfg.spacing);
    for (let i = 0; i <= count; i++) {
      const s = RIB_FROM + (i * cfg.spacing) / hull.length;
      if (s < piece.from || s > piece.to) continue;
      const top = rng() < cfg.broken ? between(rng, cfg.brokenAt) : 2;
      const torn = strakes.filter((strake, index) => this.hullBreached(hull, side, s, (strake.lo + strake.hi) / 2, this.hullJag(hull, index)));
      const gaps = (plan.hullHoles || []).filter((hole) => hole.side === side && hole.s0 - reach < s && hole.s1 + reach > s).map((hole) => [hole.k0, hole.k1]);
      const tear = torn.length ? [torn[0].lo, torn[torn.length - 1].hi] : null;
      if (tear) gaps.push(tear);
      let spans = [[0, top]];
      for (const [g0, g1] of gaps) spans = spans.flatMap(([lo, hi]) => (g1 <= lo || g0 >= hi ? [[lo, hi]] : [[lo, g0], [g1, hi]].filter(([p, q]) => q - p > 0.02)));
      for (const [lo, hi] of spans) {
        const rough = [Boolean(tear) && lo === tear[1], (hi === top && top < 2) || (Boolean(tear) && hi === tear[0])];
        this.hullRib(plan, hull, side, s, lo, hi, rough);
      }
    }
  },

  hullRib(plan, hull, side, s, from, top, [roughFrom, roughTop] = [false, false]) {
    const cfg = hull.ribs;
    const inset = hull.planks.thickness;
    const half = cfg.width / 2;
    const paint = this.hullPaint(plan, cfg.tint, cfg.shadeSpread);
    const uv = this.hullUv(plan, hull.planks);
    const cut = plan.hullSide ? hull.insideCut : Infinity;
    const spans = from < cut && top > cut ? [[from, cut], [cut, top]] : [[from, top]];
    for (const [lo, hi] of spans) {
      this.hullSidePart(plan, hull, (lo + hi) / 2);
      const steps = Math.max(2, Math.ceil((hi - lo) * RIB_STEPS));
      const rings = [];
      for (let i = 0; i <= steps; i++) {
        const k = lo + ((hi - lo) * i) / steps;
        const at = (along, inward) => this.hullSurface(plan, hull, side, s, k, inward, along);
        rings.push({ points: [at(-half, inset), at(half, inset), at(half, inset + cfg.depth), at(-half, inset + cfg.depth)], along: k * hull.depth });
      }
      pushSweep(plan.planks, rings, paint, uv);
      if (roughFrom && lo === from) this.hullSplinterAt(plan, hull, rings[0].points, rings[1].points.map((p, i) => p.map((v, axis) => 2 * rings[0].points[i][axis] - v)), paint, uv);
      if (roughTop && hi === top) this.hullSplinterAt(plan, hull, rings[rings.length - 1].points, rings[rings.length - 2].points.map((p, i) => p.map((v, axis) => 2 * rings[rings.length - 1].points[i][axis] - v)), paint, uv);
    }
  },

  hullTimber(plan, hull, cfg, profile, halfWidth) {
    if (profile.length < 2) return;
    const paint = this.hullPaint(plan, cfg.tint, cfg.shadeSpread);
    const uv = this.hullUv(plan, hull.planks);
    let along = 0;
    const rings = profile.map(([a, h], i) => {
      const [pa, ph] = profile[Math.max(0, i - 1)];
      const [na, nh] = profile[Math.min(profile.length - 1, i + 1)];
      const length = Math.hypot(na - pa, nh - ph) || 1;
      const [oa, oh] = [-(nh - ph) / length, (na - pa) / length];
      if (i > 0) along += Math.hypot(a - pa, h - ph);
      const at = (out, c) => plan.hullFrame(a + oa * out, h + oh * out, c);
      return { points: [at(cfg.below, -halfWidth), at(cfg.below, halfWidth), at(-cfg.above, halfWidth), at(-cfg.above, -halfWidth)], along };
    });
    pushSweep(plan.planks, rings, paint, uv);
  },

  hullKeel(plan, hull, piece) {
    const cfg = hull.keel;
    const [from, to] = this.hullSpan(plan, piece);
    const steps = Math.max(1, Math.ceil(((to - from) * hull.length) / hull.step));
    const profile = Array.from({ length: steps + 1 }, (_, i) => {
      const s = from + ((to - from) * i) / steps;
      return [this.hullA(hull, s), this.hullBottom(hull, s)];
    });
    if (piece.to === 1) {
      const [bowA, bowH] = profile[profile.length - 1];
      const stemTop = this.hullDeckHeight(hull, 1) + this.hullCastleRise(hull, 1) + cfg.stemAbove;
      for (let i = 1; i <= STEM_STEPS; i++) profile.push([bowA, bowH + ((stemTop - bowH) * i) / STEM_STEPS]);
    }
    this.hullTimber(plan, hull, cfg, profile, cfg.width / 2);
    if (piece.from > 0) return;
    const sternA = this.hullA(hull, 0);
    const sternTop = this.hullDeckHeight(hull, 0) + this.hullCastleRise(hull, 0) + cfg.stemAbove;
    this.hullTimber(plan, hull, cfg, [[sternA, sternTop], [sternA, 0]], cfg.width / 2);
  },

  hullTransom(plan, hull, strakes) {
    const { rng } = plan;
    const cfg = hull.planks;
    const a = this.hullA(hull, 0);
    const windows = this.hullSternWindows(hull);
    for (const strake of strakes) {
      if (rng() < (strake.high ? cfg.missingHigh : cfg.transomMissing)) continue;
      const [wLo, hLo] = this.hullSection(hull, 0, strake.lo);
      const [wHi, hHi] = this.hullSection(hull, 0, strake.hi);
      const ring = (cLo, cHi) => ({
        points: [[a, hLo, cLo], [a, hHi, cHi], [a - cfg.thickness, hHi, cHi], [a - cfg.thickness, hLo, cLo]]
          .map(([pa, ph, pc]) => plan.hullFrame(pa, ph, pc)),
        along: (cLo + cHi) / 2,
      });
      const cuts = windows.filter((win) => this.hullCovers(strake.lo, strake.hi, win));
      const paint = this.hullPaint(plan, cfg.tint, cfg.shadeSpread);
      const uv = this.hullUv(plan, cfg);
      let start = ring(-wLo, -wHi);
      for (const win of cuts) {
        pushSweep(plan.planks, [start, ring(win.c0, win.c0)], paint, uv);
        start = ring(win.c1, win.c1);
      }
      pushSweep(plan.planks, [start, ring(wLo, wHi)], paint, uv);
    }
  },

  hullHold(plan, hull, piece) {
    const { rng } = plan;
    const cfg = hull.hold;
    const h = cfg.height;
    const steps = Math.ceil(((piece.to - piece.from) * hull.length) / hull.step);
    const samples = Array.from({ length: steps + 1 }, (_, i) => piece.from + ((piece.to - piece.from) * i) / steps);
    const halves = samples.map((s) => this.hullInnerHalf(hull, s, h));
    const widest = Math.max(...halves);
    const rows = Math.max(1, Math.floor((widest * 2) / cfg.plank));
    for (let r = 0; r < rows; r++) {
      const c = -widest + cfg.plank * (r + 0.5) + (widest * 2 - rows * cfg.plank) / 2;
      const inside = samples.filter((_, i) => halves[i] >= Math.abs(c) + cfg.plank / 2);
      if (inside.length < 2) continue;
      const [cutFrom, cutTo] = this.hullSpan(plan, piece);
      const from = Math.max(inside[0], cutFrom);
      const to = Math.min(inside[inside.length - 1], cutTo);
      let s = from;
      while (s < to - 1e-6) {
        const start = s;
        s = Math.min(to, s + between(rng, [cfg.pieceMin, cfg.pieceMax]) / hull.length);
        if (rng() < cfg.missing) continue;
        this.hullBoard(plan, hull, cfg, start, s, () => [h, c]);
      }
    }
    for (let a = this.hullA(hull, piece.from) - cfg.beamSpacing / 2; a > this.hullA(hull, piece.to); a -= cfg.beamSpacing) {
      const half = this.hullInnerHalf(hull, this.hullS(hull, a), h) + hull.ribs.depth;
      if (half > 0.2) this.hullCrossBeam(plan, hull, cfg, a, h - cfg.thickness, h, half);
    }
    if (piece.main) this.hullWalk(plan, hull, piece.from, piece.to, () => h);
  },

  hullBoard(plan, hull, cfg, from, to, at) {
    const steps = Math.max(1, Math.ceil(((to - from) * hull.length) / hull.step));
    const half = cfg.plank / 2 - cfg.gap;
    const rings = [];
    for (let i = 0; i <= steps; i++) {
      const s = from + ((to - from) * i) / steps;
      const a = this.hullA(hull, s);
      const [h, c] = at(s);
      rings.push({
        points: [[h, c - half], [h, c + half], [h - cfg.thickness, c + half], [h - cfg.thickness, c - half]].map(([ph, pc]) => plan.hullFrame(a, ph, pc)),
        along: s * hull.length,
      });
    }
    pushSweep(plan.planks, rings, this.hullPaint(plan, cfg.tint, cfg.shadeSpread), this.hullUv(plan, hull.planks));
  },

  hullBox(plan, hull, cfg, a, top, c0, c1, [thick, height], buffer = plan.planks) {
    const w = thick / 2;
    const end = (c) => ({
      points: [[-w, top], [w, top], [w, top - height], [-w, top - height]].map(([da, h]) => plan.hullFrame(a + da, h, c)),
      along: c,
    });
    pushSweep(buffer, [end(c0), end(c1)], this.hullPaint(plan, cfg.tint, cfg.shadeSpread, cfg.moss || 0), this.hullUv(plan, hull.planks));
  },

  hullRocks(plan, hull, piece) {
    if (!Number.isFinite(plan.seaLevel)) return;
    const level = plan.seaLevel - plan.top;
    const cfg = hull.rock;
    const to = Math.min(PLANK_END, piece.to);
    const cabin = hull.castles.find((castle) => castle.from === 0);
    for (let s = piece.from; s <= to; s += cfg.step / hull.length) {
      const dry = piece.main || (cabin && s < cabin.to);
      const ends = SIDES.map((side) => this.hullWaterline(plan, hull, side, s, level));
      if (!ends[0] || !ends[1]) continue;
      const [a, b] = ends;
      const count = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / cfg.step));
      for (let i = 0; i <= count; i++) this.addRock(plan, a[0] + ((b[0] - a[0]) * i) / count, a[2] + ((b[2] - a[2]) * i) / count, dry && i > 0 && i < count);
      this.addRockEdge(plan, a[0], a[2], a[0] - b[0], a[2] - b[2]);
      this.addRockEdge(plan, b[0], b[2], b[0] - a[0], b[2] - a[2]);
    }
  },

  hullWaterline(plan, hull, side, s, level) {
    let below = null;
    let above = false;
    for (let k = 0; k <= 2 + 1e-6; k += hull.rock.kStep) {
      const point = this.hullSurface(plan, hull, side, s, k, 0);
      if (point[1] < level) below = point;
      else above = true;
    }
    return above ? below : null;
  },

  hullWalk(plan, hull, from, to, heightAt, storey = null) {
    const [step, across] = hull.hold.walk;
    const high = this.hullA(hull, from);
    for (let a0 = this.hullA(hull, to); a0 < high - 1e-6; a0 += step) {
      const a1 = Math.min(high, a0 + step);
      const h = heightAt(this.hullS(hull, (a0 + a1) / 2));
      const half = Math.min(...[a0, a1].map((a) => this.hullInnerHalf(hull, this.hullS(hull, a), h)));
      if (half < across / 2) continue;
      const cells = Math.ceil((half * 2) / across);
      const width = (half * 2) / cells;
      for (let j = 0; j < cells; j++) this.hullRect(plan, [a0, a1], [-half + j * width, -half + (j + 1) * width], h, storey);
    }
  },

  hullRect(plan, [a0, a1], [c0, c1], h, storey = null) {
    const corners = [[a0, c0], [a1, c0], [a0, c1], [a1, c1]].map(([a, c]) => plan.hullFrame(a, h, c));
    const xs = corners.map((p) => p[0]);
    const zs = corners.map((p) => p[2]);
    const along = corners[1].map((v, i) => v - corners[0][i]);
    const across = corners[2].map((v, i) => v - corners[0][i]);
    const normal = [along[1] * across[2] - along[2] * across[1], along[2] * across[0] - along[0] * across[2], along[0] * across[1] - along[1] * across[0]];
    const rect = {
      x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs),
      y: corners.reduce((sum, p) => sum + p[1], 0) / 4,
      plane: [-normal[0] / normal[1], -normal[2] / normal[1]],
    };
    if (storey) rect.storey = storey;
    plan.walk.push(rect);
  },

  hullCrossBlock(plan, hull, s, [from, till], [h0, h1], { half = BLOCK_HALF, level = null } = {}) {
    const a = this.hullA(hull, s);
    const mid = level ?? (h0 === null ? h1 : (h0 + h1) / 2);
    const reach = this.hullInnerHalf(hull, s, mid + FLOOR_MARGIN) + hull.ribs.depth + FLOOR_MARGIN + half;
    const [c0, c1] = [Math.max(from, -reach), Math.min(till, reach)];
    if (c1 <= c0) return;
    const zs = [c0, c1].map((c) => plan.hullFrame(a, mid, c)[2]);
    plan.blocks.push({
      alongX: false,
      at: plan.hullFrame(a, mid, (c0 + c1) / 2)[0],
      from: Math.min(...zs),
      to: Math.max(...zs),
      bottom: h0 === null ? WALL_BOTTOM : plan.hullFrame(a, h0, 0)[1],
      top: plan.hullFrame(a, h1, 0)[1],
      half,
    });
  },

  hullWalls(plan, hull, piece) {
    const to = Math.min(PLANK_END, piece.to);
    const steps = Math.max(2, Math.ceil(((to - piece.from) * hull.length) / WALL_STEP));
    const lines = {};
    let top = -Infinity;
    for (const side of SIDES) {
      lines[side] = [];
      for (let i = 0; i <= steps; i++) {
        const s = piece.from + ((to - piece.from) * i) / steps;
        const points = WALL_KS.map((k) => this.hullSurface(plan, hull, side, s, k, hull.planks.thickness));
        lines[side].push({ s, x: points.reduce((sum, p) => sum + p[0], 0) / points.length, z: points.reduce((sum, p) => sum + p[2], 0) / points.length });
        top = Math.max(top, this.hullSurface(plan, hull, side, s, 2, 0)[1]);
      }
    }
    if (piece.main) plan.outline = [...lines[1], ...lines[-1].slice().reverse()].map((p) => [p.x, p.z]);
    const sea = Number.isFinite(plan.seaLevel) ? plan.seaLevel - plan.top : -Infinity;
    const body = Object.fromEntries(SIDES.map((side) => [side, lines[side].map(({ s }) => {
      const [axisX, , axisZ] = plan.hullFrame(this.hullA(hull, s), this.hullDeckHeight(hull, s) / 2, 0);
      let best = null;
      let far = -1;
      for (let k = 0; k <= 2 + 1e-6; k += WAIST_K_STEP) {
        const [x, y, z] = this.hullSurface(plan, hull, side, s, k, hull.planks.thickness);
        const ground = plan.groundAt(x, z);
        if (y < ground || y > Math.max(ground, sea) + WAIST_HEIGHT) continue;
        const reach = Math.hypot(x - axisX, z - axisZ);
        if (reach > far) [far, best] = [reach, { s, x, z }];
      }
      return best;
    })]));
    const block = (alongX, at, from, till, bottom = WALL_BOTTOM, high = top) => {
      if (Math.abs(till - from) < 1e-3) return;
      plan.blocks.push({ alongX, at, from: Math.min(from, till), to: Math.max(from, till), bottom, top: high, half: BLOCK_HALF });
    };
    const breach = hull.breach;
    const gap = [breach.at - breach.passage, breach.at + breach.passage];
    const toward = (p, q, s) => {
      const t = (s - p.s) / (q.s - p.s);
      const mix = (u, v) => (u === undefined ? undefined : u + (v - u) * t);
      return { s, x: mix(p.x, q.x), z: mix(p.z, q.z), bottom: mix(p.bottom, q.bottom), top: mix(p.top, q.top) };
    };
    const wall = (p, q) => {
      const bottom = Math.min(p.bottom ?? WALL_BOTTOM, q.bottom ?? WALL_BOTTOM);
      const high = Math.max(p.top ?? top, q.top ?? top);
      block(true, p.z, p.x, q.x, bottom, high);
      block(false, q.x, p.z, q.z, bottom, high);
    };
    const run = (line, till) => {
      for (const side of SIDES) {
        for (let i = 0; i < line[side].length - 1; i++) {
          const [p, q] = [line[side][i], line[side][i + 1]];
          if (!p || !q || (p.s + q.s) / 2 > till) continue;
          if (side !== breach.side || q.s <= gap[0] || p.s >= gap[1]) {
            wall(p, q);
            continue;
          }
          if (p.s < gap[0]) wall(p, toward(p, q, gap[0]));
          if (q.s > gap[1]) wall(toward(p, q, gap[1]), q);
        }
      }
    };
    run(body, to);
    if (piece.main) {
      const inner = (heightAt, below, above) => Object.fromEntries(SIDES.map((side) => [side, lines[side].map(({ s }) => {
        const a = this.hullA(hull, s);
        const h = heightAt(s);
        const c = this.hullInnerHalf(hull, s, h + FLOOR_MARGIN) + hull.ribs.depth + FLOOR_MARGIN;
        const [x, , z] = plan.hullFrame(a, h + KNEE, side * c);
        return { s, x, z, bottom: below === null ? WALL_BOTTOM : plan.hullFrame(a, h - below, 0)[1], top: plan.hullFrame(a, h + above, 0)[1] };
      })]));
      run(inner(() => hull.hold.height, null, HOLD_REACH), to);
      run(inner((s) => this.hullGunFloor(hull, s), EDGE_BELOW, hull.gunDeck.below), hull.gunDeck.to);
    }
    for (const end of [0, steps]) {
      const [near, far] = body[1][end] && body[-1][end] ? [body[-1][end], body[1][end]] : [lines[-1][end], lines[1][end]];
      block(false, far.x, near.z, far.z);
    }
  },
};
