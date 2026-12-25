// Zřícená polovina majáku: kusy kulaté zdi a kameny rozházené od útesu přes pláž do vody a v moři ležící vršek
// věže s ochozem a železným košem na oheň. Velké kusy zastaví postavu a vlny se o ně tříští.
import { pushCylinder, roughLog } from '../../utils/buildingGeometry.js';
import { pushRoundWall, pushBlock, profileAt } from '../../utils/masonry.js';
import { valueNoise } from '../../utils/noise.js';
import { rngIn } from '../../utils/rng.js';
import { looseStone, towerPaint } from './buildingTower.js';

const DEG = Math.PI / 180;
const ORIGIN = { x: 0, y: 0, z: 0 };
const GRID = 0.5;
const LOW_STONE = 0.45;
const BODY = 1.8;

function lying(piece, groundY) {
  const [yaw, pitch, roll] = [piece.yaw * DEG, piece.pitch * DEG, (piece.roll || 0) * DEG];
  const axis = [Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch)];
  const side = [-Math.sin(yaw), 0, Math.cos(yaw)];
  const up = [-Math.cos(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.sin(yaw) * Math.sin(pitch)];
  const center = [piece.at[0], groundY + piece.lift, piece.at[1]];
  return (x, y, z) => {
    const a = x * Math.cos(roll) - z * Math.sin(roll);
    const b = x * Math.sin(roll) + z * Math.cos(roll);
    return [0, 1, 2].map((i) => center[i] + axis[i] * (y - piece.length / 2) + side[i] * a + up[i] * b);
  };
}

function footprint(plan) {
  const cells = new Map();
  const sea = plan.seaLevel - plan.top;
  const wet = new Map();
  return {
    add(center, size) {
      const half = Math.max(...size) / 2;
      const key = `${Math.round(center[0] / GRID)},${Math.round(center[2] / GRID)}`;
      const [low, high] = [center[1] - half * 0.7, center[1] + half * 0.7];
      if (low < sea && high > sea - 0.3) wet.set(key, center);
      const ground = plan.groundAt(center[0], center[2]);
      if (low > ground + BODY || high < ground + LOW_STONE) return;
      const held = cells.get(key);
      cells.set(key, held ? [Math.min(held[0], low), Math.max(held[1], high)] : [low, high]);
    },
    finish(system) {
      for (const [key, [low, high]] of cells) {
        const [x, z] = key.split(',').map((value) => Number(value) * GRID);
        plan.blocks.push({ alongX: true, at: z, from: x - GRID / 2, to: x + GRID / 2, half: GRID / 2, bottom: low - 1, top: high });
      }
      for (const [x, , z] of wet.values()) system.addRock(plan, x, z, false);
    },
  };
}

function shell(plan, tower, piece, marks) {
  const { rng, stone } = plan;
  const sea = plan.seaLevel - plan.top;
  const base = piece.sea ? sea : plan.groundAt(piece.at[0], piece.at[1]);
  const place = lying(piece, base);
  const paintFor = towerPaint(plan, tower, stone.tint, 0.15);
  const jag = (angle, seed) => (valueNoise(angle * 2.6 + seed, seed) - 0.3) * piece.jag;
  const gone = (angle) => profileAt(piece.arc, angle / DEG);
  pushRoundWall({
    rng,
    stone,
    from: 0,
    to: piece.length,
    outer: (y) => piece.radius - y * tower.lean,
    inner: (y) => piece.radius - y * tower.lean - piece.thick,
    bottom: (angle) => Math.max(0, jag(angle, 5)) + (1 - gone(angle)) * piece.length,
    top: (angle) => (piece.whole ? Infinity : piece.length - Math.max(0, jag(angle, 11)) - (1 - gone(angle)) * piece.length),
    openings: (piece.windows || []).map((item) => ({ angle: item.at * DEG, half: item.width / 2, bottom: item.bottom, spring: item.spring })),
    place,
    paintFor,
    bufferFor: () => plan.stones,
    onBlock: marks.add,
  });
  return { place, paintFor };
}

function gallery(plan, tower, piece, { place, paintFor }, marks) {
  const { rng, stone } = plan;
  const cfg = tower.gallery;
  const end = piece.length;
  const ring = (from, to, outer, inner, top) => pushRoundWall({
    rng, stone: { ...stone, course: to - from, courseSpread: 0, block: 0.7 }, from, to, outer: () => outer, inner: () => inner, top, ragged: 0.2,
    place, paintFor, bufferFor: () => plan.stones, onBlock: marks.add,
  });
  const whole = (angle) => profileAt(cfg.kept, angle / DEG);
  ring(end - 0.3, end, cfg.radius, cfg.inner, (angle) => end + (whole(angle) - 0.5));
  ring(end, end + 0.36, cfg.radius - 0.05, cfg.radius - 0.4, (angle) => end + 0.7 * (whole(angle) - 0.4) + (valueNoise(angle * 4, 9) - 0.4));
  const count = 16;
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2;
    if (whole(a) < 0.5) continue;
    const r = piece.radius - end * tower.lean + 0.2;
    const at = (u, v, w) => place(Math.cos(a) * (r + w) - Math.sin(a) * u, end - 0.52 + v, Math.sin(a) * (r + w) + Math.cos(a) * u);
    pushBlock(plan.stones, at, [0.28, 0.45, 0.62], paintFor({ center: at(0, 0, 0), angle: 0, y: 0, radius: 1, outer: false }), { rng, bevel: 0.05, jitter: 0.015, tile: stone.tile });
  }
}

function fireBasket(plan, tower, piece, place) {
  const { rng } = plan;
  const cfg = tower.basket;
  const base = piece.length;
  const iron = (x, y, z) => {
    const rust = valueNoise(x * 4 + z * 3, y * 4);
    return cfg.iron.map((value, i) => value * (1 - rust) + cfg.rust[i] * rust);
  };
  const at = (degrees, r, y) => place(Math.cos(degrees * DEG) * r, base + y, Math.sin(degrees * DEG) * r);
  const bar = (from, to, radius) => pushCylinder(plan.painted, ORIGIN, from, to, radius, iron, { sides: 6 });
  pushCylinder(plan.painted, ORIGIN, place(0, base - 0.2, 0), place(0, base + 0.35, 0), cfg.radii[0] * 0.75, iron, { sides: 14 });
  const levels = cfg.heights.map((y, i) => [y, cfg.radii[i]]);
  for (let i = 0; i < cfg.bars; i += 1) {
    if (cfg.lost.includes(i)) continue;
    const degrees = (360 * i) / cfg.bars;
    const bent = (rng() - 0.5) * 9;
    for (let n = 1; n < levels.length; n += 1) {
      bar(at(degrees + bent * (n - 1) * 0.5, levels[n - 1][1], levels[n - 1][0]), at(degrees + bent * n * 0.5, levels[n][1], levels[n][0]), 0.042);
    }
    const [y, r] = levels[levels.length - 1];
    bar(at(degrees + bent, r, y), at(degrees + bent * 1.6, r + 0.16, y + 0.32), 0.035);
  }
  for (const [y, r] of levels) {
    const steps = 20;
    for (let k = 0; k < steps; k += 1) {
      const dent = (n) => r * (1 - 0.1 * Math.max(0, Math.cos(((n / steps) * 360 - 70) * DEG)) ** 3);
      bar(at((360 * k) / steps, dent(k), y), at((360 * (k + 1)) / steps, dent(k + 1), y), 0.05);
    }
  }
}

function scatter(plan, tower, marks) {
  const { rng } = plan;
  const { trail, heaps, clear } = tower.wreck;
  const blocked = (x, z) => clear.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
  const stone = (x, z, lift, scale) => {
    if (blocked(x, z)) return;
    const size = [rngIn(rng, [0.55, 0.9]) * scale, rngIn(rng, [0.3, 0.42]) * scale, rngIn(rng, [0.4, 0.6]) * scale];
    const y = plan.groundAt(x, z) + size[1] * 0.3 + lift;
    looseStone(plan, tower, x, y, z, size, 0.3);
    marks.add([x, y, z], [size[1], size[1], size[1]]);
  };
  for (let i = 0; i < trail.count; i += 1) {
    const t = rng();
    const along = t * (trail.points.length - 1);
    const n = Math.min(trail.points.length - 2, Math.floor(along));
    const [a, b] = [trail.points[n], trail.points[n + 1]];
    const spread = trail.spread * (0.5 + t) * (rng() + rng() - 1);
    stone(a[0] + (b[0] - a[0]) * (along - n) + spread, a[1] + (b[1] - a[1]) * (along - n) + (rng() - 0.5) * 3, 0, rngIn(rng, [0.5, 1.25]));
  }
  for (const heap of heaps) {
    for (let i = 0; i < heap.count; i += 1) {
      const d = Math.sqrt(rng());
      const turn = rng() * Math.PI * 2;
      stone(heap.at[0] + Math.cos(turn) * d * heap.radius, heap.at[1] + Math.sin(turn) * d * heap.radius, rng() * heap.height * (1 - d), rngIn(rng, [0.7, 1.2]));
    }
  }
}

function brokenBeams(system, plan, tower) {
  const { rng } = plan;
  for (const [x, z, yaw, length, tilt] of tower.wreck.beams) {
    const y = plan.groundAt(x, z) + 0.12;
    const place = (along, lift, side) => [x + Math.cos(yaw * DEG) * along - Math.sin(yaw * DEG) * side, y + lift + (along + length / 2) * tilt, z + Math.sin(yaw * DEG) * along + Math.cos(yaw * DEG) * side];
    system.addLog(plan, roughLog(rng, plan.walls, -length / 2, length / 2, 0, 0.15, 4), place, system.logShade(plan));
  }
}

export function buildTowerWreck(system, plan, tower) {
  const marks = footprint(plan);
  for (const piece of tower.wreck.pieces) {
    const made = shell(plan, tower, piece, marks);
    if (!piece.crown) continue;
    gallery(plan, tower, piece, made, marks);
    fireBasket(plan, tower, piece, made.place);
  }
  scatter(plan, tower, marks);
  brokenBeams(system, plan, tower);
  marks.finish(system);
}
