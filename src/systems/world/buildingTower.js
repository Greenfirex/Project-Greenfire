// Rozbořený maják: kulatá věž z kvádrů s dveřmi na závoru zevnitř, v přízemí točité kamenné schody podél zdi a poklop v podlaze,
// nad ním prkenné patro pod širým nebem, kde je věž roztržená. Trosky pod útesem a v moři jsou v buildingTowerWreck.js.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { createBuffer, pushBox, placeAlongX, placeAlongZ, roughLog } from '../../utils/buildingGeometry.js';
import { pushBlock, pushRoundWall, profileAt } from '../../utils/masonry.js';
import { smoothstep, valueNoise } from '../../utils/noise.js';
import { createRng, rngIn, seedFor } from '../../utils/rng.js';
import { buildTowerWreck } from './buildingTowerWreck.js';

const DEG = Math.PI / 180;
const WALL_BLOCK = 0.2;
const BODY_ROOM = 2.2;
const FLOOR_STRIP = 0.3;
const SAMPLE = 0.1;
const HEADROOM_START = 0.35;
const LID_HINGE = 0.094;
const LID_SWING = 183 * DEG;
const LID_PUSH = 0.75;
const LID_PUSH_SIDE = -0.2;
const DOOR_THICK = 0.07;
const BATTEN_THICK = 0.05;
const BAR_THICK = 0.1;
const SHAFT_DEPTH = 0.42;
const SHAFT_WALL = 0.12;

const between = (value, [from, to]) => value >= from && value <= to;
const degreesOf = (x, z) => ((Math.atan2(z, x) / DEG) + 360) % 360;
const polar = (degrees, r) => [Math.cos(degrees * DEG) * r, Math.sin(degrees * DEG) * r];

export function towerPaint(plan, tower, tint, extra = 0) {
  const { rng, stone } = plan;
  const lime = tower.lime;
  const sea = plan.seaLevel - plan.top;
  return ({ center, angle, y, radius, outer }) => {
    const shade = 1 + (rng() - 0.5) * stone.shadeSpread;
    const warm = (rng() - 0.5) * stone.warmSpread;
    const color = [tint[0] * shade * (1 + warm), tint[1] * shade, tint[2] * shade * (1 - warm)];
    const ground = plan.groundAt(center[0], center[2]);
    return (px, py, pz, up, local, face) => {
      let base = color;
      if (outer && face > 0) {
        const along = angle * radius + local[0];
        const patch = valueNoise(along * lime.scale + 7, (y + local[1]) * lime.scale * 0.8 + 3) * 0.7 + valueNoise(along * lime.scale * 3.1, (y + local[1]) * lime.scale * 3.1) * 0.3;
        const cover = smoothstep(lime.from, lime.from + 0.07, patch) * lime.amount;
        base = color.map((value, i) => value * (1 - cover) + lime.tint[i] * cover);
      }
      const aged = plan.paint(base, px, py - ground, pz, up, extra, stone.weather);
      const wet = 1 - smoothstep(sea + 0.1, sea + tower.wet.height, py);
      return aged.map((value, i) => value * (1 - wet) + value * tower.wet.tint[i] * wet);
    };
  };
}

export function plainAt(center, yaw, tiltX, tiltZ) {
  const [cy, sy, cx, sx, cz, sz] = [Math.cos(yaw), Math.sin(yaw), Math.cos(tiltX), Math.sin(tiltX), Math.cos(tiltZ), Math.sin(tiltZ)];
  return (u, v, w) => {
    const [y1, z1] = [v * cx - w * sx, v * sx + w * cx];
    const [x2, y2] = [u * cz - y1 * sz, u * sz + y1 * cz];
    return [center[0] + x2 * cy + z1 * sy, center[1] + y2, center[2] - x2 * sy + z1 * cy];
  };
}

export function looseStone(plan, tower, x, y, z, size, moss = 0.2) {
  const { rng, stone } = plan;
  const center = [x, y, z];
  const paint = towerPaint(plan, tower, stone.tint, moss)({ center, angle: 0, y: 0, radius: 1, outer: false });
  const at = plainAt(center, rng() * Math.PI * 2, (rng() - 0.5) * 0.9, (rng() - 0.5) * 0.9);
  pushBlock(plan.stones, at, size, paint, { rng, bevel: stone.bevel * 1.4, jitter: stone.jitter * 2.5, tile: stone.tile });
}

function woodPaint(plan, floor) {
  const shade = 1 + (plan.rng() - 0.5) * floor.shadeSpread;
  const tint = floor.tint.map((value) => value * shade);
  return (x, y, z, up) => plan.paint(tint, x, y, z, up, 0, 1);
}

function board(plan, floor, center, size, turn = {}) {
  const slot = Math.floor(plan.rng() * floor.texturePlanks);
  const shift = plan.rng();
  const uvMap = (u, v, spanU, spanV) => {
    const [along, across] = spanU >= spanV ? [u, v / spanV] : [v, u / spanU];
    return [(slot + 0.08 + 0.84 * across) / floor.texturePlanks, along / floor.tile + shift];
  };
  pushBox(plan.planks, { center, size, uvMap, ...turn }, woodPaint(plan, floor), floor.tile);
}

function ringBlocks(plan, radius, bottom, top, doorway = 0) {
  const count = Math.ceil((Math.PI * 2 * radius) / (WALL_BLOCK * 1.8));
  for (let i = 0; i < count; i += 1) {
    const [x, z] = polar((360 * i) / count, radius);
    if (z < 0 && Math.abs(x) < doorway + WALL_BLOCK) continue;
    plan.blocks.push({ alongX: true, at: z, from: x - WALL_BLOCK, to: x + WALL_BLOCK, half: WALL_BLOCK, bottom, top });
  }
}

function archStones(plan, tower, opening, radius, bufferFor) {
  const { rng, stone } = plan;
  const count = Math.max(5, Math.round((Math.PI * (opening.half + 0.14)) / 0.26));
  const reach = opening.half + 0.14;
  const paintFor = towerPaint(plan, tower, stone.tint.map((value) => value * 1.08));
  const jambs = Math.max(1, Math.round((opening.spring - opening.bottom) / 0.36));
  const tall = (opening.spring - opening.bottom) / jambs;
  const put = (along, y, turn, size) => {
    const at = (u, v, w) => {
      const s = along + u * Math.cos(turn) - v * Math.sin(turn);
      const angle = opening.angle + s / radius;
      const r = radius - 0.12 + w;
      return [Math.cos(angle) * r, y + u * Math.sin(turn) + v * Math.cos(turn), Math.sin(angle) * r];
    };
    const paint = paintFor({ center: at(0, 0, 0), angle: 0, y: 0, radius: 1, outer: false });
    pushBlock(bufferFor(opening.angle, y), at, size, paint, { rng, bevel: stone.bevel, jitter: stone.jitter, tile: stone.tile });
  };
  for (let i = 0; i < count; i += 1) {
    const turn = (Math.PI * (i + 0.5)) / count;
    put(Math.cos(turn) * reach, opening.spring + Math.sin(turn) * reach, turn - Math.PI / 2, [(Math.PI * reach) / count + 0.02, 0.28, 0.38]);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < jambs; i += 1) put(side * (reach + (i % 2 ? 0.05 : 0)), opening.bottom + tall * (i + 0.5), 0, [0.28 + (i % 2 ? 0.1 : 0), tall, 0.38]);
  }
}

function openingsOf(list, base) {
  return list.map((item) => ({ angle: item.at * DEG, half: item.width / 2, bottom: base + item.bottom, spring: base + item.spring }));
}

function sideBuffers(system, plan, tower) {
  const run = (side, alongX, outward) => {
    system.useWallTop(plan, { side, alongX, at: outward * tower.inner, outward });
    return { stones: plan.stones, planks: plan.planks, painted: plan.painted };
  };
  const sides = { east: run('east', false, 1), south: run('south', true, -1) };
  system.useLayer(plan, 'lower');
  const low = { stones: plan.stones, planks: plan.planks, painted: plan.painted };
  return (angle, y) => {
    const degrees = ((angle / DEG) % 360 + 360) % 360;
    if (y < tower.stub) return low;
    if (degrees > 315 || degrees < 48) return sides.east;
    return degrees > 222 ? sides.south : low;
  };
}

function door(system, plan, tower, floor, opening) {
  const { rng } = plan;
  const { style, bar, inset, battens } = tower.door;
  const count = 7;
  const width = (opening.half * 2) / count;
  const z = -(tower.outer - inset);
  const planks = plan.planks;
  const leaf = createBuffer();
  plan.planks = leaf;
  for (let i = 0; i < count; i += 1) {
    const x = -opening.half + width * (i + 0.5);
    const top = opening.spring + Math.sqrt(Math.max(0, opening.half ** 2 - x ** 2)) - 0.02;
    for (const [from, to] of [[opening.bottom, tower.stub], [tower.stub, top]]) {
      board(plan, floor, [x + opening.half, (from + to) / 2, (rng() - 0.5) * 0.02], [width - 0.012, to - from, DOOR_THICK]);
    }
  }
  for (const [y, tilt, length] of battens) {
    board(plan, floor, [opening.half + (rng() - 0.5) * 0.03, y, (DOOR_THICK + BATTEN_THICK) / 2], [length, 0.15, BATTEN_THICK], { tiltZ: tilt });
  }
  plan.planks = planks;

  const node = new TransformNode(`${plan.name}_door`, system.s);
  node.parent = plan.root;
  node.position.set(-opening.half, 0, z);
  const barNode = new TransformNode(`${plan.name}_bar`, system.s);
  barNode.parent = plan.root;
  const beam = { ...plan, planks: createBuffer(), rng: createRng(seedFor(0, plan.name, 0, 1)) };
  board(beam, floor, [0, bar.y, z + DOOR_THICK / 2 + BATTEN_THICK + BAR_THICK / 2 + 0.01], [bar.length, 0.14, BAR_THICK]);
  const middle = Vector3.TransformCoordinates(new Vector3(0, 0, z), plan.world);
  const leafDoor = {
    id: `${plan.name}:door`, kind: 'hinge', building: plan.key, node, yaw: 0, sign: -1, style,
    pieces: [{ buffer: leaf, material: 'planks', handle: true }, { buffer: beam.planks, material: 'planks', node: barNode }],
    bar: { ...bar, node: barNode, open: 0 },
    part: 'lower', mesh: null, open: 0, goal: 0, x: middle.x, y: middle.y, z: middle.z,
  };
  plan.doorList.push(leafDoor);
  const span = { bottom: -0.5, top: opening.spring + opening.half };
  plan.blocks.push({ alongX: true, at: z, from: -opening.half, to: opening.half, half: 0.1, ...span, door: leafDoor });
  for (const side of [-1, 1]) {
    plan.blocks.push({ alongX: false, at: side * (opening.half + WALL_BLOCK / 2), from: -tower.outer, to: -tower.inner, half: WALL_BLOCK / 2, ...span });
  }
}

function stairs(plan, tower) {
  const { rng, stone } = plan;
  const cfg = tower.stairs;
  const rise = tower.floor / cfg.count;
  const turn = (cfg.to - cfg.from) / cfg.count;
  const heightAt = (degrees) => (between(degrees, [cfg.from, cfg.to]) ? rise * (Math.floor((degrees - cfg.from) / turn) + 1) : -1);
  const paintFor = towerPaint(plan, tower, stone.tint);
  pushRoundWall({
    rng,
    stone: { ...stone, block: 0.75, jut: 0.01, raggedDepth: 0 },
    from: 0,
    to: tower.floor - 0.3,
    outer: () => tower.inner + 0.05,
    inner: () => cfg.inner + 0.05,
    top: (angle) => heightAt(degreesOf(Math.cos(angle), Math.sin(angle))) - 0.3,
    ragged: 0,
    place: (x, y, z) => [x, y, z],
    paintFor,
    bufferFor: () => plan.stones,
  });
  for (let k = 0; k < cfg.count; k += 1) {
    const y = rise * (k + 1);
    const thick = Math.min(y, 0.75);
    const middle = cfg.from + turn * (k + 0.5);
    const r = (cfg.inner + tower.inner + 0.05) / 2;
    const at = (u, v, w) => {
      const [x, z] = polar(middle + u / r / DEG, r + w);
      return [x, y - thick / 2 + v - (rng() < 0.2 ? 0.01 : 0), z];
    };
    const size = [turn * DEG * r + 0.05, thick, tower.inner + 0.05 - cfg.inner];
    pushBlock(plan.stones, at, size, paintFor({ center: at(0, 0, 0), angle: 0, y: 0, radius: 1, outer: false }), { rng, bevel: stone.bevel * 1.3, jitter: 0.008, tile: stone.tile });
    for (const lane of [0.25, 0.75]) {
      for (const share of [0.2, 0.5, 0.8]) {
        const [x, z] = polar(cfg.from + turn * (k + lane), cfg.inner + (tower.inner - cfg.inner) * share);
        plan.walk.push({ x0: x - 0.2, x1: x + 0.2, z0: z - 0.2, z1: z + 0.2, y, storey: 'lower' });
      }
    }
    if (y < 0.45) continue;
    const open = middle >= tower.opening[0];
    if (y > tower.floor - HEADROOM_START) continue;
    const [x, z] = polar(middle, cfg.inner - 0.08);
    plan.blocks.push({ alongX: true, at: z, from: x - 0.17, to: x + 0.17, half: 0.17, bottom: -1, top: open ? tower.floor + 1 : Math.min(y + 1, tower.floor) });
  }
}

function floorAt(tower, x, z) {
  const r = Math.hypot(x, z);
  if (r > tower.inner + 0.12) return false;
  if (r > tower.stairs.inner && between(degreesOf(x, z), tower.opening)) return false;
  return z < tower.tear + (valueNoise(x * 1.7 + 4, 2) - 0.5) * 0.7;
}

function floorRuns(tower, at, alongX) {
  const runs = [];
  let start = null;
  for (let s = -tower.inner - SAMPLE; s <= tower.inner + 2 * SAMPLE; s += SAMPLE) {
    const solid = alongX ? floorAt(tower, s, at) : floorAt(tower, at, s);
    if (solid && start === null) start = s;
    if (!solid && start !== null) {
      if (s - start > 0.3) runs.push([start, s - SAMPLE]);
      start = null;
    }
  }
  return runs;
}

function upperFloor(system, plan, tower, floor) {
  const { rng } = plan;
  const top = tower.floor;
  for (let x = -tower.inner + floor.plank / 2; x < tower.inner; x += floor.plank) {
    for (const [from, to] of floorRuns(tower, x, false)) {
      let s = from;
      while (s < to - 0.05) {
        let end = Math.min(to, s + rngIn(rng, [1.4, 3]));
        if (to - end < 0.6) end = to;
        const torn = end === to && to > tower.tear - 0.6 && rng() < 0.75;
        const reach = end + (torn ? rngIn(rng, [0.05, 0.8]) : 0);
        const droop = torn ? rng() * 0.06 : 0;
        const warp = (rng() - 0.5) * 0.015;
        board(plan, floor, [x, top - 0.03 + warp - (droop * (reach - s)) / 2, (s + reach) / 2], [floor.plank - floor.gap, 0.06, reach - s - 0.012], {
          tiltX: droop,
          tiltZ: (rng() - 0.5) * 0.03,
        });
        s = end;
      }
    }
  }
  for (let z = -tower.inner + 0.7; z < tower.tear; z += 0.95) {
    for (const [from, to] of floorRuns(tower, z, true)) {
      system.addLog(plan, roughLog(rng, plan.walls, from - 0.15, to + (to < 2 ? 0 : 0.15), top - 0.2, 0.12 + rng() * 0.02, 8), placeAlongX(z), system.logShade(plan));
    }
  }
  for (const x of [-0.9, 1.1, 2.6]) {
    const back = -Math.sqrt(tower.inner ** 2 - x * x);
    system.addLog(plan, roughLog(rng, plan.walls, back - 0.2, tower.tear + rngIn(rng, [0.7, 1.7]), top - 0.42, 0.16, 8), placeAlongZ(x), system.logShade(plan));
  }
  for (let x = -tower.inner + FLOOR_STRIP / 2; x < tower.inner; x += FLOOR_STRIP) {
    for (const [from, to] of floorRuns(tower, x, false)) plan.walk.push({ x0: x - FLOOR_STRIP / 2, x1: x + FLOOR_STRIP / 2, z0: from, z1: to, y: top, storey: 'upper' });
  }
  const [startX, startZ] = polar(tower.opening[0], tower.stairs.inner);
  plan.blocks.push({ alongX: true, at: tower.tear - 0.45, from: startX, to: tower.inner, half: 0.12, bottom: top - 0.05, top: top + BODY_ROOM });
  plan.blocks.push({ alongX: false, at: startX, from: Math.min(startZ, tower.tear - 0.45), to: tower.inner, half: 0.1, bottom: top - 0.05, top: top + BODY_ROOM });
}

function rubble(plan, tower, spots, y) {
  const { rng } = plan;
  for (const [degrees, r, count, spread] of spots) {
    const [cx, cz] = polar(degrees, r);
    for (let i = 0; i < count; i += 1) {
      const scale = rngIn(rng, [0.45, 1]);
      const size = [0.62 * scale, 0.32 * scale, 0.42 * scale];
      const [x, z] = [cx + (rng() - 0.5) * spread, cz + (rng() - 0.5) * spread];
      const far = Math.hypot(x, z) + 0.3;
      const pull = far > tower.inner ? (tower.inner - 0.3) / Math.hypot(x, z) : 1;
      looseStone(plan, tower, x * pull, y + size[1] * 0.42 + (i > count * 0.6 ? 0.22 : 0), z * pull, size, 0.1);
    }
  }
}

export function towerShaft(tower) {
  const { at: [x, z], size } = tower.hatch;
  return { x0: x - size / 2, x1: x + size / 2, z0: z - size / 2, z1: z + size / 2 };
}

function shaft(plan, tower) {
  const { at: [x, z], size } = tower.hatch;
  const out = size / 2 + SHAFT_WALL / 2;
  const dark = (px, py) => plan.stone.tint.map((value) => value * 0.55 * Math.max(0, 1 + py / SHAFT_DEPTH));
  for (const side of [-1, 1]) {
    pushBox(plan.stones, { center: [x + side * out, -SHAFT_DEPTH / 2, z], size: [SHAFT_WALL, SHAFT_DEPTH, size + 2 * SHAFT_WALL] }, dark, plan.stone.tile);
    pushBox(plan.stones, { center: [x, -SHAFT_DEPTH / 2, z + side * out], size: [size, SHAFT_DEPTH, SHAFT_WALL] }, dark, plan.stone.tile);
  }
  pushBox(plan.painted, { center: [x, -SHAFT_DEPTH, z], size: [size + SHAFT_WALL, 0.02, size + SHAFT_WALL] }, () => [0, 0, 0], 1);
}

function trapdoor(system, plan, tower, floor) {
  const { at: [x, z], size, level, seconds, until, held } = tower.hatch;
  const count = 5;
  const width = size / count;
  const lid = createBuffer();
  const frame = plan.planks;
  const lidBoard = (center, boardSize) => {
    plan.planks = lid;
    board(plan, floor, center, boardSize);
    plan.planks = frame;
  };
  for (let i = 0; i < count; i += 1) lidBoard([width * (i + 0.5), 0.05 - LID_HINGE, 0], [width - 0.012, 0.05, size]);
  for (const side of [-1, 1]) {
    lidBoard([size / 2, 0.085 - LID_HINGE, side * size * 0.3], [size * 0.94, 0.035, 0.13]);
    board(plan, floor, [x + side * (size / 2 + 0.06), 0.035, z], [0.12, 0.09, size + 0.24]);
    board(plan, floor, [x, 0.035, z + side * (size / 2 + 0.06)], [size, 0.09, 0.12]);
  }
  shaft(plan, tower);
  const node = new TransformNode(`${plan.name}_hatch`, system.s);
  node.parent = plan.root;
  node.position.set(x, LID_HINGE, z - size / 2);
  node.rotation.y = -Math.PI / 2;
  const middle = Vector3.TransformCoordinates(new Vector3(x, 0, z), plan.world);
  const door = {
    id: `${plan.name}:hatch`, kind: 'hatch', building: plan.key, node, style: { swing: LID_SWING, seconds }, pieces: [{ buffer: lid, material: 'planks' }],
    part: 'lower', mesh: null, open: 0, goal: 0, x: middle.x, y: middle.y, z: middle.z,
    until, held, size, level, facing: plan.root.rotation.y, push: new Vector3(LID_PUSH, 0.025 - LID_HINGE, LID_PUSH_SIDE),
  };
  plan.doorList.push(door);
  plan.blocks.push({ alongX: true, at: z, from: x - size / 2, to: x + size / 2, half: size / 2, bottom: -1, top: BODY_ROOM, door });
}

export function buildTower(system, plan, tower, floor) {
  const { rng } = plan;
  plan.stone = { ...plan.stone, ...tower.stone };
  const { stone } = plan;
  const top = tower.floor;
  plan.upperTop = top;
  plan.wallRoom = { x0: -tower.inner, x1: tower.inner, z0: -tower.inner, z1: tower.inner };
  plan.outline = Array.from({ length: 28 }, (_, i) => polar((360 * i) / 28, tower.inner + 0.1));

  const outerAt = (y) => tower.outer - y * tower.lean + (y > top - 0.12 && y < top + 0.25 ? 0.12 : 0);
  const innerAt = (y) => (y > top ? tower.inner + 0.1 : tower.inner);
  const rimAt = (angle) => top + profileAt(tower.rim, angle / DEG) + (valueNoise(angle * 5 + 3, 1) - 0.5) * 0.9;
  const paintFor = towerPaint(plan, tower, stone.tint);
  const straight = (x, y, z) => [x, y, z];

  const sides = sideBuffers(system, plan, tower);
  const lowOpenings = openingsOf([tower.door, ...tower.windows.lower], 0);
  const stonesFor = (angle, y) => sides(angle, y).stones;
  pushRoundWall({ rng, stone, from: 0, to: top - 0.08, outer: outerAt, inner: innerAt, top: rimAt, openings: lowOpenings, place: straight, paintFor, bufferFor: stonesFor });
  for (const opening of lowOpenings) archStones(plan, tower, opening, outerAt(opening.spring), stonesFor);
  door(system, plan, tower, floor, lowOpenings[0]);
  stairs(plan, tower);
  rubble(plan, tower, tower.rubble.lower, 0);
  trapdoor(system, plan, tower, floor);

  system.useLayer(plan, 'upper');
  const highOpenings = openingsOf(tower.windows.upper, top);
  pushRoundWall({ rng, stone, from: top - 0.08, to: top + tower.reach, outer: outerAt, inner: innerAt, top: rimAt, openings: highOpenings, place: straight, paintFor, bufferFor: () => plan.stones });
  for (const opening of highOpenings) archStones(plan, tower, opening, outerAt(opening.spring), () => plan.stones);
  upperFloor(system, plan, tower, floor);
  rubble(plan, tower, tower.rubble.upper, top);
  for (const [degrees, y, dirX, dirZ, drop] of tower.vines) {
    const [x, z] = polar(degrees, outerAt(y) + 0.06);
    system.addVineAnchor(plan, x, y, z, dirX, dirZ, drop, 1);
  }

  for (const radius of [tower.inner + 0.22, tower.outer - 0.22]) ringBlocks(plan, radius, -0.5, top - 0.05, lowOpenings[0].half);
  ringBlocks(plan, tower.inner + 0.22, top - 0.05, top + BODY_ROOM);
  system.useLayer(plan, 'lower');
  buildTowerWreck(system, plan, tower);
}
