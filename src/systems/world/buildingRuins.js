// Část staveb: zarostlé kamenné ruiny — oblouky (i zřícené), pahýly sloupů, zdi (buildingRuinWalls.js), rozbitá dlažba,
// schody mezi terasami, oltář a spadané kameny, vše prorostlé kapradím a liánami. Patří k BuildingSystem (sdílí jeho this).
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { pick, rngIn } from '../../utils/rng.js';
import { pushBox } from '../../utils/buildingGeometry.js';

const TAU = Math.PI * 2;
const BLOCK_HALF_PAD = 0.04;

function part(plan, key, at, scale, yaw = 0, pitch = 0, roll = 0) {
  plan.wallPanels.push({
    key,
    at: Vector3.FromArray(at),
    size: Vector3.FromArray(scale),
    turn: Matrix.RotationYawPitchRoll(yaw, pitch, roll),
    shade: 1 - plan.rng() * plan.stone.wall.shadeSpread,
  });
}

function debrisBlock(plan, key, at, size, yaw, pitch = 0, roll = 0) {
  part(plan, key, at, [size[0] / 0.34, size[1] / 0.19, size[2] / 0.28], yaw, pitch, roll);
}

function stepBlock(plan, x, top, z, width, height, depth, yaw) {
  const tilt = plan.stone.tilt * 0.4;
  const pitch = (plan.rng() - 0.5) * tilt;
  const roll = (plan.rng() - 0.5) * tilt;
  const key = pick(plan.rng, ['step0', 'step1', 'step2']);
  part(plan, key, [x, top - height, z], [width / 0.66, height / 0.23, depth / 0.38], yaw + (plan.rng() - 0.5) * 0.025, pitch, roll);
}

export default {
  buildRuins(plan, ruins) {
    plan.stone = ruins;
    plan.wallPanels = [];
    plan.ruinLevels = Object.fromEntries(Object.entries(ruins.levels).map(([name, [x, z]]) => [name, plan.groundAt(x, z)]));
    for (const stairs of ruins.stairs) this.ruinStairs(plan, ruins, stairs);
    for (const paving of ruins.paving) this.ruinPaving(plan, ruins, paving);
    for (const wall of ruins.walls) this.ruinWall(plan, ruins, wall);
    for (const arch of ruins.arches) this.ruinArch(plan, ruins, arch);
    for (const column of ruins.columns) this.ruinColumn(plan, ruins, column);
    for (const altar of ruins.altars) this.ruinAltar(plan, ruins, altar);
    this.ruinRubble(plan, ruins);
    this.ruinWallMesh(plan, ruins);
    for (const [x, z] of ruins.fireflies || []) this.addLife(plan, 'firefly', [[x, plan.groundAt(x, z), z]]);
  },

  ruinLevel(plan, name) {
    return plan.ruinLevels[name];
  },

  ruinLine(wall) {
    const [x0, z0] = wall.from;
    const [x1, z1] = wall.to;
    const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
    const length = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
    const start = alongX ? Math.min(x0, x1) : Math.min(z0, z1);
    const at = alongX ? z0 : x0;
    const point = (s, out = 0) => (alongX ? [start + s, at + out] : [at + out, start + s]);
    return { alongX, length, start, at, point };
  },

  ruinGrowChance(plan, ruins, x, z, chance) {
    const reach = plan.growth.nearWall;
    const near = ruins.walls.some((wall) => {
      const [x0, z0] = wall.from;
      const [x1, z1] = wall.to;
      const length = Math.hypot(x1 - x0, z1 - z0) || 1;
      const t = Math.max(0, Math.min(1, ((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / (length * length)));
      return Math.hypot(x - (x0 + (x1 - x0) * t), z - (z0 + (z1 - z0) * t)) < reach + wall.thickness / 2;
    });
    return near ? chance : chance * plan.growth.open;
  },

  ruinCornerGrowth(plan, wall, line) {
    const corner = plan.growth && plan.growth.corner;
    if (!corner) return;
    const { rng } = plan;
    for (const s of [0, line.length]) {
      const inward = s === 0 ? 1 : -1;
      for (const side of wall.faces || [-1, 1]) {
        for (let i = 0; i < corner.count; i += 1) {
          const along = s + inward * rngIn(rng, [0, corner.radius]);
          const [x, z] = line.point(along, side * (wall.thickness / 2 + rngIn(rng, [0, corner.radius])));
          if (this.ruinOnStairs(plan, x, z)) continue;
          this.addGrassSpot(plan, x, plan.groundAt(x, z), z, pick(rng, corner.species), rngIn(rng, corner.size));
        }
      }
    }
  },

  ruinVine(plan, ruins, line, s, top, wall) {
    const { rng } = plan;
    const faces = wall.faces || [-1, 1];
    const side = pick(rng, faces);
    const [x, z] = line.point(s + (rng() - 0.5) * 0.3, side * (wall.thickness / 2 + ruins.vines.gap));
    const ground = plan.groundAt(x, z);
    if (top - ground < ruins.vines.minDrop) return;
    const dirX = line.alongX ? 0 : side;
    const dirZ = line.alongX ? side : 0;
    this.addVineAnchor(plan, x, top, z, dirX, dirZ, top - ground, 1, 'wall');
  },

  ruinWallGrowth(plan, wall, line) {
    const growth = plan.growth;
    if (!growth) return;
    const { rng } = plan;
    const foot = growth.foot;
    for (let s = 0; s <= line.length; s += foot.step) {
      if (rng() > foot.chance) continue;
      const side = rng() < 0.5 ? -1 : 1;
      if (wall.faces && !wall.faces.includes(side)) continue;
      const [x, z] = line.point(s + (rng() - 0.5) * foot.step, side * (wall.thickness / 2 + rngIn(rng, foot.out)));
      if (this.ruinOnStairs(plan, x, z)) continue;
      this.addGrassSpot(plan, x, plan.groundAt(x, z), z, pick(rng, foot.species), rngIn(rng, foot.size));
    }
  },

  ruinStone(plan, center, size, yaw, tint, extra = 0, loose = 1) {
    const { rng } = plan;
    const tilt = plan.stone.tilt * loose;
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

  ruinFallen(plan, ruins, line, s, thickness, size) {
    const { rng } = plan;
    const fallen = ruins.fallen;
    const side = rng() < 0.5 ? -1 : 1;
    const [x, z] = line.point(s + (rng() - 0.5) * 0.6, side * (thickness / 2 + rngIn(rng, fallen.out)));
    this.ruinLoose(plan, ruins, x, z, size.map((value) => value * rngIn(rng, fallen.size)));
  },

  ruinLoose(plan, ruins, x, z, size) {
    const { rng } = plan;
    const fallen = ruins.fallen;
    if (this.ruinOnStairs(plan, x, z)) return;
    const yaw = rng() * TAU;
    const pitch = (rng() - 0.5) * fallen.tilt;
    const roll = (rng() - 0.5) * fallen.tilt;
    const key = pick(rng, ['debris0', 'debris1']);
    const y = plan.groundAt(x, z) - size[1] * (fallen.sink + rng() * 0.08);
    debrisBlock(plan, key, [x, y, z], size, yaw, pitch, roll);
    if (plan.growth && rng() < this.ruinGrowChance(plan, ruins, x, z, plan.growth.fallen.chance)) {
      this.addGrassSpot(plan, x + (rng() - 0.5) * 0.6, plan.groundAt(x, z), z + (rng() - 0.5) * 0.6, pick(rng, plan.growth.fallen.species), rngIn(rng, plan.growth.fallen.size));
    }
  },

  ruinArch(plan, ruins, arch) {
    const { rng } = plan;
    const cfg = ruins.arch;
    const [cx, cz] = arch.at;
    const across = arch.alongX ? [1, 0] : [0, 1];
    const place = (s, y, out = 0) => [cx + across[0] * s - across[1] * out, y, cz + across[1] * s + across[0] * out];
    const yaw = arch.alongX ? 0 : -Math.PI / 2;
    const groundBeside = (s) => {
      const [x, , z] = place(s, 0);
      return plan.groundAt(x, z);
    };
    const ground = Math.min(groundBeside(-arch.span / 2), groundBeside(arch.span / 2));
    const spring = ground + arch.spring;
    const thickness = arch.thickness;
    const pillarCenters = [-(arch.span / 2 + cfg.pillar / 2), arch.span / 2 + cfg.pillar / 2];
    pillarCenters.forEach((s, side) => {
      const standing = side === 0 ? arch.left ?? 1 : arch.right ?? 1;
      const [px, , pz] = place(s, 0);
      const foot = plan.groundAt(px, pz) - ruins.block.sink;
      const height = (spring - foot) * standing;
      part(plan, 'pier', [px, foot, pz], [cfg.pillar / 0.62, height / 1.7, thickness / 0.75], yaw);
      const along = arch.alongX ? px : pz;
      plan.blocks.push({
        alongX: arch.alongX,
        at: arch.alongX ? cz : cx,
        from: along - cfg.pillar / 2,
        to: along + cfg.pillar / 2,
        bottom: foot - 1,
        top: foot + height,
        half: thickness / 2 + BLOCK_HALF_PAD,
      });
      if (standing < 1) this.ruinFallenArch(plan, ruins, arch, place, s);
    });
    const radius = arch.span / 2 + cfg.voussoir / 2;
    const complete = !arch.keep;
    const scale = [arch.span / 1.5, (radius + cfg.voussoir / 2) / 1.13, thickness / 0.75];
    const center = [cx, spring, cz];
    part(plan, 'arch_fragment', center, scale, yaw + (complete || arch.keep[0] > 0 ? 0 : Math.PI));
    if (complete) {
      part(plan, 'arch_rest', center, scale, yaw);
    } else {
      const count = Math.round(Math.PI * radius * (1 - arch.keep[1] + arch.keep[0]) / cfg.stone);
      for (let i = 0; i < count; i += 1) {
        if (rng() >= 0.8) continue;
        const s = (rng() - 0.5) * arch.span * 1.6;
        const out = (rng() < 0.5 ? -1 : 1) * rngIn(rng, [0.4, 1.6]);
        const [x, , z] = place(s, 0, out);
        this.ruinLoose(plan, ruins, x, z, [cfg.stone, cfg.voussoir, thickness * 0.9]);
      }
    }
    const capY = spring + radius + cfg.voussoir / 2;
    if (complete && rng() < ruins.vines.chance * 2) {
      const [vx, , vz] = place(0, 0, thickness / 2 + ruins.vines.gap);
      this.addVineAnchor(plan, vx, capY, vz, -across[1], across[0], (capY - plan.groundAt(vx, vz)) * 0.6, 1, 'wall');
    }
    if (complete && arch.cap) {
      for (let s = -radius; s < radius - 0.1; s += cfg.capStone) {
        const length = Math.min(cfg.capStone, radius - s) - ruins.block.gap;
        if (rng() < cfg.capMissing) continue;
        const [x, , z] = place(s + length / 2, 0);
        stepBlock(plan, x, capY + cfg.cap, z, length, cfg.cap, thickness * 0.9, yaw);
      }
    }
  },

  ruinFallenArch(plan, ruins, arch, place, s) {
    const { rng } = plan;
    const cfg = ruins.arch;
    for (let i = 0; i < 3; i += 1) {
      const [x, , z] = place(s + (rng() - 0.5) * 1.4, 0, (rng() < 0.5 ? -1 : 1) * rngIn(rng, [0.3, 1.4]));
      this.ruinLoose(plan, ruins, x, z, [cfg.pillar, ruins.block.course, arch.thickness]);
    }
  },

  ruinColumn(plan, ruins, column) {
    const { rng } = plan;
    const cfg = ruins.column;
    const [x, z] = column.at;
    const ground = plan.groundAt(x, z);
    const width = cfg.radius / 0.26;
    part(plan, 'base', [x, ground - 0.05, z], [width, cfg.plinth / 0.34, width], rng() * 0.2);
    if (column.fallen !== undefined) {
      const dir = column.fallen;
      let along = cfg.radius * 1.6;
      for (let i = 0; i < column.drums; i += 1) {
        const length = cfg.drum * (1 + (rng() - 0.5) * 0.2);
        const gap = rng() < 0.4 ? rngIn(rng, [0.1, 0.4]) : 0.03;
        const sx = x + Math.cos(dir + (rng() - 0.5) * 0.15) * (along + length / 2);
        const sz = z + Math.sin(dir + (rng() - 0.5) * 0.15) * (along + length / 2);
        const lay = plan.groundAt(sx, sz) + cfg.radius * 0.75;
        const turn = dir + (rng() - 0.5) * 0.3;
        const half = [Math.cos(turn) * length / 2, Math.sin(turn) * length / 2];
        part(plan, `drum${i % 3}`, [sx - half[0], lay, sz - half[1]], [width, length / 0.54, width], Math.PI / 2 - turn, Math.PI / 2);
        along += length + gap;
      }
      return;
    }
    let y = ground + cfg.plinth - 0.05;
    const top = ground + column.height;
    const drums = Math.max(1, Math.round((top - y) / cfg.drum));
    const length = (top - y) / drums;
    for (let i = 0; i < drums; i += 1) {
      const key = !column.capital && i === drums - 1 ? 'broken' : `drum${i % 3}`;
      const taper = width * (1 - (y - ground) * 0.015);
      part(plan, key, [x, y, z], [taper, length / 0.54, taper], rng() * TAU);
      y += length;
    }
    if (column.capital) {
      part(plan, 'capital', [x, y, z], [width, cfg.capital / 0.28, width], rng() * 0.3);
      y += cfg.capital;
    }
    plan.blocks.push({ alongX: true, at: z, from: x - cfg.radius, to: x + cfg.radius, bottom: ground - 1, top: y, half: cfg.radius + BLOCK_HALF_PAD });
    if (plan.growth && y - ground > 0.8) {
      this.addVineAnchor(plan, x + cfg.radius + 0.04, y, z, 1, 0, y - ground, ruins.vines.chance * 2, 'wall');
    }
  },

  ruinPaving(plan, ruins, paving) {
    const { rng } = plan;
    const cfg = ruins.slab;
    const [x0, z0, x1, z1] = paving.area;
    const level = paving.level ? this.ruinLevel(plan, paving.level) : null;
    for (let x = x0; x < x1 - 0.1; x += cfg.size) {
      const w = Math.min(cfg.size, x1 - x);
      let z = z0 - rng() * cfg.size * 0.5;
      while (z < z1 - 0.1) {
        const d = Math.min(cfg.size * (0.7 + rng() * 0.7), z1 - z);
        const from = Math.max(z, z0);
        const cx = x + w / 2;
        const cz = (from + z + d) / 2;
        const depth = z + d - from;
        z += d;
        if (depth < 0.15) continue;
        if (this.ruinOnStairs(plan, cx, cz)) continue;
        const ground = plan.groundAt(cx, cz);
        const bare = paving.fade ? Math.max(0, (cx - paving.fade[0]) / (paving.fade[1] - paving.fade[0])) : 0;
        if (rng() < paving.missing + bare * (1 - paving.missing)) {
          if (plan.growth && rng() < this.ruinGrowChance(plan, ruins, cx, cz, plan.growth.holes.chance)) this.addGrassSpot(plan, cx, ground, cz, pick(rng, plan.growth.holes.species), rngIn(rng, plan.growth.holes.size));
          continue;
        }
        const sink = rng() < cfg.cracked ? rngIn(rng, [0.3, 1]) * cfg.sink : 0;
        const topY = (level === null ? ground : Math.max(ground, level)) + cfg.lift - sink;
        const gx = (plan.groundAt(cx + 0.3, cz) - plan.groundAt(cx - 0.3, cz)) / 0.6;
        const gz = (plan.groundAt(cx, cz + 0.3) - plan.groundAt(cx, cz - 0.3)) / 0.6;
        const thick = cfg.thickness + Math.max(0, topY - ground);
        const roll = level === null ? Math.atan(gx) : (rng() - 0.5) * cfg.tilt;
        const pitch = level === null ? -Math.atan(gz) : (rng() - 0.5) * cfg.tilt;
        const key = pick(rng, ['tile0', 'tile1', 'tile2', 'tile3']);
        const scale = [(w - cfg.gap) / 0.78, thick / 0.15, (depth - cfg.gap) / 0.78];
        part(plan, key, [cx, topY - thick, cz], scale, rng() < 0.5 ? 0 : Math.PI, pitch, roll);
      }
    }
  },

  ruinStairs(plan, ruins, stairs) {
    const { rng } = plan;
    const cfg = ruins.step;
    const high = this.ruinLevel(plan, stairs.from);
    const low = this.ruinLevel(plan, stairs.to);
    const count = Math.max(1, Math.round((high - low) / cfg.rise));
    const rise = (high - low) / count;
    const [sx, sz] = stairs.start;
    const [dx, dz] = stairs.dir;
    const half = stairs.width / 2;
    const rect = (r0, r1, y) => {
      const ax = sx + dx * r0 - dz * half;
      const az = sz + dz * r0 + dx * half;
      const bx = sx + dx * r1 + dz * half;
      const bz = sz + dz * r1 - dx * half;
      return { x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz), y };
    };
    plan.ruinStairRects = plan.ruinStairRects || [];
    const sillTop = high + (stairs.sill || 0);
    const landing = rect(-stairs.landing, 0, sillTop);
    plan.walk.push(landing);
    plan.ruinStairRects.push(landing);
    const pieces = Math.max(1, Math.round(stairs.width / cfg.piece));
    for (let i = 0; i < count; i += 1) {
      const top = high - rise * (i + 1);
      const r0 = i * cfg.run;
      const r1 = (i + 1) * cfg.run;
      const step = rect(r0, r1, top);
      plan.walk.push(step);
      plan.ruinStairRects.push(step);
      if (i === count - 1) continue;
      for (let p = 0; p < pieces; p += 1) {
        const s = -half + (stairs.width / pieces) * (p + 0.5);
        const x = sx + dx * (r0 + r1) / 2 - dz * s;
        const z = sz + dz * (r0 + r1) / 2 + dx * s;
        if (rng() < cfg.missing) continue;
        const foot = Math.min(plan.groundAt(x, z), low) - 0.2;
        const sink = rng() < cfg.cracked ? rngIn(rng, [0.3, 1]) * cfg.sink : 0;
        const along = r1 - r0 + cfg.nose;
        const width = stairs.width / pieces - ruins.block.gap;
        stepBlock(plan, x - dx * cfg.nose / 2, top - sink, z - dz * cfg.nose / 2, width, top - foot, along, Math.atan2(dx, dz));
      }
    }
    if (stairs.cheek) this.ruinStairCheeks(plan, ruins, stairs, count, rise, high, low);
    for (let p = 0; p < pieces; p += 1) {
      const s = -half + (stairs.width / pieces) * (p + 0.5);
      const x = sx - dx * stairs.landing / 2 - dz * s;
      const z = sz - dz * stairs.landing / 2 + dx * s;
      const foot = Math.min(plan.groundAt(x, z), high) - 0.4;
      stepBlock(plan, x, sillTop, z, stairs.width / pieces - ruins.block.gap, sillTop - foot, stairs.landing, Math.atan2(dx, dz));
    }
  },

  ruinStairCheeks(plan, ruins, stairs, count, rise, high, low) {
    const { rng } = plan;
    const cfg = ruins.step;
    const cheek = stairs.cheek;
    const [sx, sz] = stairs.start;
    const [dx, dz] = stairs.dir;
    const alongX = dx !== 0;
    const out = stairs.width / 2 + cheek.thickness / 2;
    const course = ruins.block.course;
    for (const side of [-1, 1]) {
      for (let r = -stairs.landing; r < count * cfg.run - 1e-3; r += cheek.length) {
        const r1 = Math.min(count * cfg.run, r + cheek.length);
        const mid = (r + r1) / 2;
        const stepTop = mid < 0 ? high : high - rise * (Math.floor(mid / cfg.run) + 1);
        const top = Math.max(low, stepTop) + rngIn(rng, cheek.rise);
        const x = sx + dx * mid - dz * side * out;
        const z = sz + dz * mid + dx * side * out;
        const foot = Math.min(plan.groundAt(x, z), low) - ruins.block.sink;
        for (let y = foot; y < top - 0.05; y += course) {
          const height = Math.min(course, top - y);
          const length = r1 - r - ruins.block.gap;
          const cap = y + course >= top && height > course * 0.5;
          const key = cap ? 'cheek_cap' : pick(rng, ['cheek_0', 'cheek_1', 'cheek_2']);
          const width = cap ? 0.7 : 0.67;
          const depth = cap ? 0.44 : 0.42;
          const yaw = (alongX ? 0 : Math.PI / 2) + (rng() < 0.5 ? Math.PI : 0);
          const tilt = ruins.tilt * (cap ? 1.5 : 0.4);
          const scale = [length / width, (height - ruins.block.gap) / 0.33, cheek.thickness / depth];
          part(plan, key, [x, y + ruins.block.gap / 2, z], scale, yaw, (rng() - 0.5) * tilt, (rng() - 0.5) * tilt);
        }
        const along = alongX ? x : z;
        plan.blocks.push({
          alongX,
          at: alongX ? z : x,
          from: along - (r1 - r) / 2,
          to: along + (r1 - r) / 2,
          bottom: foot - 1,
          top,
          half: cheek.thickness / 2 + BLOCK_HALF_PAD,
        });
      }
    }
  },

  ruinOnStairs(plan, x, z) {
    return (plan.ruinStairRects || []).some((r) => x > r.x0 - 0.15 && x < r.x1 + 0.15 && z > r.z0 - 0.15 && z < r.z1 + 0.15);
  },

  ruinAltar(plan, ruins, altar) {
    const { rng } = plan;
    const [x, z] = altar.at;
    const ground = plan.groundAt(x, z);
    let y = ground - 0.1;
    if (altar.model) {
      const [width, height, depth] = altar.model === 'altar_sun' ? [1.4, 0.89, 1] : [0.9, 0.58, 0.7];
      const [w, h, d] = altar.size;
      part(plan, altar.model, [x, y, z], [w / width, h / height, d / depth], altar.yaw);
      y += h;
    }
    for (const [w, h, d, moss] of altar.tiers || []) {
      const tilt = y > ground + 0.5 ? 0.06 : 0.01;
      pushBox(plan.stones, {
        center: [x, y + h / 2, z],
        size: [w, h, d],
        yaw: altar.yaw + (rng() - 0.5) * 0.08,
        tiltX: (altar.lean || 0) + (rng() - 0.5) * tilt,
        tiltZ: (rng() - 0.5) * tilt,
        taper: altar.taper,
        slant: altar.slant,
        shiftU: rng(),
        shiftV: rng(),
      }, this.stonePaint(plan, ruins.slabTint, moss), ruins.tile);
      y += h;
    }
    if (altar.socket) this.ruinSocket(plan, ruins, altar, y);
    const [w0, , d0] = altar.size || altar.tiers[0];
    const reach = Math.max(w0, d0) / 2;
    plan.blocks.push({ alongX: true, at: z, from: x - reach, to: x + reach, bottom: ground - 1, top: y, half: reach });
  },

  ruinSocket(plan, ruins, altar, y) {
    const { size, rim, height } = altar.socket;
    const [x, z] = altar.at;
    const reach = (size + rim) / 2;
    const long = size + rim * 2;
    const sides = [[-reach, 0, rim, long], [reach, 0, rim, long], [0, reach, size, rim], [size * 0.3, -reach, size * 0.4, rim]];
    for (const [sx, sz, w, d] of sides) {
      const cx = x + sx * Math.cos(altar.yaw) + sz * Math.sin(altar.yaw);
      const cz = z - sx * Math.sin(altar.yaw) + sz * Math.cos(altar.yaw);
      this.ruinStone(plan, [cx, y + height / 2 - 0.02, cz], [w, height, d], altar.yaw, ruins.slabTint, 0.1);
    }
  },

  ruinRubble(plan, ruins) {
    const { rng } = plan;
    for (const [x, z, width, tall, deep, yaw] of ruins.crypt?.debris || []) {
      debrisBlock(plan, pick(rng, ['debris0', 'debris1']), [x, -0.03, z], [width, tall, deep], yaw);
    }
    for (const pile of ruins.rubble) {
      for (let i = 0; i < pile.count; i += 1) {
        const a = rng() * TAU;
        const r = Math.sqrt(rng()) * pile.radius;
        const x = pile.at[0] + Math.cos(a) * r;
        const z = pile.at[1] + Math.sin(a) * r;
        const scale = rngIn(rng, ruins.fallen.size);
        this.ruinLoose(plan, ruins, x, z, [ruins.block.length * scale, ruins.block.course * scale, 0.5 * scale]);
      }
    }
  },
};
