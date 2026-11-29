// Část staveb: ozdoby lodního vraku — střílny s víky v bocích, okna zádě s rámy a příčkami, balkon na zádi se zábradlím a stříškou, náklad za sítí v přídi
// podpalubí, sklad dělových koulí pod dělovou palubou (část vysypaná zlomem do moře), lucerna a kormidlo
// na zadní nástavbě (kajuta pod ní je v buildingHullCabin.js) a trosky na pláži (spadlý stěžeň, zkřížená ráhna s plachtou a lany, rozházená prkna,
// děla v písku). Patří k BuildingSystem (sdílí jeho this), tvar trupu je v buildingHull.js.
import { createBuffer, pushBox, pushSheet, pushSweep, pushCylinder } from '../../utils/buildingGeometry.js';
import { between } from './buildingHull.js';
import { fishingNetTexture } from '../../utils/pirateCloth.js';

const ORIGIN = { x: 0, y: 0, z: 0 };
const FLAT_UV = () => [0, 0];
const DRAPE_COLS = 12;
const DRAPE_ROWS = 10;

export default {
  hullPanel(plan, hull, side, [s0, s1], [k0, k1], out, depth, buffer, paint) {
    const ring = (s) => ({
      points: [[k0, -out], [k1, -out], [k1, depth - out], [k0, depth - out]].map(([k, inward]) => this.hullSurface(plan, hull, side, s, k, inward)),
      along: s * hull.length,
    });
    pushSweep(buffer, [ring(s0), ring(s1)], paint, buffer === plan.planks ? this.hullUv(plan, hull.planks) : FLAT_UV);
  },

  hullOpening(plan, hull, side, s, [h0, h1], width, cfg) {
    const ds = width / 2 / hull.length;
    const fs = cfg.frame / hull.length;
    const k = (h) => this.hullKAt(hull, s, h);
    const [k0, k1] = [k(h0), k(h1)];
    const [kf0, kf1] = [k(h0 - cfg.frame), k(h1 + cfg.frame)];
    const wood = this.hullPaint(plan, cfg.tint, 0.2);
    this.hullPanel(plan, hull, side, [s - ds - fs, s + ds + fs], [kf0, k0], cfg.out, cfg.depth, plan.planks, wood);
    this.hullPanel(plan, hull, side, [s - ds - fs, s + ds + fs], [k1, kf1], cfg.out, cfg.depth, plan.planks, wood);
    this.hullPanel(plan, hull, side, [s - ds - fs, s - ds], [k0, k1], cfg.out, cfg.depth, plan.planks, wood);
    this.hullPanel(plan, hull, side, [s + ds, s + ds + fs], [k0, k1], cfg.out, cfg.depth, plan.planks, wood);
    return { k1, ds };
  },

  hullGunports(plan, hull, piece, side) {
    const { rng } = plan;
    const cfg = hull.gunports;
    for (const s of this.hullPortSpots(hull, piece, side)) {
      const { k1, ds } = this.hullOpening(plan, hull, side, s, this.hullPortSpan(hull, s), cfg.size, cfg);
      if (rng() < cfg.lidMissing) continue;
      const swing = between(rng, cfg.lidSwing);
      const lid = (q) => {
        const top = this.hullSurface(plan, hull, side, q, k1, -cfg.out);
        const normal = this.hullSurface(plan, hull, side, q, k1, -cfg.out - 1);
        const out = [normal[0] - top[0], normal[1] - top[1], normal[2] - top[2]];
        const edge = (reach, lift) => [top[0] + out[0] * reach, top[1] + lift, top[2] + out[2] * reach];
        const reach = Math.sin(swing) * cfg.size;
        const drop = -Math.cos(swing) * cfg.size;
        return {
          points: [top, edge(reach, drop), edge(reach + cfg.lid, drop + cfg.lid), edge(cfg.lid, cfg.lid * 0.3)],
          along: q * hull.length,
        };
      };
      pushSweep(plan.planks, [lid(s - ds), lid(s + ds)], this.hullPaint(plan, cfg.tint, 0.2), this.hullUv(plan, hull.planks));
    }
  },

  hullSternDress(plan, hull) {
    const cfg = hull.sternDress;
    const castle = hull.castles.find((entry) => entry.from === 0);
    const a = this.hullA(hull, 0);
    const deck = this.hullDeckHeight(hull, 0);
    const half = this.hullBeam(hull, 0);
    const win = cfg.windows;
    const wood = { tint: win.tint, shadeSpread: 0.2 };
    const [h0, h1] = win.height.map((h) => deck + h);
    for (const { c } of this.hullSternWindows(hull)) {
      const w = win.width / 2;
      this.hullBox(plan, hull, wood, a + 0.05, h1 + win.frame, c - w - win.frame, c + w + win.frame, [win.depth, win.frame]);
      this.hullBox(plan, hull, wood, a + 0.05, h0, c - w - win.frame, c + w + win.frame, [win.depth, win.frame]);
      for (const edge of [c - w - win.frame / 2, c + w + win.frame / 2]) this.hullBox(plan, hull, wood, a + 0.05, h1, edge - win.frame / 2, edge + win.frame / 2, [win.depth, h1 - h0]);
      this.hullBox(plan, hull, wood, a + 0.03, h1, c - win.bar / 2, c + win.bar / 2, [win.depth, h1 - h0]);
      for (const rung of win.rungs) {
        const h = h0 + (h1 - h0) * rung;
        this.hullBox(plan, hull, wood, a + 0.03, h + win.bar / 2, c - w, c + w, [win.depth, win.bar]);
      }
    }
    this.hullBox(plan, hull, wood, a + 0.06, h0 - win.frame, -half * 0.95, half * 0.95, [win.depth * 2, win.ledge]);
    for (const side of [-1, 1]) {
      for (const s of cfg.quarter.at) {
        const [q0, q1] = cfg.quarter.height.map((h) => deck + h);
        const look = { ...win, out: win.depth, depth: win.depth };
        const { k1, ds } = this.hullOpening(plan, hull, side, s, [q0, q1], cfg.quarter.width, look);
        const k0 = this.hullKAt(hull, s, q0);
        const bar = win.bar / 2 / hull.length;
        this.hullPanel(plan, hull, side, [s - bar, s + bar], [k0, k1], look.out, look.depth, plan.planks, this.hullPaint(plan, win.tint, 0.2));
        for (const rung of win.rungs) {
          const k = this.hullKAt(hull, s, q0 + (q1 - q0) * rung);
          const kb = this.hullKAt(hull, s, q0 + (q1 - q0) * rung + win.bar) - k;
          this.hullPanel(plan, hull, side, [s - ds, s + ds], [k, k + kb], look.out, look.depth, plan.planks, this.hullPaint(plan, win.tint, 0.2));
        }
      }
    }
    const top = deck + (castle ? castle.rise : 0) + hull.bulwark + hull.rail.height;
    const lamp = cfg.lantern;
    const post = { tint: hull.logs.tint, shadeSpread: 0.1 };
    this.hullPost(plan, hull, post, a - 0.1, 0, top - 0.3, top + lamp.post, 0.1);
    const iron = { tint: lamp.iron, shadeSpread: 0.1 };
    const y = top + lamp.post;
    this.hullBox(plan, hull, { tint: lamp.glass, shadeSpread: 0.1 }, a - 0.1, y + lamp.size, -lamp.size * 0.4, lamp.size * 0.4, [lamp.size * 0.8, lamp.size], plan.painted);
    this.hullBox(plan, hull, iron, a - 0.1, y + lamp.size + 0.05, -lamp.size * 0.55, lamp.size * 0.55, [lamp.size, 0.06], plan.painted);
    this.hullBox(plan, hull, iron, a - 0.1, y + 0.02, -lamp.size * 0.5, lamp.size * 0.5, [lamp.size * 0.9, 0.04], plan.painted);
    if (castle) this.hullWheel(plan, hull, castle);
    this.hullGallery(plan, hull);
    this.hullCabin(plan, hull);
  },

  hullGallery(plan, hull) {
    const cfg = hull.sternDress.gallery;
    const wood = { tint: cfg.tint, shadeSpread: 0.25 };
    const trim = { tint: hull.sternDress.windows.tint, shadeSpread: 0.15 };
    const a0 = this.hullA(hull, 0);
    const front = a0 + cfg.depth;
    const floor = this.hullDeckHeight(hull, 0);
    const w = this.hullBeam(hull, 0) * cfg.reach;
    const boards = Math.round(cfg.depth / cfg.board);
    for (let i = 0; i < boards; i++) {
      if (cfg.boardsMissing.includes(i)) continue;
      const a = a0 + (cfg.depth * (i + 0.5)) / boards;
      this.hullBox(plan, hull, wood, a, floor, -w, w, [cfg.depth / boards - cfg.gap, cfg.floor]);
    }
    this.hullBox(plan, hull, trim, front - cfg.beam / 2, floor, -w - cfg.beam / 2, w + cfg.beam / 2, [cfg.beam, cfg.fascia]);
    for (const c of cfg.brackets) {
      this.hullStrut(plan, hull, trim, [a0, floor - cfg.bracketDrop], [front - cfg.beam, floor - cfg.floor], c * w, cfg.beam);
    }
    const railTop = floor + cfg.rail;
    const inset = front - cfg.beam / 2;
    const broken = ([c0, c1]) => cfg.railGap[0] < c1 && cfg.railGap[1] > c0;
    const spans = [[-w, cfg.railGap[0]], [cfg.railGap[1], w]];
    for (const [c0, c1] of spans) {
      this.hullBox(plan, hull, trim, inset, railTop, c0, c1, [cfg.beam, cfg.railSize]);
      this.hullBox(plan, hull, trim, inset, floor + cfg.railSize * 2, c0, c1, [cfg.beam, cfg.railSize]);
    }
    const count = Math.round((2 * w) / cfg.balusterStep);
    for (let i = 1; i < count; i++) {
      const c = -w + (2 * w * i) / count;
      if (cfg.balustersMissing.includes(i) || broken([c, c])) continue;
      this.hullPost(plan, hull, wood, inset, c, floor + cfg.railSize, railTop - cfg.railSize, cfg.baluster);
    }
    const roofLow = floor + cfg.roof.lift;
    for (const side of [-1, 1]) {
      const c = side * w;
      this.hullBox(plan, hull, trim, a0 + cfg.depth / 2, railTop, c - cfg.railSize / 2, c + cfg.railSize / 2, [cfg.depth, cfg.railSize]);
      for (let a = a0 + cfg.balusterStep; a < front - cfg.balusterStep / 2; a += cfg.balusterStep) this.hullPost(plan, hull, wood, a, c, floor, railTop, cfg.baluster);
    }
    for (const c of cfg.posts) this.hullPost(plan, hull, trim, inset, c * w, floor, roofLow, cfg.post);
    const roof = cfg.roof;
    const roofBoards = Math.round((cfg.depth + roof.over) / cfg.board);
    for (let i = 0; i < roofBoards; i++) {
      if (roof.boardsMissing.includes(i)) continue;
      const along = ((cfg.depth + roof.over) * (i + 0.5)) / roofBoards;
      this.hullBox(plan, hull, wood, a0 + along, roofLow + roof.thick - along * roof.slope, -w - roof.over, w + roof.over, [(cfg.depth + roof.over) / roofBoards - cfg.gap, roof.thick]);
    }
    this.hullBox(plan, hull, trim, front + roof.over - cfg.beam / 2, roofLow - (cfg.depth + roof.over) * roof.slope + roof.thick, -w - roof.over, w + roof.over, [cfg.beam, cfg.fascia]);
  },

  hullStrut(plan, hull, cfg, [pa, ph], [qa, qh], c, size) {
    const length = Math.hypot(qa - pa, qh - ph) || 1;
    const [na, nh] = [-(qh - ph) / length * (size / 2), (qa - pa) / length * (size / 2)];
    const half = size / 2;
    const ring = ([a, h], along) => ({
      points: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => plan.hullFrame(a + na * u, h + nh * u, c + half * v)),
      along,
    });
    pushSweep(plan.planks, [ring([pa, ph], 0), ring([qa, qh], length)], this.hullPaint(plan, cfg.tint, cfg.shadeSpread), this.hullUv(plan, hull.planks));
  },

  hullWheel(plan, hull, castle) {
    const cfg = hull.sternDress.wheel;
    const a = this.hullA(hull, cfg.at);
    const floor = this.hullDeckHeight(hull, cfg.at) + castle.rise;
    const center = plan.hullFrame(a, floor + cfg.lift, 0);
    const turn = plan.hullFrame(a + 1, floor + cfg.lift, 0);
    const yaw = Math.atan2(-(turn[2] - center[2]), turn[0] - center[0]);
    this.hullPost(plan, hull, { tint: cfg.tint, shadeSpread: 0.1 }, a + 0.12, 0, floor, floor + cfg.lift, 0.14);
    this.pirateWheel(plan, cfg, { x: center[0], y: center[1], z: center[2], yaw });
  },

  hullHoldNet(plan, hull) {
    const cfg = hull.holdNet;
    const floor = hull.hold.height;
    const mastAt = Math.max(...hull.masts.map((mast) => mast.at));
    const halfAt = (s, h) => this.hullInnerHalf(hull, s, h) + hull.ribs.depth;
    const point = (u, v) => {
      const s = cfg.from + (mastAt - cfg.from) * v;
      const base = floor + cfg.edge + (cfg.mast - cfg.edge) * v;
      const width = halfAt(s, base) + (cfg.gather - halfAt(s, base)) * v ** 1.5;
      const sag = cfg.sag * Math.sin(Math.PI * u) * (0.35 + 0.65 * Math.sin(Math.PI * v)) * (1 - v ** 3);
      return [this.hullA(hull, s), base - sag, width * (2 * u - 1)];
    };
    const buffer = createBuffer();
    const paint = (x, y, z, up) => plan.paint([1, 1, 1], x, y - plan.groundAt(x, z), z, up, 0, hull.weather);
    pushSheet(buffer, cfg.cols, cfg.rows, (u, v) => plan.hullFrame(...point(u, v)), paint);
    plan.sheets.push({
      suffix: 'net',
      buffer,
      material: this.drawnMaterial(`buildingWreckNetMat_${plan.key}`, () => fishingNetTexture(this.s, `buildingWreckNet_${plan.key}`, cfg.colors), true),
      part: plan.layer,
    });
    for (const u of [0, 1]) {
      const [a, h, c] = point(u, 0);
      this.hullRope(plan, hull, plan.hullFrame(a, h, c), plan.hullFrame(a, this.hullDeckHeight(hull, cfg.from) - hull.deck.beam, c * 0.9), 0.05);
    }
    for (const barrel of cfg.barrels) {
      const a = this.hullA(hull, barrel.at);
      pushCylinder(plan.planks, ORIGIN, plan.hullFrame(a, floor, barrel.c), plan.hullFrame(a, floor + barrel.height, barrel.c), barrel.radius, this.hullPaint(plan, cfg.wood, 0.2), { sides: 12, tile: 1, bulge: 0.1 });
    }
    for (const crate of cfg.crates) {
      const [a, h, c] = point(...crate.on);
      const half = crate.size / 2;
      this.hullBox(plan, hull, { tint: crate.tint, shadeSpread: 0.2 }, a, h + crate.size, c - half, c + half, [crate.size, crate.size]);
    }
    this.hullCrossBlock(plan, hull, cfg.from - cfg.keep, [-hull.beam, hull.beam], [null, floor + cfg.edge], { level: floor });
  },

  hullShotStore(plan, hull, piece) {
    const { rng } = plan;
    const cfg = hull.shot;
    const r = cfg.radius;
    const floor = hull.hold.height;
    const paint = this.hullPaint(plan, hull.cannons.iron, 0.1, hull.cannons.moss, 0);
    const wood = { tint: cfg.tint, shadeSpread: 0.2 };
    const ball = ([x, y, z]) => pushCylinder(plan.painted, ORIGIN, [x, y - r, z], [x, y + r, z], r * 0.25, paint, { sides: 8, segments: 4, bulge: 3 });
    for (const rack of cfg.racks) {
      const a = this.hullA(hull, rack.at);
      const [cols, rows] = rack.size;
      const length = cols * 2 * r + cfg.rim * 2;
      const width = rows * 2 * r + cfg.rim * 2;
      this.hullBox(plan, hull, wood, a, floor + cfg.tray, rack.c - width / 2, rack.c + width / 2, [length, cfg.tray]);
      const layers = Math.min(cols, rows, rack.layers ?? Infinity);
      for (let layer = 0; layer < layers; layer++) {
        for (let i = 0; i < cols - layer; i++) {
          for (let j = 0; j < rows - layer; j++) {
            const da = -length / 2 + cfg.rim + r * (2 * i + 1 + layer);
            const dc = -width / 2 + cfg.rim + r * (2 * j + 1 + layer);
            ball(plan.hullFrame(a + da, floor + cfg.tray + r + layer * r * Math.SQRT2, rack.c + dc));
          }
        }
      }
    }
    const spill = cfg.spill;
    for (let i = 0; i < spill.count; i++) {
      const t = Math.pow(rng(), spill.bias);
      const s = spill.from[0] + (spill.to[0] - spill.from[0]) * t;
      const c = spill.from[1] + (spill.to[1] - spill.from[1]) * t + (rng() - 0.5) * spill.spread * (0.3 + t);
      const a = this.hullA(hull, s);
      if (s >= piece.from + spill.edge) {
        ball(plan.hullFrame(a, floor + r, c));
        continue;
      }
      const [x, , z] = plan.hullFrame(a, 0, c);
      ball([x, plan.groundAt(x, z) + r * 0.6, z]);
    }
  },

  hullBeach(plan, hull) {
    const { rng } = plan;
    const beach = hull.beach;
    const lying = (x, z, radius, sink) => [x, plan.groundAt(x, z) + radius * (1 - sink * 2), z];
    const logPaint = this.hullLogPaint(plan, hull, beach.moss);
    for (const spar of beach.spars) {
      const x = this.hullA(hull, spar.at);
      const z = spar.side * (hull.beam + spar.out);
      const dx = (Math.cos(spar.yaw) * spar.length) / 2;
      const dz = (spar.side * Math.sin(spar.yaw) * spar.length) / 2;
      const on = spar.over || 0;
      const lift = (px, pz) => lying(px, pz, spar.radius, spar.sink).map((v, i) => (i === 1 ? v + on : v));
      pushCylinder(plan.logs, ORIGIN, lift(x - dx, z - dz), lift(x + dx, z + dz), spar.radius, logPaint, { sides: 10, tile: hull.logs.tile, taper: spar.taper });
    }
    this.hullDrape(plan, hull, beach.drape);
    for (const rope of beach.ropes) {
      const from = plan.hullMastTops[rope.mast];
      const x = this.hullA(hull, rope.at);
      const z = rope.side * (hull.beam + rope.out);
      if (from) this.hullRope(plan, hull, from, [x, plan.groundAt(x, z) + 0.03, z], rope.sag);
    }
    const level = Number.isFinite(plan.seaLevel) ? plan.seaLevel - plan.top : -Infinity;
    const planks = beach.planks;
    for (let i = 0; i < planks.count; i++) {
      const x = between(rng, planks.along);
      const side = rng() < planks.near ? 1 : -1;
      const z = side * (hull.beam + between(rng, planks.out));
      const ground = plan.groundAt(x, z);
      if (ground < level - planks.wet) continue;
      const length = between(rng, planks.length);
      const slot = Math.floor(rng() * hull.planks.texturePlanks);
      const shift = rng();
      const uvMap = (u, v, spanU, spanV) => {
        const along = spanU >= spanV ? u : v;
        const across = spanU >= spanV ? v / spanV : u / spanU;
        return [(slot + 0.08 + 0.84 * across) / hull.planks.texturePlanks, along / hull.planks.tile + shift];
      };
      pushBox(plan.planks, {
        center: [x, ground + planks.thickness * 0.3, z],
        size: [length, planks.thickness, planks.width],
        yaw: rng() * Math.PI,
        tiltX: (rng() - 0.5) * 0.15,
        tiltZ: (rng() - 0.5) * 0.15,
        uvMap,
      }, this.hullPaint(plan, hull.planks.tint, hull.planks.shadeSpread, beach.moss), hull.planks.tile);
    }
    const fallen = hull.fallenMast;
    const side = fallen.side;
    const x0 = this.hullA(hull, fallen.at);
    const z0 = side * (hull.beam + fallen.out);
    const yaw = fallen.yaw + (rng() - 0.5) * 0.2;
    const x1 = x0 + Math.cos(yaw) * fallen.length;
    const z1 = z0 + side * Math.sin(yaw) * fallen.length;
    pushCylinder(plan.logs, ORIGIN, lying(x0, z0, fallen.radius, fallen.sink), lying(x1, z1, fallen.radius, fallen.sink), fallen.radius, this.hullLogPaint(plan, hull, fallen.moss), { sides: 12, tile: hull.logs.tile, taper: 0.3 });
    const cfg = hull.cannons;
    for (const spot of cfg.sand) {
      const x = this.hullA(hull, spot.at);
      const z = spot.side * (hull.beam + spot.out);
      const dx = Math.cos(spot.yaw) * cfg.length;
      const dz = Math.sin(spot.yaw) * cfg.length;
      this.hullCannon(plan, hull, lying(x - dx / 2, z - dz / 2, cfg.radius, cfg.sink), lying(x + dx / 2, z + dz / 2, cfg.radius, cfg.sink));
    }
  },

  hullDrape(plan, hull, drape) {
    const x0 = this.hullA(hull, drape.at);
    const z0 = drape.side * (hull.beam + drape.out);
    const [w, d] = drape.size;
    const [cy, sy] = [Math.cos(drape.yaw), Math.sin(drape.yaw)];
    const spars = hull.beach.spars.map((spar) => {
      const x = this.hullA(hull, spar.at);
      const z = spar.side * (hull.beam + spar.out);
      return { x, z, dx: Math.cos(spar.yaw), dz: spar.side * Math.sin(spar.yaw), half: spar.length / 2, top: spar.radius * 2 + (spar.over || 0) };
    });
    const buffer = createBuffer();
    const paint = (x, y, z, up) => plan.paint([0.92, 0.9, 0.85], x, y - plan.groundAt(x, z), z, up, hull.beach.moss, hull.weather);
    pushSheet(buffer, DRAPE_COLS, DRAPE_ROWS, (u, v) => {
      const lu = (u - 0.5) * w;
      const lv = (v - 0.5) * d;
      const x = x0 + lu * cy - lv * sy;
      const z = z0 + lu * sy + lv * cy;
      let lift = drape.lift + Math.sin(u * 9 + v * 4) * drape.wrinkle;
      for (const spar of spars) {
        const t = Math.max(-spar.half, Math.min(spar.half, (x - spar.x) * spar.dx + (z - spar.z) * spar.dz));
        const gap = Math.hypot(x - spar.x - spar.dx * t, z - spar.z - spar.dz * t);
        lift = Math.max(lift, spar.top * Math.exp(-((gap / drape.fall) ** 2)));
      }
      return [x, plan.groundAt(x, z) + lift, z];
    }, paint);
    this.hullSheet(plan, buffer, 'drape', hull.masts.find((mast) => mast.sail).sail.colors);
  },
};
