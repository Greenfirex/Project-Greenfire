// Část staveb: paluba lodního vraku — prkna s menší propadlinou, zábradlí, nástavby na zádi a přídi
// se sloupkovým zábradlím a schůdky, dělová paluba v zadní polovině podpalubí s děly u střílen a rozbitými
// schůdky z podpalubí ke dveřím v přepážce, v přední polovině jen pahýly jejích trámů, stěžně až ke dnu s košem, lanovím a provazovými žebříky, ráhno s roztrhanou plachtou,
// čelen s lany a soškou, rumpál, mřížový poklop a děla na lafetách. Patří k BuildingSystem (sdílí jeho this),
// tvar trupu je v buildingHull.js.
import { createBuffer, pushSheet, pushSweep, pushCylinder } from '../../utils/buildingGeometry.js';
import { tornSailTexture } from '../../utils/pirateCloth.js';
import { between, EDGE_BELOW } from './buildingHull.js';

const SIDES = [-1, 1];
const ORIGIN = { x: 0, y: 0, z: 0 };
const RAIL_OUT = 0.02;
const SAIL_COLS = 10;
const SAIL_ROWS = 8;
const ROPE_SAG = 0.25;
const NEST_SIDES = 12;

const lerp = (p, q, t) => [0, 1, 2].map((i) => p[i] + (q[i] - p[i]) * t);

export default {
  hullRail(plan, hull, piece, side) {
    const { rng } = plan;
    const cfg = hull.rail;
    const [from, to] = this.hullSpan(plan, piece);
    const ragged = 1 + (rng() - 0.5) * 2 * hull.breach.ragged;
    let s = from;
    while (s < to - 1e-6) {
      const start = s;
      s = Math.min(to, s + between(rng, [cfg.pieceMin, cfg.pieceMax]) / hull.length);
      if (rng() < cfg.missing) continue;
      const steps = Math.max(1, Math.ceil(((s - start) * hull.length) / hull.step));
      const rings = [];
      for (let i = 0; i <= steps; i++) {
        const q = start + ((s - start) * i) / steps;
        if (this.hullBreached(hull, side, q, 2, ragged)) break;
        const [w, h] = this.hullSection(hull, q, 2);
        rings.push(this.hullRailRing(plan, hull, q, h, side * (w + RAIL_OUT), side * (w + RAIL_OUT - cfg.width), cfg.height));
      }
      if (rings.length > 1) pushSweep(plan.planks, rings, this.hullPaint(plan, cfg.tint, cfg.shadeSpread), this.hullUv(plan, hull.planks));
    }
  },

  hullRailRing(plan, hull, s, h, outer, inner, height) {
    const a = this.hullA(hull, s);
    return {
      points: [[h, outer], [h + height, outer], [h + height, inner], [h, inner]].map(([ph, pc]) => plan.hullFrame(a, ph, pc)),
      along: s * hull.length,
    };
  },

  hullPost(plan, hull, cfg, a, c, h0, h1, width, buffer = plan.planks) {
    const w = width / 2;
    const ring = (h) => ({ points: [[-w, -w], [w, -w], [w, w], [-w, w]].map(([da, dc]) => plan.hullFrame(a + da, h, c + dc)), along: h });
    pushSweep(buffer, [ring(h0), ring(h1)], this.hullPaint(plan, cfg.tint, cfg.shadeSpread), this.hullUv(plan, hull.planks));
  },

  hullDeckHole(hull, s, c, ragged, hole = hull.deck.hole) {
    const center = hull.breach.side * hole.center * hull.beam;
    return ((s - hole.at) / hole.length) ** 2 + ((c - center) / (hole.width * hull.beam)) ** 2 < ragged;
  },

  hullDeck(plan, hull, piece) {
    const { rng } = plan;
    const cfg = hull.deck;
    for (let a = this.hullA(hull, piece.from) - cfg.beamSpacing / 2; a > this.hullA(hull, Math.min(piece.to, 0.97)); a -= cfg.beamSpacing) {
      const s = this.hullS(hull, a);
      const half = this.hullBeam(hull, s) - hull.planks.thickness;
      const top = this.hullDeckHeight(hull, s) - cfg.thickness;
      if (rng() < cfg.missing) continue;
      if (!this.hullDeckHole(hull, s, hull.breach.side * cfg.hole.center * hull.beam, 1)) {
        this.hullBox(plan, hull, cfg, a, top, -half, half, [cfg.beam, cfg.beam]);
        continue;
      }
      const far = -hull.breach.side * half;
      if (rng() < cfg.hole.beamsKept) this.hullBox(plan, hull, cfg, a, top, far, -far * between(rng, [-0.2, 0.4]), [cfg.beam, cfg.beam]);
    }
    this.hullPlanked(plan, hull, piece, cfg, (s) => this.hullDeckHeight(hull, s), [piece.from, piece.to], cfg.hole);
  },

  hullPlanked(plan, hull, piece, cfg, heightAt, [lo, hi], gap) {
    const { rng } = plan;
    const rows = Math.floor((hull.beam * 2) / cfg.plank);
    const steps = Math.ceil(((hi - lo) * hull.length) / hull.step);
    const samples = Array.from({ length: steps + 1 }, (_, i) => lo + ((hi - lo) * i) / steps);
    const step = hull.step / hull.length;
    for (let r = 0; r < rows; r++) {
      const c = -hull.beam + cfg.plank * (r + 0.5);
      const inside = samples.filter((s) => this.hullBeam(hull, s) - hull.planks.thickness >= Math.abs(c) + cfg.plank / 2);
      if (inside.length < 2) continue;
      const ragged = 1 + (rng() - 0.5) * 2 * hull.breach.ragged;
      const [cutFrom, cutTo] = this.hullSpan(plan, piece);
      const to = Math.min(inside[inside.length - 1], cutTo);
      let s = Math.max(inside[0], cutFrom);
      while (s < to - 1e-6) {
        const start = s;
        s = Math.min(to, s + between(rng, [cfg.pieceMin, cfg.pieceMax]) / hull.length);
        if (rng() < cfg.missing) continue;
        const hole = (q) => Boolean(gap) && this.hullDeckHole(hull, q, c, ragged, gap);
        const parts = [];
        let open = null;
        const marks = [];
        for (let q = start; q < s; q += step / 2) marks.push(q);
        marks.push(s);
        for (const q of marks) {
          if (!hole(q) && open === null) open = q;
          if (hole(q) && open !== null) {
            parts.push([open, q]);
            open = null;
          }
        }
        if (open !== null) parts.push([open, s]);
        for (const [from, end] of parts) {
          if (end - from > Math.max(step, (cfg.pieceMin * 0.3) / hull.length)) this.hullBoard(plan, hull, cfg, from, end, (q) => [heightAt(q), c]);
        }
      }
    }
  },

  hullGunFloor(hull, s) {
    return this.hullDeckHeight(hull, s) - hull.gunDeck.below;
  },

  hullGunDeck(plan, hull, piece) {
    const { rng } = plan;
    const cfg = hull.gunDeck;
    const floor = (s) => this.hullGunFloor(hull, s);
    const [from] = this.hullSpan(plan, piece);
    const to = cfg.to;
    const steps = Math.ceil(((to - from) * hull.length) / hull.step);
    const samples = Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps);
    const halves = samples.map((s) => this.hullInnerHalf(hull, s, floor(s)));
    const widest = Math.max(...halves);
    const rows = Math.max(1, Math.floor((widest * 2) / cfg.plank));
    for (let r = 0; r < rows; r++) {
      const c = -widest + cfg.plank * (r + 0.5) + (widest * 2 - rows * cfg.plank) / 2;
      const inside = samples.filter((_, i) => halves[i] >= Math.abs(c) + cfg.plank / 2);
      if (inside.length < 2) continue;
      const end = inside[inside.length - 1];
      let s = Math.max(inside[0], from + rng() * cfg.broken);
      while (s < end - 1e-6) {
        const start = s;
        s = Math.min(end, s + between(rng, [cfg.pieceMin, cfg.pieceMax]) / hull.length);
        if (rng() < cfg.missing) continue;
        this.hullBoard(plan, hull, cfg, start, s, (q) => [floor(q), c]);
      }
    }
    const stub = cfg.stubs;
    for (let a = this.hullA(hull, from) - cfg.beamSpacing / 2; a > this.hullA(hull, stub.to); a -= cfg.beamSpacing) {
      const s = this.hullS(hull, a);
      const half = this.hullInnerHalf(hull, s, floor(s)) + hull.ribs.depth;
      const top = floor(s) - cfg.thickness;
      if (s <= to) {
        this.hullBox(plan, hull, cfg, a, top, ...this.hullBeamSpan(plan, hull, s, floor(s), half), [cfg.beam, cfg.beam]);
        continue;
      }
      for (const side of SIDES) {
        if (this.hullBreached(hull, side, s, this.hullKAt(hull, s, floor(s)), 1)) continue;
        if (rng() < stub.chance) this.hullBox(plan, hull, cfg, a, top, side * half, side * (half - between(rng, stub.length)), [cfg.beam, cfg.beam]);
      }
    }
    const walkFrom = from + cfg.broken;
    this.hullWalk(plan, hull, walkFrom, to, floor, 'upper');
    this.hullCrossBlock(plan, hull, walkFrom, [-hull.beam, hull.beam], [floor(walkFrom) - EDGE_BELOW, this.hullDeckHeight(hull, walkFrom)]);
    const stairs = { ...hull.castle.stairs, ...cfg.stairs };
    const hold = hull.hold.height;
    const topTread = this.hullFlight(plan, hull, stairs, { edge: to, toward: 1, c: stairs.c, base: () => hold, rise: floor(to) - hold, landing: cfg.bulkhead.thickness + cfg.landing });
    this.hullBulkhead(plan, hull, stairs, topTread);
    const carriage = hull.cannons.carriage;
    for (const placed of cfg.cannons) {
      const gun = { ...placed, at: hull.gunports.at[placed.port] };
      const h = floor(gun.at);
      const outer = this.hullInnerHalf(hull, gun.at, h + cfg.gunAbove);
      this.hullDeckCannon(plan, hull, gun, h, outer, cfg.barrel);
      const span = [outer - carriage[2], outer].map((c) => gun.side * c);
      this.hullCrossBlock(plan, hull, gun.at, span, [h, h + cfg.gunAbove * 2], { half: carriage[0] / 2 });
    }
  },

  hullBulkhead(plan, hull, stairs, topTread) {
    const { rng } = plan;
    const cfg = hull.gunDeck;
    const wall = cfg.bulkhead;
    const s = cfg.to;
    const a = this.hullA(hull, s) + wall.thickness / 2;
    const deck = this.hullDeckHeight(hull, s) - hull.deck.thickness;
    const gun = this.hullGunFloor(hull, s);
    const doorTop = gun + wall.door;
    const door = [-1, 1].map((side) => stairs.c + side * (stairs.width / 2 + stairs.stringer[0] + wall.doorExtra));
    const cut = (spans, [x0, x1]) => spans.flatMap(([c0, c1]) => (x1 <= c0 || x0 >= c1 ? [[c0, c1]] : [[c0, x0], [x1, c1]]));
    const hole = wall.hole;
    for (let y = hull.hold.height - cfg.thickness; y < deck - 1e-3; y += wall.board) {
      const height = Math.min(wall.board, deck - y) - wall.gap;
      const top = y + height;
      const middle = y + height / 2;
      const half = this.hullInnerHalf(hull, s, Math.min(middle, deck - 0.05)) + hull.ribs.depth;
      let spans = top > gun && y < doorTop ? cut([[-half, half]], door) : [[-half, half]];
      const dy = (middle - gun - hole.h) / hole.rh;
      if (Math.abs(dy) < 1) {
        const reach = hole.rc * Math.sqrt(1 - dy * dy) * between(rng, [0.7, 1.2]);
        spans = cut(spans, [hole.c - reach, hole.c + reach]);
      }
      for (let [c0, c1] of spans) {
        if (rng() < (middle > gun ? wall.missing : wall.missingLow)) continue;
        if (rng() < 0.5) c0 += rng() * wall.jag;
        if (rng() < 0.5) c1 -= rng() * wall.jag;
        const pieces = c1 - c0 > 1 && rng() < wall.split ? (() => {
          const m = between(rng, [c0 + 0.3, c1 - 0.3]);
          const gap = between(rng, [0.1, 0.35]);
          return [[c0, m - gap / 2], [m + gap / 2, c1]];
        })() : [[c0, c1]];
        for (const [p0, p1] of pieces) if (p1 - p0 > 0.12) this.hullBox(plan, hull, wall, a, top - rng() * wall.sag, p0, p1, [wall.thickness, height]);
      }
    }
    const paint = this.hullPaint(plan, wall.tint, wall.shadeSpread);
    const front = this.hullA(hull, 0) - this.hullA(hull, s) + wall.thickness;
    for (const board of wall.leaning) {
      const spot = this.hullCabinSpot(hull, [front, board.c], { base: hull.hold.height, yaw: board.yaw });
      this.hullCabinBeam(plan, hull, spot, [board.foot, wall.thickness / 2, 0], [wall.thickness, board.top, 0], [wall.board, wall.thickness], paint);
    }
    for (const c of door) this.hullPost(plan, hull, wall, a - wall.thickness, c, gun, doorTop, wall.post);
    this.hullBox(plan, hull, wall, a - wall.thickness, doorTop + wall.post, door[0] - wall.post / 2, door[1] + wall.post / 2, [wall.post, wall.post]);
    const level = gun;
    this.hullCrossBlock(plan, hull, s, [-hull.beam, door[0]], [null, deck], { level });
    this.hullCrossBlock(plan, hull, s, [door[1], hull.beam], [null, deck], { level });
    this.hullCrossBlock(plan, hull, s, door, [null, topTread], { level });
  },

  hullCastles(plan, hull, piece) {
    const { rng } = plan;
    const cfg = hull.castle;
    for (const castle of hull.castles) {
      const lo = Math.max(castle.from, piece.from);
      const hi = Math.min(castle.to, piece.to);
      if (hi - lo < 0.02) continue;
      const top = (s) => this.hullDeckHeight(hull, s) + castle.rise;
      this.hullPlanked(plan, hull, piece, cfg, top, [lo, hi], castle.hole);
      this.hullBalusters(plan, hull, castle, lo, hi);
      const edge = castle.from > 0 ? castle.from : castle.to;
      if (edge < piece.from || edge > piece.to) continue;
      const a = this.hullA(hull, edge);
      const half = this.hullBeam(hull, edge) - hull.planks.thickness;
      const door = castle.door;
      for (let y = this.hullDeckHeight(hull, edge); y < top(edge) - 1e-3; y += cfg.board) {
        if (rng() < cfg.missing) continue;
        const height = Math.min(cfg.board, top(edge) - y) - cfg.gap;
        const boardTop = y + height;
        if (door && y < this.hullDeckHeight(hull, edge) + door.height) {
          this.hullBox(plan, hull, cfg, a, boardTop, -half, -door.width / 2, [cfg.thickness, height]);
          this.hullBox(plan, hull, cfg, a, boardTop, door.width / 2, half, [cfg.thickness, height]);
        } else {
          this.hullBox(plan, hull, cfg, a, boardTop, -half, half, [cfg.thickness, height]);
        }
      }
      const rail = hull.rail;
      const front = top(edge) + hull.bulwark;
      const gaps = castle.stairs.map((c) => [c - cfg.stairs.width / 2 - cfg.stairs.stringer[0], c + cfg.stairs.width / 2 + cfg.stairs.stringer[0]]).sort((p, q) => p[0] - q[0]);
      let from = -half;
      for (const [g0, g1] of [...gaps, [half, half]]) {
        if (g0 > from) this.hullBox(plan, hull, rail, a, front + rail.height, from, g0, [rail.width, rail.height]);
        from = g1;
      }
      for (let c = -half + cfg.baluster.step / 2; c < half; c += cfg.baluster.step) {
        if (rng() < cfg.baluster.missing || gaps.some(([g0, g1]) => c > g0 && c < g1)) continue;
        this.hullPost(plan, hull, cfg, a, c, top(edge), front, cfg.baluster.width);
      }
      for (const c of castle.stairs) this.hullFlight(plan, hull, cfg.stairs, { edge, toward: castle.from > 0 ? -1 : 1, c, base: (s) => this.hullDeckHeight(hull, s), rise: castle.rise });
    }
  },

  hullFlight(plan, hull, cfg, { edge, toward, c, base, rise, landing = null }) {
    const { rng } = plan;
    const steps = Math.max(2, Math.round(rise / cfg.step));
    const length = steps * cfg.run;
    const sAt = (d) => edge + (toward * d) / hull.length;
    const lineAt = (q) => base(q) + rise * (1 - (Math.abs(q - edge) * hull.length) / length);
    const half = cfg.width / 2;
    const aAt = (d) => this.hullA(hull, sAt(d));
    for (let i = 1; i < steps; i++) {
      const d = (steps - i) * cfg.run;
      const s = sAt(d);
      if (landing !== null) {
        const ends = [aAt(d + cfg.run / 2), aAt(i === steps - 1 ? -landing : d - cfg.run / 2)];
        if (!(cfg.missing || []).includes(i)) this.hullRect(plan, [Math.min(...ends), Math.max(...ends)], [c - half, c + half], lineAt(s));
      }
      if ((cfg.missing || []).includes(i)) continue;
      const cracked = rng() < (cfg.cracked || 0);
      const end = cracked ? c - half + cfg.width * between(rng, [0.35, 0.65]) : c + half;
      this.hullBox(plan, hull, cfg, this.hullA(hull, s), lineAt(s) - (cracked ? cfg.tread : 0), c - half, end, [cfg.run + cfg.overlap, cfg.tread]);
    }
    const topTread = lineAt(sAt(cfg.run));
    const far = sAt(length);
    const [lo, hi] = [Math.min(edge, far), Math.max(edge, far)];
    const [width, depth] = cfg.stringer;
    const stringer = { ...cfg, plank: width, thickness: depth, gap: 0 };
    const handrail = { ...cfg, plank: width, thickness: width, gap: 0 };
    for (const side of SIDES) {
      const at = c + side * (half + width / 2);
      this.hullBoard(plan, hull, stringer, lo, hi, (q) => [lineAt(q) + cfg.lip, at]);
      if (rng() < cfg.railMissing) continue;
      this.hullBoard(plan, hull, handrail, lo, hi, (q) => [lineAt(q) + cfg.rail, at]);
      for (const d of [length - cfg.run / 2, length / 2]) {
        const s = sAt(d);
        this.hullPost(plan, hull, cfg, this.hullA(hull, s), at, lineAt(s), lineAt(s) + cfg.rail, cfg.post);
      }
    }
    return topTread;
  },

  hullBalusters(plan, hull, castle, lo, hi) {
    const { rng } = plan;
    const cfg = hull.castle.baluster;
    const rail = hull.rail;
    for (const side of SIDES) {
      const rings = [];
      for (let s = lo; s <= hi + 1e-6; s += hull.step / hull.length) {
        const [w, h] = this.hullSection(hull, s, 2);
        const top = h + rail.height + cfg.height;
        rings.push(this.hullRailRing(plan, hull, s, top, side * (w + RAIL_OUT), side * (w + RAIL_OUT - rail.width), rail.height));
      }
      if (rng() >= cfg.railMissing && rings.length > 1) pushSweep(plan.planks, rings, this.hullPaint(plan, rail.tint, rail.shadeSpread), this.hullUv(plan, hull.planks));
      for (let s = lo; s <= hi; s += cfg.step / hull.length) {
        if (rng() < cfg.missing) continue;
        const [w, h] = this.hullSection(hull, s, 2);
        this.hullPost(plan, hull, hull.castle, this.hullA(hull, s), side * (w + RAIL_OUT - rail.width / 2), h + rail.height, h + rail.height + cfg.height, cfg.width);
      }
    }
  },

  hullTopside(plan, hull) {
    plan.hullMastTops = hull.masts.map((mast) => this.hullMast(plan, hull, mast));
    this.hullBowsprit(plan, hull);
    this.hullCapstan(plan, hull);
    this.hullHatch(plan, hull);
    for (const gun of hull.cannons.deck) this.hullDeckCannon(plan, hull, gun);
  },

  hullLogPaint(plan, hull, extra = 0) {
    return this.hullPaint(plan, hull.logs.tint, hull.logs.shadeSpread, extra);
  },

  hullMast(plan, hull, mast) {
    const { rng } = plan;
    const a = this.hullA(hull, mast.at);
    const top = this.hullDeckHeight(hull, mast.at) + this.hullCastleRise(hull, mast.at) + between(rng, mast.height);
    const paint = this.hullLogPaint(plan, hull);
    const deck = this.hullDeckHeight(hull, mast.at);
    this.usePart(plan, 'lower');
    pushCylinder(plan.logs, ORIGIN, plan.hullFrame(a, this.hullBottom(hull, mast.at) + hull.keel.above, 0), plan.hullFrame(a, deck, 0), mast.radius, paint, { sides: 12, tile: hull.logs.tile });
    const floor = mast.at <= hull.gunDeck.to ? this.hullGunFloor(hull, mast.at) : hull.hold.height;
    this.hullCrossBlock(plan, hull, mast.at, [-mast.radius, mast.radius], [null, deck], { half: mast.radius, level: floor });
    this.usePart(plan, plan.layer);
    pushCylinder(plan.logs, ORIGIN, plan.hullFrame(a, deck, 0), plan.hullFrame(a, top, 0), mast.radius, paint, { sides: 12, tile: hull.logs.tile, taper: 0.12 });
    const lean = between(rng, [-0.12, 0.12]);
    pushCylinder(plan.logs, ORIGIN, plan.hullFrame(a + mast.radius * 0.3, top - 0.05, 0), plan.hullFrame(a + mast.radius * 0.3 + lean, top + mast.splinter, mast.radius * 0.2), mast.radius * 0.45, paint, { sides: 6, tile: hull.logs.tile, taper: 0.8 });
    const nest = mast.nest ? this.hullNest(plan, hull, mast, top) : null;
    if (mast.shrouds) this.hullShrouds(plan, hull, mast, nest ? nest.h : top - mast.shrouds.below);
    if (mast.yard) this.hullYard(plan, hull, mast, top);
    return plan.hullFrame(a, top - 0.3, 0);
  },

  hullNest(plan, hull, mast, top) {
    const { rng } = plan;
    const cfg = mast.nest;
    const a = this.hullA(hull, mast.at);
    const h = top - cfg.below;
    const paint = this.hullLogPaint(plan, hull);
    pushCylinder(plan.logs, ORIGIN, plan.hullFrame(a, h - cfg.thick, 0), plan.hullFrame(a, h, 0), cfg.radius, paint, { sides: NEST_SIDES, tile: hull.logs.tile });
    pushCylinder(plan.logs, ORIGIN, plan.hullFrame(a, h - cfg.thick - 0.35, 0), plan.hullFrame(a, h - cfg.thick, 0), cfg.radius * 0.45, paint, { sides: NEST_SIDES, tile: hull.logs.tile, taper: -0.8 });
    const ring = (i, y) => {
      const angle = (i / NEST_SIDES) * Math.PI * 2;
      return plan.hullFrame(a + Math.cos(angle) * cfg.radius * 0.95, y, Math.sin(angle) * cfg.radius * 0.95);
    };
    for (let i = 0; i < NEST_SIDES; i++) {
      if (rng() < cfg.broken) continue;
      if (i % 2 === 0) pushCylinder(plan.logs, ORIGIN, ring(i, h), ring(i, h + cfg.rail), cfg.post, paint, { sides: 5, tile: hull.logs.tile });
      pushCylinder(plan.logs, ORIGIN, ring(i, h + cfg.rail), ring(i + 1, h + cfg.rail), cfg.post, paint, { sides: 5, tile: hull.logs.tile, caps: false });
    }
    return { h: h - cfg.thick };
  },

  hullRope(plan, hull, from, to, sag = ROPE_SAG, radius = hull.rope.radius) {
    const paint = this.hullPaint(plan, hull.rope.color, hull.rope.shadeSpread);
    const mid = lerp(from, to, 0.5);
    mid[1] -= sag;
    pushCylinder(plan.painted, ORIGIN, from, mid, radius, paint, { sides: 5, caps: false });
    pushCylinder(plan.painted, ORIGIN, mid, to, radius, paint, { sides: 5, caps: false });
  },

  hullShrouds(plan, hull, mast, topH) {
    const { rng } = plan;
    const cfg = mast.shrouds;
    const a = this.hullA(hull, mast.at);
    for (const side of SIDES) {
      const whole = [];
      for (let i = 0; i < cfg.count; i++) {
        const foot = a + (i - (cfg.count - 1) / 2) * cfg.spacing + cfg.back;
        const s = this.hullS(hull, foot);
        const [w, h] = this.hullSection(hull, s, 2);
        const high = plan.hullFrame(a, topH, side * (mast.radius + 0.05));
        const low = plan.hullFrame(foot, h + hull.rail.height, side * (w + RAIL_OUT));
        if (rng() >= cfg.broken) {
          this.hullRope(plan, hull, high, low, 0.04);
          whole.push({ high, low });
          continue;
        }
        whole.push(null);
        const end = lerp(high, low, between(rng, [0.3, 0.6]));
        end[1] -= between(rng, [0.4, 1.2]);
        this.hullRope(plan, hull, high, end, 0.05);
      }
      for (let i = 0; i < whole.length - 1; i++) {
        const [p, q] = [whole[i], whole[i + 1]];
        if (!p || !q) continue;
        const length = Math.hypot(p.high[0] - p.low[0], p.high[1] - p.low[1], p.high[2] - p.low[2]);
        for (let t = cfg.ratline / length; t < 0.85; t += cfg.ratline / length) {
          if (rng() < cfg.ratlineMissing) continue;
          pushCylinder(plan.painted, ORIGIN, lerp(p.low, p.high, t), lerp(q.low, q.high, t), hull.rope.radius * 0.6, this.hullPaint(plan, hull.rope.color, hull.rope.shadeSpread), { sides: 4, caps: false });
        }
      }
    }
  },

  hullYard(plan, hull, mast, top) {
    const cfg = mast.yard;
    const side = -hull.breach.side;
    const a = this.hullA(hull, mast.at) - mast.radius - cfg.radius;
    const restS = this.hullS(hull, a - cfg.swing);
    const [w, h] = this.hullSection(hull, restS, 2);
    const high = plan.hullFrame(a, top - cfg.hang, -side * cfg.reach);
    const low = plan.hullFrame(a - cfg.swing, h + cfg.radius + hull.rail.height, side * (w + cfg.over));
    pushCylinder(plan.logs, ORIGIN, high, low, cfg.radius, this.hullLogPaint(plan, hull), { sides: 10, tile: hull.logs.tile, taper: 0.3 });
    this.hullRope(plan, hull, plan.hullFrame(a, top - 0.15, 0), lerp(high, low, 0.12), 0.05);
    const sail = mast.sail;
    if (!sail) return;
    const buffer = createBuffer();
    const paint = (x, y, z, up) => plan.paint([1, 1, 1], x, y - plan.groundAt(x, z), z, up, 0, hull.weather);
    pushSheet(buffer, SAIL_COLS, SAIL_ROWS, (u, v) => {
      const along = lerp(high, low, sail.from + u * (sail.to - sail.from));
      const drop = sail.drop * (1 - u) + sail.dropEnd * u;
      return [
        along[0] + Math.sin(v * 2.4 + u * 4) * sail.wave,
        along[1] - v * drop - cfg.radius,
        along[2] + Math.sin(u * Math.PI * 2 + v * 1.3) * sail.wave * v,
      ];
    }, paint);
    this.hullSheet(plan, buffer, 'sail', sail.colors);
  },

  hullSheet(plan, buffer, suffix, colors) {
    plan.sheets.push({
      suffix,
      buffer,
      material: this.drawnMaterial(`buildingSailMat_${plan.key}`, () => tornSailTexture(this.s, `buildingSail_${plan.key}`, colors), true),
      part: plan.layer,
    });
  },

  hullBowsprit(plan, hull) {
    const sprit = hull.bowsprit;
    const bowA = this.hullA(hull, 1);
    const bowH = this.hullDeckHeight(hull, 1) + this.hullCastleRise(hull, 1);
    const end = [bowA - Math.cos(sprit.rise) * sprit.length, bowH + Math.sin(sprit.rise) * sprit.length];
    const tip = plan.hullFrame(end[0], end[1], 0);
    pushCylinder(plan.logs, ORIGIN, plan.hullFrame(bowA + sprit.inboard, bowH, 0), tip, sprit.radius, this.hullLogPaint(plan, hull), { sides: 10, tile: hull.logs.tile, taper: 0.25 });
    const fore = plan.hullMastTops[plan.hullMastTops.length - 1];
    if (fore) this.hullRope(plan, hull, tip, fore, 0.3);
    const stemFoot = plan.hullFrame(bowA - 0.05, this.hullBottom(hull, 0.97) + sprit.bobstay, 0);
    this.hullRope(plan, hull, tip, stemFoot, 0.08, hull.rope.radius * 1.4);
    const head = sprit.figure;
    const neck = [bowA - 0.15, bowH - head.below];
    const face = [neck[0] - Math.cos(head.rise) * head.length, neck[1] + Math.sin(head.rise) * head.length];
    const paint = this.hullPaint(plan, head.tint, 0.1);
    pushCylinder(plan.logs, ORIGIN, plan.hullFrame(neck[0], neck[1], 0), plan.hullFrame(face[0], face[1], 0), head.radius, paint, { sides: 10, tile: hull.logs.tile, taper: 0.35, bulge: 0.25 });
    pushCylinder(plan.logs, ORIGIN, plan.hullFrame(face[0] + 0.05, face[1] - 0.02, 0), plan.hullFrame(face[0] - head.head, face[1] + head.head * 0.6, 0), head.head * 0.55, paint, { sides: 10, tile: hull.logs.tile, bulge: 0.4 });
  },

  hullCapstan(plan, hull) {
    const cfg = hull.capstan;
    const a = this.hullA(hull, cfg.at);
    const deck = this.hullDeckHeight(hull, cfg.at);
    const paint = this.hullLogPaint(plan, hull);
    const options = { sides: 12, tile: hull.logs.tile };
    pushCylinder(plan.logs, ORIGIN, plan.hullFrame(a, deck - 0.1, 0), plan.hullFrame(a, deck + cfg.height, 0), cfg.radius, paint, { ...options, bulge: -0.15 });
    pushCylinder(plan.logs, ORIGIN, plan.hullFrame(a, deck + cfg.height, 0), plan.hullFrame(a, deck + cfg.height + cfg.cap, 0), cfg.radius * 1.35, paint, options);
    const y = deck + cfg.height + cfg.cap / 2;
    for (const [da, dc] of [[1, 0], [0, 1]]) {
      if (plan.rng() < 0.3) continue;
      pushCylinder(plan.logs, ORIGIN, plan.hullFrame(a - da * cfg.bars, y, -dc * cfg.bars), plan.hullFrame(a + da * cfg.bars, y, dc * cfg.bars), cfg.bar, paint, { sides: 6, tile: hull.logs.tile });
    }
  },

  hullHatch(plan, hull) {
    const cfg = hull.hatch;
    const [length, width] = cfg.size;
    const a0 = this.hullA(hull, cfg.at) + length / 2;
    const s0 = this.hullS(hull, a0);
    const s1 = this.hullS(hull, a0 - length);
    const deck = (s) => this.hullDeckHeight(hull, s);
    const half = width / 2;
    const edge = { ...cfg, plank: cfg.bar * 2, thickness: cfg.coaming, gap: 0 };
    const bar = { ...cfg, plank: cfg.bar, thickness: cfg.bar, gap: 0 };
    for (const c of [-half, half]) this.hullBoard(plan, hull, edge, s0, s1, (q) => [deck(q) + cfg.coaming, c]);
    for (const a of [a0, a0 - length]) this.hullBox(plan, hull, cfg, a, deck(this.hullS(hull, a)) + cfg.coaming, -half, half, [cfg.bar * 2, cfg.coaming]);
    for (let c = -half + cfg.gap; c < half - cfg.gap / 2; c += cfg.gap) this.hullBoard(plan, hull, bar, s0, s1, (q) => [deck(q) + cfg.coaming, c]);
    for (let a = a0 - cfg.gap; a > a0 - length + cfg.gap / 2; a -= cfg.gap) {
      this.hullBox(plan, hull, cfg, a, deck(this.hullS(hull, a)) + cfg.coaming - cfg.bar, -half, half, [cfg.bar, cfg.bar]);
    }
  },

  hullCannon(plan, hull, from, to) {
    const cfg = hull.cannons;
    const paint = this.hullPaint(plan, cfg.iron, 0.1, cfg.moss, 0);
    const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const at = (t) => lerp(from, to, t);
    pushCylinder(plan.painted, ORIGIN, from, to, cfg.radius, paint, { sides: 12, taper: 0.3 });
    pushCylinder(plan.painted, ORIGIN, lerp(from, to, -cfg.knob / length), from, cfg.radius * 0.4, paint, { sides: 8 });
    pushCylinder(plan.painted, ORIGIN, at(0.92), to, cfg.radius * 0.85, paint, { sides: 12 });
    pushCylinder(plan.painted, ORIGIN, at(0.08), at(0.2), cfg.radius * 1.08, paint, { sides: 12 });
  },

  hullDeckCannon(plan, hull, gun, deck = this.hullDeckHeight(hull, gun.at), outer = this.hullBeam(hull, gun.at) - hull.planks.thickness - hull.ribs.depth - 0.05, length = hull.cannons.length) {
    const cfg = hull.cannons;
    const side = gun.side;
    const a = this.hullA(hull, gun.at);
    const inner = outer - cfg.carriage[2];
    const [width, height] = cfg.carriage;
    const wood = { tint: cfg.wood, shadeSpread: 0.2 };
    this.hullBox(plan, hull, wood, a, deck + height + cfg.wheel, side * inner, side * outer, [width, height]);
    const paint = this.hullPaint(plan, cfg.wood, 0.2);
    for (const c of [inner + cfg.wheel, outer - cfg.wheel]) {
      const y = deck + cfg.wheel;
      pushCylinder(plan.planks, ORIGIN, plan.hullFrame(a - width / 2 - 0.06, y, side * c), plan.hullFrame(a + width / 2 + 0.06, y, side * c), cfg.wheel, paint, { sides: 10, tile: 1 });
    }
    const y = deck + height + cfg.wheel + cfg.radius * 0.8;
    this.hullCannon(plan, hull, plan.hullFrame(a, y, side * (outer - length * 0.85)), plan.hullFrame(a, y + 0.06, side * (outer + length * 0.15)));
  },
};
