// Část staveb: dům čarodějnice vrostlý do skály — křivá prkenná místnost, jejíž zadní stěnu tvoří skála, a vedle ní nižší přístavek
// z ulomené lodní zádě přes hranu. Uvnitř je krb s kotlem zasazený do skály a obchodní pult, od spací části ho dělí dřevěný oblouk; podlaha je schválně zvětralá a záplatovaná, okna jsou jen hrubé otvory s parapetem.
// Střecha má dvě různě vysoké části, před dveřmi stojí brána ze žeber a na terase je sušák.
// Horní díly stěn jsou samostatné, aby zevnitř zmizely jen ty u kamery. Patří k BuildingSystem (dostane ho jako první údaj).
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { createBuffer, pushCylinder, pushHoop, pushLimb, pushMossPad, pushSheet, pushSlab, flatPaint } from '../../utils/buildingGeometry.js';
import { pushSkull, pushCharm } from '../../utils/voodooCharms.js';
import { pushBottle } from '../../utils/pirateTrinkets.js';
import { FURNITURE_STYLES } from '../../data/catalogs/furniture.js';

const TAU = Math.PI * 2;
const ORIGIN = { x: 0, y: 0, z: 0 };
const BLOCK_STEP = 0.25;
const FLOOR_STRIP = 0.3;

const around = (angle, radius, y) => [Math.sin(angle) * radius, y, Math.cos(angle) * radius];
const shaded = (color, amount) => color.map((value) => value * amount);
const mix = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);

function agedPaint(plan, tint, spread = 0.3) {
  const base = shaded(tint, 1 + (plan.rng() - 0.5) * spread);
  return (x, y, z, up) => plan.paint(base, x, y, z, up);
}

function pole(plan, from, to, radius, tint, options = {}) {
  pushCylinder(plan.logs, ORIGIN, from, to, radius, agedPaint(plan, tint), { sides: 7, tile: 1.2, ...options });
}

function board(plan, corners, depth, tint, spread = 0.35) {
  const { rng, plankLook } = plan;
  const slot = Math.floor(rng() * plankLook.texturePlanks);
  const shift = rng();
  const length = Math.hypot(...corners[1].map((value, i) => value - corners[0][i]));
  pushSlab(plan.planks, corners, depth, agedPaint(plan, tint, spread), (across, along) => [(slot + 0.08 + 0.84 * across) / plankLook.texturePlanks, (along * length) / plankLook.tile + shift]);
}

function edgeOf(from, to, index) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const dir = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const out = [dir[1], -dir[0]];
  const alongX = Math.abs(out[1]) >= Math.abs(out[0]);
  const at = alongX ? (from[1] + to[1]) / 2 : (from[0] + to[0]) / 2;
  const point = (along, y, off = 0) => [from[0] + dir[0] * along + out[0] * off, y, from[1] + dir[1] * along + out[1] * off];
  return { from, to, length, dir, out, point, run: { side: `edge${index}`, alongX, at, outward: Math.sign(alongX ? out[1] : out[0]) } };
}

function roofHeight(roof, x, z) {
  const share = (axis, value) => {
    const values = roof.corners.map((corner) => corner[axis]);
    const [low, high] = [Math.min(...values), Math.max(...values)];
    return Math.sin(Math.PI * Math.min(1, Math.max(0, (value - low) / (high - low))));
  };
  return roof.plane[0] + roof.plane[1] * x + roof.plane[2] * z - roof.sag * share(0, x) * share(1, z);
}

const hallRoof = (roofs, x) => (x > roofs.split ? roofs.east : roofs.west);

function rowSpans(outline, z) {
  const hits = [];
  outline.forEach(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length];
    if ((az > z) !== (bz > z)) hits.push(ax + ((z - az) / (bz - az)) * (bx - ax));
  });
  hits.sort((a, b) => a - b);
  return Array.from({ length: hits.length >> 1 }, (_, i) => [hits[i * 2], hits[i * 2 + 1]]);
}

function buildFloorPatches(plan, wear, tint) {
  for (const [x, z, yaw, length, width] of wear.patches) {
    const [ux, uz, wx, wz] = [Math.sin(yaw) * length / 2, Math.cos(yaw) * length / 2, Math.cos(yaw) * width / 2, -Math.sin(yaw) * width / 2];
    const at = (u, w) => [x + ux * u + wx * w, 0.024, z + uz * u + wz * w];
    board(plan, [at(-1, -1), at(1, -0.9), at(0.96, 1), at(-0.97, 1)], [0, -0.022, 0], tint, 0.5);
    for (const [u, w] of [[-0.85, -0.6], [-0.85, 0.6], [0.85, -0.6], [0.85, 0.6]]) {
      const [nx, y, nz] = at(u, w);
      pushCylinder(plan.painted, ORIGIN, [nx, y, nz], [nx, y + 0.006, nz], 0.013, flatPaint(wear.nail), { sides: 6 });
    }
  }
}

function buildFloor(system, plan, floor, outline, wear) {
  const { rng } = plan;
  const low = Math.min(...outline.map((point) => point[1]));
  const high = Math.max(...outline.map((point) => point[1]));
  const between = ([from, to]) => from + rng() * (to - from);
  const piece = (a, b, z0, z1, y, tint) => {
    if (Math.abs(b[0] - a[0]) < 0.12) return;
    board(plan, [[a[0], y[0], z0], [b[0], y[1], z0], [b[1], y[1], z1], [a[1], y[0], z1]], [0, -floor.thickness, 0], tint, 0.45);
  };
  for (let z0 = low; z0 < high - 0.05;) {
    const z1 = Math.min(high, z0 + between(wear.plank));
    const slit = floor.gap * (1 + rng() * 1.6);
    for (const [from, to] of rowSpans(outline, (z0 + z1) / 2)) {
      const count = Math.max(1, Math.round((to - from) / between([1.5, 2.6])));
      const joints = Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * (i + (i > 0 && i < count ? (rng() - 0.5) * 0.5 : 0))) / count);
      for (let i = 0; i < count; i += 1) {
        const [a, b] = [joints[i] - (i ? -0.008 : 0.05), joints[i + 1] + (i < count - 1 ? -0.008 : 0.04)];
        const level = (rng() - 0.5) * floor.warp;
        const y = [level, rng() < wear.sunk ? level - wear.sink * rng() : level];
        const tint = rng() < wear.stained ? floor.tint.map((value, axis) => value * wear.stain[axis]) : floor.tint;
        const [front, back] = [z0 + slit, z1 - slit];
        if (rng() < wear.broken && b - a > 0.9) {
          const middle = a + (b - a) * (0.25 + rng() * 0.5);
          const half = between(wear.gap) / 2;
          const splinter = () => (rng() - 0.5) * 0.16;
          piece([a, a], [middle - half + splinter(), middle - half + splinter()], front, back, [y[0], y[0] - 0.02], tint);
          piece([middle + half + splinter(), middle + half + splinter()], [b, b], front, back, [y[1] - 0.02, y[1]], tint);
        } else piece([a, a], [b, b], front, back, y, tint);
      }
    }
    z0 = z1;
  }
  buildFloorPatches(plan, wear, floor.tint);
  for (let z = low + 0.3; z < high; z += 1.1) for (const [from, to] of rowSpans(outline, z)) system.joist(plan, floor, true, z, from, to);
  for (const [x, z] of outline) system.stilt(plan, floor, x * 0.94, z * 0.94, system.joistTop(floor));
  for (let z = low; z < high; z += FLOOR_STRIP) {
    for (const [x0, x1] of rowSpans(outline, z + FLOOR_STRIP / 2)) plan.walk.push({ x0, x1, z0: z, z1: Math.min(high, z + FLOOR_STRIP), y: 0 });
  }
}

function boardWall(system, plan, edge, wall, cfg) {
  const { rng } = plan;
  const count = Math.round(edge.length / cfg.board);
  const step = edge.length / count;
  const piece = (from, to, y0, y1, off, tint) => {
    if (y1[0] - y0 < 0.04) return;
    const deep = edge.out.map((value) => value * -cfg.thick);
    board(plan, [edge.point(from, y0, off), edge.point(from, y1[0], off), edge.point(to, y1[1], off), edge.point(to, y0, off)], [deep[0], 0, deep[1]], tint);
  };
  for (let i = 0; i < count; i += 1) {
    const [from, to] = [i * step - 0.01, (i + 1) * step + 0.01];
    const middle = (from + to) / 2;
    const hole = (wall.openings || []).find((item) => Math.abs(item.at - middle) < item.width / 2);
    const tint = cfg.tints[Math.floor(rng() * cfg.tints.length)];
    const off = (i % 2) * 0.035 + rng() * 0.02;
    const top = [from, to].map((along) => {
      const [x, , z] = edge.point(along, 0);
      return cfg.topAt(x, z) - 0.03;
    });
    const level = (y) => [y, y];
    system.usePart(plan, 'lower');
    if (!hole) piece(from, to, -0.2 - rng() * 0.35, level(cfg.cut), off, tint);
    else if (hole.bottom > 0) piece(from, to, -0.2 - rng() * 0.3, level(Math.min(cfg.cut, hole.bottom)), off, tint);
    system.useWallTop(plan, edge.run);
    if (!hole) piece(from, to, cfg.cut, top, off, tint);
    else {
      if (hole.bottom > cfg.cut) piece(from, to, cfg.cut, level(hole.bottom), off, tint);
      piece(from, to, hole.top - (hole.kind === 'door' ? 0 : rng() * 0.14), top, off, tint);
    }
  }
  for (const [y, upper] of [[0.3, false], [1.95, true]]) {
    if (upper) system.useWallTop(plan, edge.run);
    else system.usePart(plan, 'lower');
    let start = -0.08;
    const gaps = (wall.openings || []).filter((item) => y > item.bottom - 0.1 && y < item.top + 0.1).sort((a, b) => a.at - b.at);
    for (const stop of [...gaps.map((item) => [item.at - item.width / 2 - 0.05, item.at + item.width / 2 + 0.05]), [edge.length + 0.08, 0]]) {
      if (stop[0] - start > 0.25) pole(plan, edge.point(start, y, 0.09), edge.point(stop[0], y + (rng() - 0.5) * 0.12, 0.09), 0.05, cfg.frame, { bulge: 0.12 });
      start = stop[1];
    }
  }
  system.usePart(plan, 'lower');
}

function hullWall(system, plan, edge, wall, cfg, center) {
  const { rng } = plan;
  const tuck = (y) => (y < 0 ? 1 - cfg.tuck * y * y : 1 + 0.02 * Math.sin((y / 2.2) * Math.PI));
  const spot = (along, y, off = 0) => {
    const [x, , z] = edge.point(along, y, off);
    return [center[0] + (x - center[0]) * tuck(y), y, center[1] + (z - center[1]) * tuck(y)];
  };
  const inward = [edge.out[0] * -cfg.thick, 0, edge.out[1] * -cfg.thick];
  for (let row = 0; ; row += 1) {
    const y0 = cfg.bottom + row * cfg.strake;
    if (y0 > 3.2) break;
    const y1 = y0 + cfg.strake;
    if (y0 >= cfg.cut - 0.01) system.useWallTop(plan, edge.run);
    else system.usePart(plan, 'lower');
    const cuts = (wall.openings || []).filter((item) => y1 > item.bottom + 0.02 && y0 < item.top - 0.02).sort((a, b) => a.at - b.at);
    let start = 0;
    for (const [stop, next] of [...cuts.map((item) => [item.at - item.width / 2 + (rng() - 0.3) * 0.12, item.at + item.width / 2 - (rng() - 0.3) * 0.12]), [edge.length, 0]]) {
      const middle = stop - start > 1.6 ? [start, start + (stop - start) * (0.3 + rng() * 0.4), stop] : [start, stop];
      for (let i = 1; i < middle.length; i += 1) {
        const [a, b] = [middle[i - 1], middle[i]];
        const lid = (along, y) => {
          const [x, , z] = edge.point(along, 0);
          return Math.min(y, cfg.topAt(x, z) - 0.03);
        };
        if (lid(a, y1) - y0 < 0.03 && lid(b, y1) - y0 < 0.03) continue;
        const accent = cfg.bands.includes(row);
        const off = accent ? 0.07 : 0.03;
        board(plan, [spot(a, y0, off), spot(b, y0, off), spot(b, Math.max(y0 + 0.01, lid(b, y1 + 0.012)), off - 0.025), spot(a, Math.max(y0 + 0.01, lid(a, y1 + 0.012)), off - 0.025)], inward,
          accent ? cfg.accent : cfg.tints[Math.floor(rng() * cfg.tints.length)], 0.25);
      }
      start = next;
    }
  }
  system.usePart(plan, 'lower');
  const path = [cfg.bottom, -0.6, 0, cfg.cut].map((y) => spot(0, y, 0.05));
  pushLimb(plan.logs, path, [0.06, 0.09, 0.11, 0.1], agedPaint(plan, cfg.post), { sides: 7, tile: 1.2 });
  system.useWallTop(plan, edge.run);
  const [x, , z] = edge.point(0, 0);
  pole(plan, spot(0, cfg.cut, 0.05), spot(0, cfg.topAt(x, z), 0.05), 0.1, cfg.post);
  system.usePart(plan, 'lower');
}

function paneBuffer(plan) {
  if (!plan.panes[plan.part]) plan.panes[plan.part] = createBuffer();
  return plan.panes[plan.part];
}

function turnedSkull(buffer, at, yaw, size, colors, horns) {
  const first = buffer.positions.length;
  pushSkull(buffer, 0, 0, 0, size, colors, horns);
  for (let i = first; i < buffer.positions.length; i += 3) {
    const [x, y, z] = buffer.positions.slice(i, i + 3);
    buffer.positions[i] = at[0] + x * Math.cos(yaw) + z * Math.sin(yaw);
    buffer.positions[i + 1] = at[1] + y;
    buffer.positions[i + 2] = at[2] - x * Math.sin(yaw) + z * Math.cos(yaw);
  }
}

function buildDoor(system, plan, edge, door, cfg) {
  const { rng } = plan;
  const half = door.width / 2;
  for (const side of [-1, 1]) {
    system.usePart(plan, 'lower');
    pole(plan, edge.point(door.at + side * (half + 0.08), -0.35, 0.08), edge.point(door.at + side * (half + 0.04), cfg.cut, 0.08), 0.115, cfg.frame, { bulge: 0.12 });
    system.useWallTop(plan, edge.run);
    pole(plan, edge.point(door.at + side * (half + 0.04), cfg.cut, 0.08), edge.point(door.at + side * (half - 0.02), door.top + 0.15, 0.1), 0.11, cfg.frame, { taper: 0.2 });
    for (let k = 0; k < 4; k += 1) {
      const along = door.at + side * (half - 0.03 - k * 0.055);
      const length = 1.75 - k * 0.32 - rng() * 0.1;
      pushCylinder(plan.painted, ORIGIN, edge.point(along, door.top, -0.03), edge.point(along, door.top - length, -0.03 + (k % 2) * 0.03), 0.032, flatPaint(shaded(cfg.curtain, 0.75 + rng() * 0.4)), { sides: 5 });
    }
  }
  pole(plan, edge.point(door.at - half - 0.4, door.top + 0.07, 0.12), edge.point(door.at + half + 0.45, door.top + 0.19, 0.12), 0.105, cfg.frame, { bulge: 0.2, segments: 5 });
  system.usePart(plan, 'lower');
}

function buildRoof(plan, roof) {
  const { rng } = plan;
  const [frontLeft, frontRight, backRight, backLeft] = roof.corners;
  const point = (u, v, lift = 0) => {
    const [x, z] = mix(mix(frontLeft, frontRight, u), mix(backLeft, backRight, u), v);
    return [x, roofHeight(roof, x, z) + lift, z];
  };
  const width = Math.hypot(frontRight[0] - frontLeft[0], frontRight[1] - frontLeft[1]);
  const depth = Math.hypot(backLeft[0] - frontLeft[0], backLeft[1] - frontLeft[1]);
  const courses = Math.max(2, Math.round(depth / roof.course));
  for (let row = 0; row < courses; row += 1) {
    let u = -rng() * 0.03;
    while (u < 0.99) {
      const next = Math.min(1.02, u + (roof.board * (0.75 + rng() * 0.5)) / width);
      const start = row / courses - (row ? 0.05 : rng() * 0.035);
      const end = (row + 1) / courses + rng() * 0.05;
      const lift = 0.05 + rng() * 0.03 + (row % 2) * 0.035;
      const gap = 0.012 / width;
      if (rng() > roof.missing) board(plan, [point(u + gap, start, lift), point(u + gap + (rng() - 0.5) * 0.004, end, lift + 0.03), point(next - gap, end, lift + 0.03), point(next - gap, start, lift)], [0, -0.035, 0], roof.tints[Math.floor(rng() * roof.tints.length)], 0.4);
      u = next;
    }
  }
  pushSheet(plan.painted, 8, 8, (u, v) => point(1 - u, v, -0.01), flatPaint(shaded(roof.tints[0], 0.3)));
  const beams = Math.round(width / 0.85);
  for (let i = 0; i <= beams; i += 1) {
    const u = Math.min(0.97, Math.max(0.03, i / beams));
    pole(plan, point(u, -0.05 - rng() * 0.05, -0.1), point(u, 0.98, -0.1), 0.06, roof.beam);
  }
  for (const [u, v, w] of roof.weights || []) {
    pole(plan, point(u, v, 0.17), point(u + w, v + (rng() - 0.5) * 0.06, 0.17), 0.06, roof.beam, { bulge: 0.15 });
  }
  return point;
}

function buildRoofStep(plan, roofs, frame) {
  const { rng } = plan;
  const x = roofs.split;
  const [low, high] = [(z) => roofHeight(roofs.east, x + 0.08, z) - 0.1, (z) => roofHeight(roofs.west, x, z) - 0.02];
  for (let z = roofs.step[0]; z < roofs.step[1]; z += 0.2) {
    if (rng() < 0.08) continue;
    const to = z + 0.185;
    board(plan, [[x, low(z), z], [x, high(z), z], [x, high(to), to], [x, low(to), to]], [-0.04, 0, 0], roofs.west.tints[Math.floor(rng() * roofs.west.tints.length)]);
  }
  pole(plan, [x + 0.05, high(roofs.step[0]) - 0.02, roofs.step[0] - 0.12], [x + 0.05, high(roofs.step[1]) - 0.02, roofs.step[1]], 0.06, frame, { bulge: 0.1 });
}

function buildHullPatch(plan, patch, stern, point) {
  const { rng } = plan;
  const arch = (k) => patch.lift + patch.arch * Math.sin((Math.PI * k) / patch.strakes);
  const across = (k) => patch.v[0] + ((patch.v[1] - patch.v[0]) * k) / patch.strakes;
  for (let k = 0; k < patch.strakes; k += 1) {
    const [from, to] = [patch.u[0] + rng() * 0.16, patch.u[1] - rng() * 0.2];
    const slant = (v) => v * patch.skew;
    const [v0, v1] = [across(k) + 0.004, across(k + 1) - 0.004];
    board(plan, [point(from + slant(v0), v0, arch(k)), point(to + slant(v0), v0, arch(k)), point(to + slant(v1), v1, arch(k + 1)), point(from + slant(v1), v1, arch(k + 1))], [0, -0.045, 0],
      patch.tints[k % patch.tints.length], 0.35);
  }
  for (const u of patch.ribs) {
    const path = Array.from({ length: patch.strakes + 1 }, (_, k) => point(u + across(k) * patch.skew, across(k), arch(k) + 0.03));
    pushLimb(plan.logs, path, path.map(() => 0.05), agedPaint(plan, stern.post), { sides: 6, tile: 1.2 });
  }
}

function dressRoof(plan, point, litter, share) {
  const { rng } = plan;
  const spot = (lift) => point(0.04 + rng() * 0.92, 0.04 + rng() * 0.92, lift);
  for (let i = 0; i < litter.moss * share; i += 1) {
    const [x, y, z] = spot(0.09);
    const radius = 0.16 + rng() * 0.24;
    pushMossPad(plan.painted, { x, y, z, radius, height: radius * 0.3, sides: 11, rings: 3, sink: 0.07, outline: () => 0.78 + rng() * 0.4, bump: () => 0.6 + rng() * 0.7 },
      () => shaded(litter.mossColor, 0.6 + rng() * 0.75), 1);
  }
  for (let i = 0; i < litter.tufts * share; i += 1) {
    const [x, y, z] = spot(0.09);
    for (let k = 0; k < 11; k += 1) {
      const turn = rng() * TAU;
      const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
      const [reach, height] = [0.05 + rng() * 0.13, 0.13 + rng() * 0.16];
      const [bx, bz] = [x + dx * 0.03, z + dz * 0.03];
      pushSlab(plan.painted, [[bx - dz * 0.013, y, bz + dx * 0.013], [x + dx * reach - dz * 0.003, y + height, z + dz * reach + dx * 0.003], [x + dx * reach + dz * 0.003, y + height, z + dz * reach - dx * 0.003], [bx + dz * 0.013, y, bz - dx * 0.013]],
        [dx * 0.005, 0.002, dz * 0.005], flatPaint(shaded(litter.grassColor, 0.65 + rng() * 0.7)), (u, v) => [u, v]);
    }
  }
  for (let i = 0; i < litter.leaves * share; i += 1) {
    const [x, y, z] = spot(0.13);
    const turn = rng() * TAU;
    const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
    const [long, wide] = [0.06 + rng() * 0.05, 0.028 + rng() * 0.02];
    pushSlab(plan.painted, [[x - dx * long, y, z - dz * long], [x - dz * wide, y + 0.012, z + dx * wide], [x + dx * long, y + 0.004, z + dz * long], [x + dz * wide, y + 0.012, z - dx * wide]],
      [0, -0.006, 0], flatPaint(shaded(litter.leafColors[Math.floor(rng() * litter.leafColors.length)], 0.7 + rng() * 0.5)), (u, v) => [u, v]);
  }
}

function hang(plan, charm, at, colors) {
  const buffer = createBuffer();
  pushCharm({ rng: plan.rng, painted: buffer }, charm, 0, 0, 0, colors);
  plan.swings.push({ buffer, at, part: plan.part });
}

function buildArch(system, plan, edge, door, arch, colors) {
  system.useWallTop(plan, edge.run);
  const rib = (side, scale) => arch.path.map(([wide, y, off]) => edge.point(door.at + side * wide * scale, y * scale, off * scale));
  for (const [scale, radius] of [[1, arch.radius], [0.86, arch.radius * 0.7]]) {
    for (const side of [-1, 1]) {
      const path = rib(side, scale);
      pushLimb(plan.painted, path, path.map((_, i) => radius * (1.1 - (0.7 * i) / (path.length - 1))), agedPaint(plan, arch.bone, 0.15), { sides: 8 });
    }
  }
  const [along, y, off] = arch.skull;
  turnedSkull(plan.painted, edge.point(door.at + along, y, off), Math.atan2(edge.out[0] + 0.5, edge.out[1]), 0.4, colors, 0.5);
  for (const charm of arch.charms) hang(plan, charm, edge.point(door.at + charm.at[0], charm.at[1], charm.at[2]), colors);
  for (const [from, to] of arch.strings) {
    const [a, b] = [from, to].map(([x, top, out]) => edge.point(door.at + x, top, out));
    const path = Array.from({ length: 9 }, (_, i) => mix(a, b, i / 8).map((value, axis) => (axis === 1 ? value - 0.14 * Math.sin((Math.PI * i) / 8) : value)));
    pushLimb(plan.painted, path, path.map(() => 0.009), flatPaint(colors.string), { sides: 4 });
    path.slice(1, -1).forEach(([x, top, z], i) => pushCylinder(plan.painted, ORIGIN, [x, top - 0.03, z], [x, top + 0.03, z], 0.03, flatPaint(colors.beads[i % colors.beads.length]), { sides: 7, segments: 4, bulge: 0.6 }));
  }
  system.usePart(plan, 'lower');
}

function buildThreshold(plan, edge, door, frame) {
  const half = door.width / 2 + 0.05;
  const [a, b] = [edge.point(door.at - half, 0.02, 0.24), edge.point(door.at + half, 0.02, -0.1)];
  board(plan, [a, [b[0], 0.02, a[2]], b, [a[0], 0.02, b[2]]], [0, -0.06, 0], frame);
  plan.walk.push({ x0: a[0], x1: b[0], z0: Math.min(a[2], b[2]), z1: Math.max(a[2], b[2]), y: 0 });
}

function buildDivider(plan, divider, colors) {
  const { from, to, spring, rise, radius, tint } = divider;
  const at = (turn, wide, high) => {
    const t = 0.5 - 0.5 * wide * Math.cos(turn);
    return [from[0] + (to[0] - from[0]) * t, spring + high * Math.sin(turn), from[1] + (to[1] - from[1]) * t];
  };
  const [inner, outer] = [[1, rise], [1.12, rise + 0.24]].map(([wide, high]) => Array.from({ length: 15 }, (_, i) => at((Math.PI * i) / 14, wide, high)));
  const paint = agedPaint(plan, tint);
  for (const [x, z] of [from, to]) pole(plan, [x, -0.05, z], [x, spring + 0.04, z], radius * 1.12, tint, { bulge: 0.1 });
  pushLimb(plan.logs, inner, inner.map((_, i) => radius * (0.92 + 0.12 * Math.cos(i * 1.7))), paint, { sides: 8, tile: 1.2 });
  pushLimb(plan.logs, outer, outer.map(() => radius * 0.55), paint, { sides: 7, tile: 1.2 });
  for (let i = 2; i < 13; i += 2) pole(plan, inner[i], outer[i], 0.024, tint);
  for (const charm of divider.charms) hang(plan, charm, at(charm.turn, 1, rise - radius), colors);
  plan.blocks.push({ alongX: true, at: to[1], from: to[0] - 0.08, to: to[0] + 0.08, bottom: 0, top: 2, half: 0.08 });
}

function buildSill(plan, edge, hole, sill) {
  const half = hole.width / 2 + sill.over;
  const y = hole.bottom + sill.thick;
  board(plan, [edge.point(hole.at - half, y, sill.off[0]), edge.point(hole.at + half, y, sill.off[0]), edge.point(hole.at + half, y, sill.off[1]), edge.point(hole.at - half, y, sill.off[1])], [0, -sill.thick, 0], sill.tint);
  for (const side of [-1, 1]) {
    const along = hole.at + side * half * 0.7;
    pole(plan, edge.point(along, hole.bottom, sill.off[1] - 0.04), edge.point(along, hole.bottom - 0.2, 0.05), 0.022, sill.tint);
  }
}

function buildDryingLine(plan, line, colors) {
  const [from, to] = [line.from, line.to];
  for (const [x, , z] of [from, to]) pole(plan, [x, -0.1, z], [x + 0.03, from[1] + 0.18, z], 0.05, line.tint, { bulge: 0.12 });
  pole(plan, [from[0], from[1], from[2]], [to[0], to[1], to[2]], 0.028, line.tint);
  line.items.forEach((item) => hang(plan, item, mix(from, to, item.at), colors));
}

function swingAround(buffer, first, [cx, cz], turn) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  for (let i = first; i < buffer.positions.length; i += 3) {
    const [dx, dz] = [buffer.positions[i] - cx, buffer.positions[i + 2] - cz];
    buffer.positions[i] = cx + dx * cos + dz * sin;
    buffer.positions[i + 2] = cz - dx * sin + dz * cos;
  }
}

function buildCounter(plan, counter, stern, colors) {
  const { rng } = plan;
  const { at: [x, z], length, depth, height, turn, keeper } = counter;
  const starts = [plan.planks, plan.painted].map((buffer) => [buffer, buffer.positions.length]);
  const [z0, z1] = [z - length / 2, z + length / 2];
  const rows = 4;
  const belly = (k) => x + depth / 2 + 0.07 * Math.sin((Math.PI * k) / rows);
  for (let k = 0; k < rows; k += 1) {
    const [y0, y1] = [k, k + 1].map((row) => (row * (height - 0.05)) / rows);
    board(plan, [[belly(k), y0, z0], [belly(k), y0, z1], [belly(k + 1), y1, z1], [belly(k + 1), y1, z0]], [-0.04, 0, 0], k === 2 ? stern.accent : stern.tints[k % stern.tints.length], 0.2);
    for (const end of [z0, z1]) board(plan, [[x - depth / 2, y0, end], [belly(k), y0, end], [belly(k + 1), y1, end], [x - depth / 2, y1, end]], [0, 0, end === z0 ? 0.035 : -0.035], stern.tints[(k + 1) % stern.tints.length], 0.2);
  }
  for (const [from, to] of [[-depth / 2 - 0.05, -0.01], [0.005, depth / 2 + 0.09]]) {
    board(plan, [[x + from, height, z0 - 0.08], [x + from, height, z1 + 0.07], [x + to, height, z1 + 0.05], [x + to, height, z0 - 0.1]], [0, -0.05, 0], counter.top);
  }
  for (const thing of counter.things) {
    const [px, pz] = [x + thing.at[0], z + thing.at[1]];
    if (thing.kind === 'skull') turnedSkull(plan.painted, [px, height + 0.13, pz], thing.yaw, 0.24, colors, 0);
    else if (thing.kind === 'bottle') pushBottle(plan.painted, FURNITURE_STYLES.bottle, { x: px, y: height, z: pz, yaw: 0 }, thing.color);
    else if (thing.kind === 'scroll') {
      const [dx, dz] = [Math.sin(thing.yaw) * 0.14, Math.cos(thing.yaw) * 0.14];
      const y = height + 0.03 + (thing.lift || 0);
      pushCylinder(plan.painted, ORIGIN, [px - dx, y, pz - dz], [px + dx, y, pz + dz], 0.03, flatPaint(counter.paper), { sides: 9 });
      pushCylinder(plan.painted, ORIGIN, [px - dx * 0.12, y, pz - dz * 0.12], [px + dx * 0.12, y, pz + dz * 0.12], 0.034, flatPaint(counter.ribbon), { sides: 9 });
    } else if (thing.kind === 'coins') {
      thing.stacks.forEach(([dx, dz, count]) => {
        for (let i = 0; i < count; i += 1) pushCylinder(plan.painted, ORIGIN, [px + dx, height + i * 0.011, pz + dz], [px + dx, height + 0.01 + i * 0.011, pz + dz], 0.026, flatPaint(shaded(counter.gold, 0.85 + rng() * 0.3)), { sides: 9 });
      });
    }
  }
  for (const [buffer, first] of starts) swingAround(buffer, first, [x, z0], turn);
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const behind = (back) => [x - back * cos + keeper.along * sin, z0 + back * sin + keeper.along * cos];
  plan.counters = [{ at: behind(keeper.back), hands: behind(keeper.hands), height, face: [cos, -sin] }];
  const pieces = Math.ceil(length / BLOCK_STEP);
  for (let i = 0; i < pieces; i += 1) {
    const [from, to] = [i, i + 1].map((k) => z0 - 0.05 + ((length + 0.1) * k) / pieces);
    plan.blocks.push({ alongX: false, at: x + ((from + to) / 2 - z0) * sin, from: z0 + (from - z0) * cos, to: z0 + (to - z0) * cos, bottom: 0, top: height, half: depth / 2 + 0.05 });
  }
}

function buildRail(plan, edge, rail, roof) {
  const at = (along, lift) => {
    const [x, , z] = edge.point(along, 0, 0.12);
    return [x, roofHeight(roof, x, z) + lift, z];
  };
  const count = Math.round(edge.length / rail.spacing);
  for (let i = 0; i <= count; i += 1) {
    if (rail.broken.includes(i)) continue;
    const along = (i / count) * edge.length;
    pushCylinder(plan.logs, ORIGIN, at(along, 0.05), at(along, rail.height), 0.035, agedPaint(plan, rail.tint), { sides: 7, bulge: 0.7, segments: 5, tile: 1.2 });
  }
  const gap = rail.broken.length ? (Math.min(...rail.broken) - 0.4) / count : 1;
  const resume = rail.broken.length ? (Math.max(...rail.broken) + 0.4) / count : 1;
  pole(plan, at(-0.08, rail.height), at(edge.length * gap, rail.height - 0.03), 0.05, rail.tint);
  if (resume < 1) pole(plan, at(edge.length * resume, rail.height - 0.05), at(edge.length + 0.08, rail.height), 0.05, rail.tint);
}

function sternLantern(plan, at, look) {
  const [x, y, z] = at;
  pole(plan, [x, y - 0.1, z], [x, y + 0.75, z], 0.04, look.frame);
  pushCylinder(paneBuffer(plan), ORIGIN, [x, y + 0.8, z], [x, y + 1.08, z], 0.11, flatPaint(look.pane), { sides: 6, taper: -0.25 });
  pushCylinder(plan.painted, ORIGIN, [x, y + 1.08, z], [x, y + 1.26, z], 0.18, agedPaint(plan, look.brass, 0.1), { sides: 6, taper: 0.85 });
  pushCylinder(plan.painted, ORIGIN, [x, y + 0.74, z], [x, y + 0.8, z], 0.13, agedPaint(plan, look.brass, 0.1), { sides: 6 });
}

function boulder(plan, place, center, size, tint) {
  const [dx, , dz] = around(plan.rng() * TAU, size[0] / 2, 0);
  pushCylinder(plan.stones, place, [center[0] - dx, center[1], center[2] - dz], [center[0] + dx, center[1] + (plan.rng() - 0.5) * 0.05, center[2] + dz], size[1] * 0.3,
    agedPaint(plan, tint, 0.45), { bulge: 0.85, segments: 5, sides: 7, tile: 1.1 });
}

function buildHearth(system, plan, cfg, stone) {
  const { hearth, chimney, cauldron } = cfg;
  const { rng } = plan;
  const place = { x: hearth.at[0], y: 0, z: hearth.at[1] };
  const iron = flatPaint(cauldron.iron);
  system.useLayer(plan, 'lower');
  pushCylinder(plan.stones, place, [0, -0.05, 0], [0, hearth.bed, 0], hearth.radius - 0.1, agedPaint(plan, shaded(stone.tint, 0.35)), { sides: 18, tile: 1.1 });
  for (let y = 0.08; y < hearth.height; y += hearth.stone * 0.6) {
    for (let angle = -1.5; angle <= 1.5; angle += (hearth.stone * 0.8) / hearth.radius) {
      const [x, , z] = around(Math.PI + angle + (rng() - 0.5) * 0.1, hearth.radius - y * 0.1, 0);
      boulder(plan, place, [x, y, z], [hearth.stone, hearth.stone * 0.95], stone.tint);
    }
  }
  const cheek = (from, to, lean) => {
    for (const side of [-1, 1]) {
      for (let y = from; y < to; y += 0.21) {
        for (const back of [0, 0.32]) boulder(plan, place, [side * (hearth.radius + 0.08 - y * lean), y, 0.12 + back + rng() * 0.06], [0.42, 0.38], stone.tint);
      }
    }
  };
  cheek(0.1, hearth.cheek, 0.06);
  const [bottom, top] = cauldron.span;
  const middle = bottom + (top - bottom) * 0.45;
  pushCylinder(plan.painted, place, [0, bottom, 0], [0, middle, 0], cauldron.radius * 0.62, iron, { taper: -0.6, segments: 4, bulge: 0.12, sides: 18 });
  pushCylinder(plan.painted, place, [0, middle, 0], [0, top, 0], cauldron.radius * 0.99, iron, { taper: 0.14, segments: 3, bulge: 0.05, sides: 18 });
  pushHoop(plan.painted, place, [0, top, 0], cauldron.radius * 0.87, 0.035, 'xz', iron, 18);
  const bar = hearth.cheek + 0.04;
  pushCylinder(plan.painted, place, [-hearth.radius - 0.1, bar, 0.1], [hearth.radius + 0.1, bar + 0.03, 0.1], 0.035, iron, { sides: 7 });
  for (const side of [-1, 1]) pushCylinder(plan.painted, place, [side * cauldron.radius * 0.85, top, 0], [side * 0.12, bar, 0.1], 0.014, iron, { sides: 5 });
  plan.blocks.push({ alongX: true, at: place.z + 0.35, from: place.x - hearth.radius - 0.2, to: place.x + hearth.radius + 0.2, bottom: 0, top: 2, half: 0.45 });
  plan.blocks.push({ alongX: true, at: place.z, from: place.x - hearth.radius * 0.65, to: place.x + hearth.radius * 0.65, bottom: 0, top: 2, half: hearth.radius * 0.95 });

  system.addLife(plan, 'cauldron', [[place.x, top, place.z]], { radius: cauldron.radius * 0.7 });

  system.useLayer(plan, 'roof');
  const rise = chimney.to - chimney.from;
  for (let y = chimney.from; y <= chimney.to; y += chimney.stone * 0.6) {
    const t = (y - chimney.from) / rise;
    const radius = chimney.radius * (1 - 0.15 * t);
    const center = chimney.lean.map((value) => value * t);
    pushCylinder(plan.stones, place, [center[0], y - 0.12, center[1]], [center[0], y + 0.12, center[1]], radius - 0.02, agedPaint(plan, shaded(stone.tint, 0.3)), { sides: 10 });
    const count = Math.round((TAU * radius) / (chimney.stone * 0.75));
    for (let i = 0; i < count; i += 1) {
      const [x, , z] = around(((i + (y * 3) % 1) / count) * TAU, radius, 0);
      boulder(plan, place, [center[0] + x, y, center[1] + z], [chimney.stone, chimney.stone], stone.tint);
    }
  }
  pushCylinder(plan.painted, place, [chimney.lean[0], chimney.to, chimney.lean[1]], [chimney.lean[0], chimney.to + 0.1, chimney.lean[1]], chimney.radius * 0.6, flatPaint([0.03, 0.025, 0.02]), { sides: 10 });
  system.useLayer(plan, 'lower');
}

function glowMaterial(system, name) {
  if (!system.materials.has(name)) {
    const material = new StandardMaterial(name, system.s);
    material.disableLighting = true;
    material.emissiveColor = new Color3(1, 1, 1);
    system.materials.set(name, material);
  }
  return system.materials.get(name);
}

export function buildShack(system, plan, shack, floor) {
  const { outline, walls, main, stern, look, colors } = shack;
  plan.plankLook = floor;
  plan.panes = {};
  const { roofs } = shack;
  const hallTop = (x, z) => roofHeight(hallRoof(roofs, x), x, z);
  const cabinTop = (x, z) => roofHeight(roofs.stern, x, z);
  const hall = { ...main, cut: shack.cut, topAt: hallTop };
  const cabin = { ...stern, cut: shack.cut, topAt: cabinTop };
  buildFloor(system, plan, floor, outline, shack.floorWear);
  const edges = walls.map((wall, i) => ({ wall, edge: edgeOf(wall.from, wall.to, i) }));
  for (const { wall, edge } of edges) {
    if (wall.kind === 'hull') hullWall(system, plan, edge, wall, cabin, stern.center);
    else boardWall(system, plan, edge, wall, hall);
    for (const hole of wall.openings || []) {
      if (hole.kind !== 'door') {
        buildSill(plan, edge, hole, shack.sill);
        continue;
      }
      buildDoor(system, plan, edge, hole, hall);
      buildThreshold(plan, edge, hole, main.frame);
      buildArch(system, plan, edge, hole, shack.arch, colors);
    }
    if (wall.endPost) {
      const [x, , z] = edge.point(edge.length, 0);
      pole(plan, [x, -0.2, z], [x, shack.cut, z], 0.11, main.frame, { bulge: 0.1 });
      system.useWallTop(plan, edge.run);
      pole(plan, [x, shack.cut, z], [x, hallTop(x, z) - 0.03, z], 0.1, main.frame);
      system.usePart(plan, 'lower');
    }
    if (wall.wheel) {
      system.useWallTop(plan, edge.run);
      const [x, y, z] = edge.point(wall.wheel.at, wall.wheel.lift, 0.2);
      system.pirateWheel(plan, wall.wheel, { x, y, z, yaw: Math.atan2(-edge.out[1], edge.out[0]), tilt: 0 });
      system.usePart(plan, 'lower');
    }
    const steps = Math.ceil(edge.length / BLOCK_STEP);
    for (let i = 0; i <= steps; i += 1) {
      const along = (i / steps) * edge.length;
      if ((wall.openings || []).some((hole) => hole.kind === 'door' && Math.abs(hole.at - along) < hole.width / 2)) continue;
      const [x, , z] = edge.point(along, 0);
      plan.blocks.push({ alongX: true, at: z, from: x - BLOCK_STEP / 2, to: x + BLOCK_STEP / 2, bottom: -0.3, top: 2.3, half: 0.08 });
    }
  }
  buildHearth(system, plan, shack, shack.stone);
  buildCounter(plan, shack.counter, stern, colors);
  buildDivider(plan, shack.divider, colors);
  for (const line of shack.lines) buildDryingLine(plan, line, colors);
  for (const [x, z] of shack.fireflies) system.addLife(plan, 'firefly', [[x, plan.groundAt(x, z), z]]);

  system.useLayer(plan, 'roof');
  const [west, east, low] = [roofs.west, roofs.east, roofs.stern].map((roof) => buildRoof(plan, roof));
  buildRoofStep(plan, roofs, main.frame);
  buildHullPatch(plan, roofs.patch, stern, east);
  for (const [point, share] of [[west, 0.5], [east, 0.2], [low, 0.3]]) dressRoof(plan, point, roofs.litter, share);
  for (const { wall, edge } of edges) if (wall.rail) buildRail(plan, edge, { ...shack.rail, broken: wall.rail.broken }, roofs.stern);
  sternLantern(plan, shack.lantern, look);
  for (const charm of shack.charms) {
    const [x, z] = charm.at;
    hang(plan, charm, [x, (x < roofs.stern.corners[1][0] ? cabinTop(x, z) : hallTop(x, z)) - 0.1, z], colors);
  }
  system.useLayer(plan, 'lower');

  for (const [part, buffer] of Object.entries(plan.panes)) {
    plan.sheets.push({ suffix: `glow_${part.replace('|', '_')}`, buffer, part, material: glowMaterial(system, `buildingGlowMat_${plan.key}`) });
  }
  const [xs, zs] = [0, 1].map((axis) => outline.map((point) => point[axis]));
  const box = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  plan.outline = outline;
  plan.wallRoom = { ...box, base: 0, height: 2.4 };
  plan.lowerTop = 2.4;
  plan.keepClear.push(box);
}
