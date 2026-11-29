// Část staveb: kapitánova kajuta pod zadní nástavbou vraku — rozbitý nábytek: sesunutý stůl, převržená a rozlámaná
// židle, zhroucené lůžko, truhla bez víka a stěny, sud s uvolněnými dužinami, rozbitá láhev a prkna po podlaze.
// Patří k BuildingSystem (sdílí jeho this), volá se z ozdob zádě v buildingHullTrim.js.
import { pushSweep, pushCylinder } from '../../utils/buildingGeometry.js';
import { pushBottle } from '../../utils/pirateTrinkets.js';
import { FURNITURE_STYLES } from '../../data/catalogs/furniture.js';
import { between } from './buildingHull.js';

const ORIGIN = { x: 0, y: 0, z: 0 };
const FLAT_UV = () => [0, 0];
const sub = (p, q) => [0, 1, 2].map((i) => p[i] - q[i]);
const cross = ([ax, ay, az], [bx, by, bz]) => [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
const unit = (v) => {
  const length = Math.hypot(...v) || 1;
  return v.map((value) => value / length);
};

export default {
  hullCabin(plan, hull) {
    const cfg = hull.sternDress.cabin;
    const wood = () => this.hullPaint(plan, cfg.tint, cfg.shadeSpread);
    this.hullCabinTable(plan, hull, cfg.table, wood());
    this.hullCabinChairs(plan, hull, cfg.chairs, wood);
    this.hullCabinBunk(plan, hull, cfg.bunk, wood());
    this.hullCabinChest(plan, hull, cfg.chest);
    this.hullCabinBarrel(plan, hull, cfg.barrel, wood);
    const [x, y, z] = this.hullCabinPoint(plan, hull, this.hullCabinSpot(hull, cfg.bottle), [0, 0, 0]);
    pushBottle(plan.painted, FURNITURE_STYLES.bottle, { x, y, z, yaw: plan.rng() * Math.PI * 2 }, null, true);
    this.hullCabinDebris(plan, hull, cfg.debris, wood);
  },

  hullCabinSpot(hull, [d, c], extra = {}) {
    return { a: this.hullA(hull, 0) - d, c, yaw: 0, tip: 0, lift: 0, ...extra };
  },

  hullCabinPoint(plan, hull, spot, [x, y, z]) {
    const [ct, st, cy, sy] = [Math.cos(spot.tip), Math.sin(spot.tip), Math.cos(spot.yaw), Math.sin(spot.yaw)];
    const [tx, ty] = [x * ct - y * st, x * st + y * ct];
    const a = spot.a - (tx * cy - z * sy);
    return plan.hullFrame(a, (spot.base ?? this.hullDeckHeight(hull, this.hullS(hull, a))) + spot.lift + ty, spot.c + tx * sy + z * cy);
  },

  hullCabinBeam(plan, hull, spot, p0, p1, [width, thick], paint, { flat = true, buffer = plan.planks } = {}) {
    const dir = unit(sub(p1, p0));
    let u = unit(cross(dir, Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    let v = cross(dir, u);
    if (!flat) [u, v] = [v, u];
    const ring = (p, along) => ({
      points: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => this.hullCabinPoint(plan, hull, spot, [0, 1, 2].map((k) => p[k] + (u[k] * i * width) / 2 + (v[k] * j * thick) / 2))),
      along,
    });
    pushSweep(buffer, [ring(p0, 0), ring(p1, Math.hypot(...sub(p1, p0)))], paint, buffer === plan.planks ? this.hullUv(plan, hull.planks) : FLAT_UV);
  },

  hullCabinTable(plan, hull, cfg, paint) {
    const style = FURNITURE_STYLES.table;
    const [w, h, d] = style.size;
    const spot = this.hullCabinSpot(hull, cfg.at, { yaw: cfg.yaw });
    const beam = (p0, p1, size) => this.hullCabinBeam(plan, hull, spot, p0, p1, size, paint);
    const legX = w / 2 - style.inset;
    const legZ = d / 2 - style.inset;
    const topAt = (x) => style.top / 2 + ((x + w / 2) / (legX + w / 2)) * (h - style.top);
    const count = Math.max(2, Math.round(d / style.plank));
    const width = d / count;
    for (let k = 0; k < count; k++) {
      const z = -d / 2 + width * (k + 0.5);
      if (k === cfg.loose) {
        beam([-w * 0.3, style.top / 2, d / 2 + 0.3], [w * 0.55, style.top / 2, d / 2 + 0.45], [width - 0.01, style.top]);
        continue;
      }
      const end = k === cfg.snapped ? 0.1 : w / 2;
      beam([-w / 2, topAt(-w / 2), z], [end, topAt(end), z], [width - 0.008, style.top]);
    }
    for (const z of [-legZ, legZ]) beam([legX, 0, z], [legX, topAt(legX) - style.top / 2, z], [style.leg, style.leg]);
    beam([-0.1, style.leg / 2, -d / 2 - 0.25], [0.55, style.leg / 2, -d / 2 - 0.45], [style.leg, style.leg]);
    beam([-legX, 0, legZ], [-legX + 0.04, 0.2, legZ], [style.leg, style.leg]);
  },

  hullCabinChairs(plan, hull, chairs, wood) {
    const style = FURNITURE_STYLES.chair;
    const [cw, ch, cd] = style.size;
    const lx = cw / 2 - style.leg / 2;
    const lz = cd / 2 - style.leg / 2;
    const back = ch - style.seat;
    const leg = [style.leg, style.leg];
    const [tipped, smashed] = chairs;
    let spot = this.hullCabinSpot(hull, tipped.at, { yaw: tipped.yaw, tip: Math.PI / 2, lift: lz + style.leg / 2 });
    let paint = wood();
    let beam = (p0, p1, size, flat) => this.hullCabinBeam(plan, hull, spot, p0, p1, size, paint, { flat });
    beam([-cd / 2, style.seat, 0], [cd / 2, style.seat, 0], [cw, style.top]);
    for (const [x, z] of [[-lz, -lx], [-lz, lx], [lz, -lx]]) beam([x, 0, z], [x, style.seat, z], leg);
    for (const z of [-lx, lx]) beam([-lz, style.seat, z], [-lz, ch, z], leg);
    const slat = style.seat + back * style.slats[1];
    beam([-lz, slat, -lx], [-lz, slat, lx], [style.slat, style.leg * 0.6], false);
    spot = this.hullCabinSpot(hull, smashed.at, { yaw: smashed.yaw });
    paint = wood();
    beam = (p0, p1, size, flat) => this.hullCabinBeam(plan, hull, spot, p0, p1, size, paint, { flat });
    beam([-cd / 2, style.top / 2 + 0.03, 0], [cd / 2, style.top / 2, 0], [cw, style.top]);
    beam([0.3, style.leg / 2, 0.35], [0.72, style.leg / 2, 0.2], leg);
    beam([-0.5, style.leg / 2, -0.2], [-0.4, style.leg / 2, 0.22], leg);
    for (const z of [-lx, lx]) beam([-0.4, style.leg / 2, z], [-0.4 - back, style.leg / 2, z + 0.06], leg);
    beam([-0.65, style.leg + 0.01, -cw / 2], [-0.62, style.leg + 0.01, cw / 2], [style.slat, style.leg * 0.6]);
  },

  hullCabinBunk(plan, hull, cfg, paint) {
    const { rng } = plan;
    const [bl, bh, bw] = cfg.size;
    const spot = this.hullCabinSpot(hull, cfg.at);
    const beam = (p0, p1, size, flat) => this.hullCabinBeam(plan, hull, spot, p0, p1, size, paint, { flat });
    beam([-bl / 2, 0, 0], [-bl / 2, cfg.end, 0], [bw, cfg.frame]);
    beam([bl / 2 + 0.05, cfg.frame / 2, 0], [bl / 2 + 0.05 + cfg.end, cfg.frame / 2, 0.08], [bw, cfg.frame]);
    beam([-bl / 2 + cfg.frame, bh, bw / 2], [bl / 2, cfg.board / 2, bw / 2 + 0.05], [cfg.board, cfg.frame], false);
    beam([-bl / 2 + cfg.frame, cfg.board / 2, -bw / 2 - 0.1], [0.1, cfg.board / 2, -bw / 2 - 0.2], [cfg.board, cfg.frame], false);
    beam([0.2, cfg.frame / 2, -bw / 2 - 0.45], [0.95, cfg.frame / 2, -bw / 2 - 0.3], [cfg.board, cfg.frame]);
    for (let k = 0; k < cfg.slats; k++) {
      if (rng() < cfg.slatMissing) continue;
      const x = -bl / 2 + 0.25 + (k * (bl - 0.4)) / cfg.slats;
      beam([x, cfg.slat[1] / 2, -bw / 2 + 0.05], [x + (rng() - 0.5) * 0.4, cfg.slat[1] / 2, bw / 2 - 0.05], cfg.slat);
    }
  },

  hullCabinChest(plan, hull, cfg) {
    const style = FURNITURE_STYLES.chest;
    const [kw, kh, kd] = style.size;
    const body = kh - style.lid;
    const th = cfg.wall;
    const spot = this.hullCabinSpot(hull, cfg.at, { yaw: cfg.yaw });
    const paint = this.hullPaint(plan, style.tint, 0.1);
    const iron = this.hullPaint(plan, style.iron, 0.1);
    const beam = (p0, p1, size, flat) => this.hullCabinBeam(plan, hull, spot, p0, p1, size, paint, { flat });
    beam([-kw / 2, th / 2, 0], [kw / 2, th / 2, 0], [kd, th]);
    for (const z of [-kd / 2 + th / 2, kd / 2 - th / 2]) beam([-kw / 2, body / 2, z], [kw / 2, body / 2, z], [body, th], false);
    beam([-kw / 2 + th / 2, 0, 0], [-kw / 2 + th / 2, body, 0], [kd - th * 2, th]);
    beam([kw / 2 + 0.1, th / 2, -kd / 2 + 0.1], [kw / 2 + 0.16, th / 2, kd / 2 - 0.05], [body, th]);
    beam([-kw / 2, style.lid / 2, kd / 2 + 0.35], [kw / 2, style.lid / 2 + 0.04, kd / 2 + 0.5], [kd, style.lid]);
    for (const x of style.bands) {
      this.hullCabinBeam(plan, hull, spot, [x * kw, 0, kd / 2 + 0.006], [x * kw, body, kd / 2 + 0.006], [0.035, 0.012], iron, { flat: false, buffer: plan.painted });
    }
  },

  hullCabinBarrel(plan, hull, cfg, wood) {
    const spot = this.hullCabinSpot(hull, cfg.at, { yaw: cfg.yaw });
    const end = (x) => this.hullCabinPoint(plan, hull, spot, [x, cfg.radius, 0]);
    pushCylinder(plan.planks, ORIGIN, end(-cfg.length / 2), end(cfg.length / 2), cfg.radius, wood(), { sides: 12, tile: 1, bulge: 0.12 });
    const paint = wood();
    for (const [x0, z0, x1, z1] of cfg.staves) {
      this.hullCabinBeam(plan, hull, spot, [x0, cfg.stave[1] / 2, z0], [x1, cfg.stave[1] / 2, z1], cfg.stave, paint);
    }
  },

  hullCabinDebris(plan, hull, cfg, wood) {
    const { rng } = plan;
    const [dSpan, cSpan] = cfg.area;
    for (let i = 0; i < cfg.count; i++) {
      const spot = this.hullCabinSpot(hull, [between(rng, dSpan), between(rng, cSpan)], { yaw: rng() * Math.PI });
      const length = between(rng, cfg.length);
      const size = [between(rng, cfg.width), cfg.thick];
      const lean = rng() < cfg.leaning ? between(rng, [0.1, 0.3]) : 0;
      this.hullCabinBeam(plan, hull, spot, [-length / 2, cfg.thick / 2, 0], [length / 2, cfg.thick / 2 + lean, 0], size, wood());
    }
  },
};
