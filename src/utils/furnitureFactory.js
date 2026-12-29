// Šablona nábytku (stůl, výčepní pult, truhla, loďka, vesla), drobností, ponku, hliněné pece, kovárny, pochodně v zemi a sušáku na sítě, složených z prken, válců a kvádrů.
// Dřevo má pevné opotřebení (mech a špína dole), každý kus se staví jednou. Kusy s modelem z Meshy sem nepatří.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Material } from '@babylonjs/core/Materials/material';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import {
  createBuffer, meshFromBuffer, pushSheet, placeAlongX, placeUpright,
  turnPoint, pushPiece, pushPlacedBox, pushCylinder, pushHoop, flatPaint,
} from './buildingGeometry.js';
import { agePaint } from './agePaint.js';
import { logEndTexture } from './logEndTexture.js';
import { plankMaterial } from './plankFactory.js';
import { shaded, addLog, logShade } from './furnitureParts.js';
import { buildTimber } from './sawmillPieces.js';
import { buildLighthousePiece } from './lighthousePieces.js';
import { buildCryptPiece } from './cryptPieces.js';
import { buildRuneStone } from './runeStone.js';
import { pushMug, mapSheet, pushMapDagger } from './pirateTrinkets.js';
import { buildCandles, buildSkullPost, buildGhostLamp, buildHerbBed, buildClayPots, buildHerbBasket, buildToadCage, buildBooks } from './voodooCharms.js';
import { treasureMapTexture, logPageTexture, fishingNetTexture } from './pirateCloth.js';
import { createRng } from './rng.js';
import { signedNoise, smoothstep } from './noise.js';
import { CLIFF_TEXTURE, CLIFF_NORMAL, LOG_TEXTURE, LOG_NORMAL } from '../data/catalogs/assetPaths.js';
import { FURNITURE_STYLES, FURNITURE_WEAR, LOG_END_COLORS } from '../data/catalogs/furniture.js';

const templates = new WeakMap();
const materialSets = new WeakMap();

function materialsFor(scene) {
  const cached = materialSets.get(scene);
  if (cached) return cached;
  const painted = new StandardMaterial('furniturePaintMat', scene);
  painted.specularColor = new Color3(0.04, 0.04, 0.04);
  const logs = new StandardMaterial('furnitureLogMat', scene);
  const color = new Texture(LOG_TEXTURE, scene);
  color.wrapU = Texture.WRAP_ADDRESSMODE;
  color.wrapV = Texture.WRAP_ADDRESSMODE;
  color.anisotropicFilteringLevel = 4;
  logs.diffuseTexture = color;
  const bump = new Texture(LOG_NORMAL, scene);
  bump.wrapU = Texture.WRAP_ADDRESSMODE;
  bump.wrapV = Texture.WRAP_ADDRESSMODE;
  bump.gammaSpace = false;
  logs.bumpTexture = bump;
  logs.specularColor = new Color3(0.03, 0.03, 0.03);
  const ends = new StandardMaterial('furnitureLogEndMat', scene);
  ends.diffuseTexture = logEndTexture(scene, 'furnitureLogEnd', LOG_END_COLORS);
  ends.specularColor = new Color3(0.02, 0.02, 0.02);
  const glow = new StandardMaterial('furnitureGlowMat', scene);
  glow.disableLighting = true;
  glow.emissiveColor = new Color3(1, 1, 1);
  const stones = new StandardMaterial('furnitureStoneMat', scene);
  stones.diffuseTexture = new Texture(CLIFF_TEXTURE, scene);
  stones.bumpTexture = new Texture(CLIFF_NORMAL, scene);
  stones.bumpTexture.gammaSpace = false;
  stones.specularColor = new Color3(0.025, 0.025, 0.025);
  const set = { planks: plankMaterial(scene), painted, logs, ends, stones, glow, rune: glow };
  materialSets.set(scene, set);
  return set;
}

const SHEET_ART = { map: treasureMapTexture, page: logPageTexture, netRack: fishingNetTexture };

function sheetMaterial(scene, materials, kind) {
  if (materials[kind]) return materials[kind];
  const material = new StandardMaterial(`furniture_${kind}_sheet`, scene);
  material.diffuseTexture = SHEET_ART[kind](scene, `furniture_${kind}_art`, FURNITURE_STYLES[kind].colors);
  material.diffuseTexture.hasAlpha = true;
  material.useAlphaFromDiffuseTexture = true;
  material.transparencyMode = Material.MATERIAL_ALPHATEST;
  material.alphaCutOff = 0.4;
  material.backFaceCulling = false;
  material.twoSidedLighting = true;
  material.specularColor = new Color3(0.02, 0.02, 0.02);
  materials[kind] = material;
  return material;
}

function buildTable(out, style, place) {
  const paint = shaded(out, style);
  const { rng } = out;
  const [w, h, d] = style.size;
  const planks = Math.max(2, Math.round(d / style.plank));
  for (let k = 0; k < planks; k += 1) {
    const z = -d / 2 + (d / planks) * (k + 0.5);
    pushPiece(out.planks, place, [0, h - style.top / 2 + (rng() - 0.5) * 0.008, z], [w + (rng() - 0.5) * 0.04, style.top, d / planks - 0.008], paint, style.tile, rng);
  }
  const lx = w / 2 - style.inset;
  const lz = d / 2 - style.inset;
  for (const [x, z] of [[-lx, -lz], [lx, -lz], [-lx, lz], [lx, lz]]) {
    pushPiece(out.planks, place, [x, (h - style.top) / 2, z], [style.leg, h - style.top, style.leg], paint, style.tile, rng);
  }
  for (const z of [-lz, lz]) pushPiece(out.planks, place, [0, style.rail, z], [w - style.inset * 2, style.leg * 0.7, style.leg * 0.5], paint, style.tile, rng);
}



function buildBar(out, style, place) {
  const paint = shaded(out, style);
  const { rng } = out;
  const [w, h, d] = style.size;
  const { top, board, post } = style;
  const body = h - top;
  const depth = d + style.overhang;
  const rows = Math.max(2, Math.round(depth / style.plank));
  for (let k = 0; k < rows; k += 1) {
    const z = -d / 2 + (depth / rows) * (k + 0.5);
    pushPiece(out.planks, place, [(rng() - 0.5) * 0.03, h - top / 2 + (rng() - 0.5) * 0.006, z], [w + 0.08, top, depth / rows - 0.008], paint, style.tile, rng);
  }
  const boards = Math.max(2, Math.round(w / style.plank));
  for (let k = 0; k < boards; k += 1) {
    const x = -w / 2 + (w / boards) * (k + 0.5);
    pushPiece(out.planks, place, [x, body / 2, d / 2 - board / 2], [w / boards - 0.008, body, board], paint, style.tile, rng);
  }
  const sideBoards = Math.max(2, Math.round(d / style.plank));
  for (const x of [-w / 2 + board / 2, w / 2 - board / 2]) {
    for (let k = 0; k < sideBoards; k += 1) {
      const z = -d / 2 + (d / sideBoards) * (k + 0.5);
      pushPiece(out.planks, place, [x, body / 2, z], [board, body, d / sideBoards - 0.008], paint, style.tile, rng);
    }
  }
  for (const x of [-w / 2 + post / 2 + board, 0, w / 2 - post / 2 - board]) {
    pushPiece(out.planks, place, [x, body / 2, -d / 2 + post / 2], [post, body, post], paint, style.tile, rng);
  }
  pushPiece(out.planks, place, [0, style.shelf, 0], [w - board * 2, board, d - board * 2], paint, style.tile, rng);
  const railZ = d / 2 + style.railOut;
  pushCylinder(out.planks, place, [-w / 2 + 0.1, style.rail, railZ], [w / 2 - 0.1, style.rail, railZ], style.railRadius, paint, { sides: 8 });
  for (const x of [-w / 2 + 0.25, 0, w / 2 - 0.25]) {
    pushPiece(out.planks, place, [x, style.rail, d / 2 + style.railOut / 2], [0.045, 0.05, style.railOut], paint, style.tile, rng);
  }
}


function buildChest(out, style, place) {
  const wood = (x, y, z, up) => out.paint(style.tint, x, y, z, up);
  const iron = flatPaint(style.iron);
  const [w, h, d] = style.size;
  const body = h - style.lid;
  pushPlacedBox(out.planks, place, [0, body / 2, 0], [w, body, d], wood, {}, 1.2);
  pushPlacedBox(out.planks, place, [0, body + style.lid / 2, 0], [w + 0.02, style.lid, d + 0.02], wood, {}, 1.2);
  for (const x of style.bands) pushPlacedBox(out.painted, place, [x * w, h / 2, 0], [0.035, h + 0.012, d + 0.03], iron);
  for (const z of [-d / 2, d / 2]) pushPlacedBox(out.painted, place, [0, 0.03, z], [w + 0.02, 0.05, 0.012], iron);
  pushPlacedBox(out.painted, place, [0, body - 0.02, d / 2 + 0.018], [0.07, 0.09, 0.02], iron);
  for (const x of [-w / 2 - 0.02, w / 2 + 0.02]) pushPlacedBox(out.painted, place, [x, body * 0.7, 0], [0.02, 0.025, 0.12], iron);
}




function buildBoat(out, style, place) {
  const [length, , beam] = style.size;
  const base = style.trestle;
  const paint = (x, y, z, up) => out.paint(style.tint, x, y, z, up);
  const hull = (flip) => (u, v) => {
    const t = flip ? 1 - v : v;
    const angle = -Math.PI / 2 + Math.PI * t;
    const width = (beam / 2) * Math.pow(Math.sin(Math.PI * u), 0.55);
    const keel = style.depth * Math.pow(Math.sin(Math.PI * u), 0.3);
    const p = turnPoint(place, [(u - 0.5) * length, base + keel * Math.cos(angle), width * Math.sin(angle)]);
    return [p.x, p.y, p.z];
  };
  for (const flip of [false, true]) pushSheet(out.planks, 20, 8, hull(flip), paint);
  pushPlacedBox(out.planks, place, [0, base + style.depth + 0.02, 0], [length * 0.92, 0.05, 0.07], paint, {}, 1.2);
  for (const u of [0.25, 0.75]) {
    const x = (u - 0.5) * length;
    pushPlacedBox(out.planks, place, [x, base - 0.04, 0], [0.09, 0.08, beam + 0.2], paint, {}, 1.2);
    for (const z of [-beam / 2, beam / 2]) {
      for (const lean of [-0.18, 0.18]) pushPlacedBox(out.planks, place, [x + lean * 0.5, (base - 0.08) / 2, z], [0.06, base - 0.06, 0.06], paint, { tiltZ: lean }, 1.2);
    }
  }
}


function buildWorkbench(out, style, place) {
  const paint = shaded(out, style);
  const { rng } = out;
  const [w, h, d] = style.size;
  pushPiece(out.planks, place, [0, h - style.top / 2, 0], [w, style.top, d], paint, style.tile, rng);
  const lx = w / 2 - style.inset;
  const lz = d / 2 - style.inset;
  for (const [x, z] of [[-lx, -lz], [lx, -lz], [-lx, lz], [lx, lz]]) {
    pushPiece(out.planks, place, [x, (h - style.top) / 2, z], [style.leg, h - style.top, style.leg], paint, style.tile, rng);
  }
  pushPiece(out.planks, place, [0, style.shelf, 0], [w - style.inset * 2, style.top * 0.6, d - style.inset * 2], paint, style.tile, rng);
  for (const tool of style.tools) {
    pushPiece(out.planks, { ...place, yaw: place.yaw + tool.yaw }, [tool.at[0], h + tool.size[1] / 2, tool.at[1]], tool.size, paint, style.tile, rng);
  }
}




function buildNetRack(out, style, place) {
  const { rng } = out;
  const half = style.width / 2;
  for (const x of [-half, half]) {
    const pole = { from: -0.3, to: style.height, radius: style.post, startLift: 0, endLift: (rng() - 0.5) * 0.08, sag: 0, bow: 0.02, taper: 0.15, bulge: 0.04, bulgeWaves: 2, bulgePhase: rng(), segments: 4, sides: 8, shiftU: x, shiftV: 0 };
    addLog(out, pole, placeUpright(x, 0), logShade(out, style), style, false, true);
  }
  const bar = { from: -half - 0.12, to: half + 0.12, radius: style.bar, startLift: style.height - 0.08, endLift: style.height - 0.1, sag: 0.03, bow: 0, taper: 0.1, bulge: 0.03, bulgeWaves: 1, bulgePhase: 0, segments: 5, sides: 8, shiftU: 0, shiftV: 0 };
  addLog(out, bar, placeAlongX(0), logShade(out, style), style);
  const top = style.height - 0.1;
  out.sheet = createBuffer();
  const white = (x, y, z, up) => out.paint([1, 1, 1], x, y, z, up);
  for (const side of [-1, 1]) {
    pushSheet(out.sheet, 14, 8, (u, v) => {
      const x = -half + 0.1 + u * (style.width - 0.2);
      const hang = style.sag * 4 * u * (1 - u) * v;
      return [x, top - v * style.drop * (0.85 + 0.15 * Math.sin(u * 7)) - hang, side * (0.03 + v * style.sideDrop)];
    }, white);
  }
}


function buildOars(out, style, place) {
  const paint = shaded(out, style);
  const [blade, thick, wide] = style.blade;
  for (const [yaw, dz] of [[0.1, -0.12], [-0.18, 0.14]]) {
    const turned = { ...place, yaw: (place.yaw || 0) + yaw };
    pushCylinder(out.planks, turned, [-style.length / 2, style.radius, dz], [style.length / 2 - blade, style.radius, dz], style.radius, paint, { sides: 8 });
    pushPiece(out.planks, turned, [style.length / 2 - blade / 2, thick / 2 + 0.005, dz], [blade, thick, wide], paint, style.tile, out.rng);
  }
}


export function lampLift(kind) {
  const style = FURNITURE_STYLES[kind];
  return { light: style.height + 0.1, flame: style.height - 0.02 };
}

function buildTorch(out, style, place) {
  const [headRadius, headLength] = style.head;
  const base = turnPoint(place, [0, 0, 0]);
  const pole = { from: base.y - style.sink, to: base.y + style.height - headLength * 0.6, radius: style.pole, startLift: 0, endLift: 0, sag: 0, bow: 0.01, taper: 0.15, bulge: 0.04, bulgeWaves: 2, bulgePhase: 0.2, segments: 4, sides: 8, shiftU: 0, shiftV: 0 };
  addLog(out, pole, placeUpright(base.x, base.z), logShade(out, style), style, false, false);
  const head = (x, y, z, up) => out.paint(style.headTint, x, y, z, up);
  const band = flatPaint(style.bandTint);
  const top = style.height;
  pushCylinder(out.painted, place, [0, top - headLength, 0], [0, top, 0], headRadius, head, { sides: 9, taper: -0.15, bulge: 0.12 });
  for (const at of style.bands) {
    pushHoop(out.painted, place, [0, top - headLength + at, 0], headRadius + style.band * 0.5, style.band, 'xz', band, 10);
  }
}


function buildFurnace(out, style, place) {
  const { height, body, mouth, stones } = style;
  const clay = (x, y, z) => {
    const smoke = Math.max(
      smoothstep(height * 0.72, height, y),
      z > 0 ? 1 - smoothstep(mouth.radius * 0.9, mouth.radius * 2, Math.hypot(x, y - mouth.y - 0.08)) : 0,
    ) * 0.75;
    const shade = 1 + signedNoise(x * 5 + y * 3, z * 5 - y * 4) * 0.12;
    return style.clay.map((value, i) => (value * (1 - smoke) + style.soot[i] * smoke) * shade);
  };
  const soot = flatPaint(style.soot);
  const top = body.radius * (1 - body.taper);
  pushCylinder(out.painted, place, [0, -0.1, 0], [0, height - style.rim, 0], body.radius, clay, { sides: style.sides, segments: 10, taper: body.taper, bulge: body.bulge });
  pushHoop(out.painted, place, [0, height - style.rim, 0], top, style.rim, 'xz', clay, style.sides);
  pushCylinder(out.painted, place, [0, height - style.rim, 0], [0, height - style.rim + 0.01, 0], top * 0.85, soot, { sides: style.sides });
  pushCylinder(out.painted, place, [0, mouth.y, 0], [0, mouth.y, mouth.front], mouth.radius, soot, { sides: 14 });
  pushCylinder(out.painted, place, [0, mouth.y - 0.03, 0], [0, mouth.y - 0.03, mouth.front + 0.006], mouth.radius * 0.6, flatPaint(style.ember), { sides: 12 });
  pushHoop(out.painted, place, [0, mouth.y, mouth.front], mouth.radius + style.rim * 0.5, style.rim, 'xy', clay, 14);
  for (let k = 1; k < stones.count; k += 1) {
    const yaw = (k / stones.count) * Math.PI * 2;
    const shade = 1 + (out.rng() - 0.5) * stones.shade;
    const tint = style.stone.map((value) => value * shade);
    const paint = (x, y, z, up) => out.paint(tint, x, y, z, up);
    pushPlacedBox(out.painted, place, [Math.sin(yaw) * stones.ring, stones.size[1] * 0.35, Math.cos(yaw) * stones.ring],
      [stones.size[0], stones.size[1] * (0.85 + out.rng() * 0.4), stones.size[2]], paint, { yaw: yaw + (out.rng() - 0.5) * 0.3, tiltX: (out.rng() - 0.5) * 0.2 });
  }
}

function buildForge(out, style, place) {
  const { rng } = out;
  const { hearth, stump, anvil, bellows, hammer } = style;
  const iron = flatPaint(style.iron);
  const soot = flatPaint(style.soot);
  const wood = (x, y, z, up) => out.paint(style.tint, x, y, z, up);
  const [w, h, d] = hearth.size;
  const rowHeight = h / hearth.rows;
  const stone = (x, y, z, size) => {
    const shade = 1 + (rng() - 0.5) * hearth.shade;
    const tint = style.stone.map((value) => value * shade);
    pushPlacedBox(out.painted, place, [x, y, z], size, (px, py, pz, up) => out.paint(tint, px, py, pz, up), { yaw: (rng() - 0.5) * 0.08 });
  };
  const wall = (z, rows) => {
    for (let row = 0; row < rows; row += 1) {
      const count = row % 2 ? 4 : 3;
      for (let k = 0; k < count; k += 1) {
        stone(hearth.x - w / 2 + (w / count) * (k + 0.5), rowHeight * (row + 0.5), z, [w / count - 0.012, rowHeight - 0.01, hearth.stone + (rng() - 0.5) * 0.03]);
      }
    }
  };
  wall(d / 2 - hearth.stone / 2, hearth.rows);
  wall(-d / 2 + hearth.stone / 2, hearth.backRows);
  for (const side of [-1, 1]) {
    for (let row = 0; row < hearth.rows; row += 1) {
      stone(hearth.x + side * (w / 2 - hearth.stone / 2), rowHeight * (row + 0.5), 0, [hearth.stone + (rng() - 0.5) * 0.03, rowHeight - 0.01, d - hearth.stone * 2 + 0.02]);
    }
  }
  const bed = h - 0.08;
  pushPlacedBox(out.painted, place, [hearth.x, bed / 2, 0], [w - 0.06, bed, d - 0.06], soot);
  for (let k = 0; k < hearth.coals; k += 1) {
    const size = 0.05 + rng() * 0.04;
    const paint = k % 3 === 0 ? flatPaint(style.ember) : soot;
    pushPlacedBox(out.painted, place, [hearth.x + (rng() - 0.5) * (w - hearth.stone * 2), bed + size * 0.35, (rng() - 0.5) * (d - hearth.stone * 2)], [size, size, size], paint, { yaw: rng() * Math.PI, tiltX: rng() - 0.5 });
  }

  const trunk = { from: -0.1, to: stump.height, radius: stump.radius, startLift: 0, endLift: 0, sag: 0, bow: 0, taper: 0.06, bulge: 0.04, bulgeWaves: 2, bulgePhase: 0.3, segments: 4, sides: 12, shiftU: 0, shiftV: 0 };
  addLog(out, trunk, placeUpright(stump.x, 0), logShade(out, style), style, false, true);
  let level = stump.height;
  for (const size of [anvil.foot, anvil.waist, anvil.face]) {
    pushPlacedBox(out.painted, place, [stump.x, level + size[1] / 2, 0], size, iron);
    level += size[1];
  }
  const hornY = level - anvil.face[1] / 2;
  const hornX = stump.x + anvil.face[0] / 2 - 0.01;
  pushCylinder(out.painted, place, [hornX, hornY, 0], [hornX + anvil.horn, hornY + 0.015, 0], anvil.face[1] / 2, iron, { sides: 10, taper: 0.8 });

  const { from, to, y, radius, board, pipe } = bellows;
  const leather = flatPaint(style.leather);
  pushCylinder(out.painted, place, [from, y, 0], [to, y, 0], radius * 0.9, leather, { sides: 14, segments: 4, taper: 0.65 });
  pushCylinder(out.planks, place, [from - board, y, 0], [from, y, 0], radius, wood, { sides: 14 });
  for (const along of [0.3, 0.6]) {
    pushHoop(out.painted, place, [from + (to - from) * along, y, 0], radius * 0.9 * (1 - 0.65 * along), 0.012, 'yz', flatPaint(style.leather.map((value) => value * 0.6)), 14);
  }
  pushCylinder(out.painted, place, [to - 0.02, y, 0], [hearth.x - w / 2 + 0.03, y, 0], pipe, iron, { sides: 8 });
  for (const side of [-1, 1]) {
    pushPlacedBox(out.planks, place, [from + 0.08, y / 2, side * (radius + 0.01)], [0.06, y, 0.05], wood, {}, style.tile);
  }
  pushPlacedBox(out.planks, place, [from + 0.08, y - radius - 0.02, 0], [0.06, 0.05, radius * 2], wood, {}, style.tile);

  const hammerY = h + hammer.head[1] / 2;
  const hammerX = hearth.x + hammer.x;
  pushCylinder(out.planks, place, [hammerX - hammer.handle / 2, hammerY, hammer.z], [hammerX + hammer.handle / 2, hammerY, hammer.z], 0.014, wood, { sides: 8 });
  pushPlacedBox(out.painted, place, [hammerX + hammer.handle / 2, hammerY, hammer.z], hammer.head, iron);
}

function buildGrate(out, piece, style, place) {
  const [half, depth] = piece.box;
  const iron = flatPaint(style.iron);
  const rust = flatPaint(style.rust);
  const brass = flatPaint(style.brass);
  const box = (at, size, paint) => pushPlacedBox(out.painted, place, at, size, paint);
  const span = half - 0.12;
  for (let i = 0; i < style.bars; i++) {
    const x = span * (2 * i / (style.bars - 1) - 1);
    const width = i === 0 || i === style.bars - 1 ? 0.15 : 0.075;
    const shade = 0.8 + out.rng() * 0.4;
    box([x, (piece.height - 0.14) / 2, 0], [width, piece.height + 0.14, width], flatPaint(style.iron.map(c => c * shade)));
    box([x, 0.1, 0], [width + 0.02, 0.25 + out.rng() * 0.2, width + 0.02], rust);
    for (const y of [0.52, 2.26]) {
      box([x, y, 0], [width + 0.04, 0.21, 0.19], rust);
      pushCylinder(out.painted, place, [x, y, -0.115], [x, y, 0.115], 0.035, iron, { sides: 6 });
    }
  }
  for (const y of [0.52, 2.26]) box([0, y, 0], [half * 2, 0.13, 0.17], iron);
  box([0, 1.35, 0], [half * 2, 0.085, 0.13], rust);
  for (const side of [-1, 1]) {
    const z = side * depth;
    for (let i = -4; i <= 4; i++) {
      pushHoop(out.painted, place, [i * 0.135, 1.23 + i * i * 0.009, z], 0.075, 0.016, i % 2 ? 'xz' : 'xy', iron, 8);
    }
    pushHoop(out.painted, place, [0, 1.17, z], 0.09, 0.029, 'xy', rust);
    box([0, 1.02, z], [0.28, 0.23, 0.1], brass);
    box([0, 1.02, z + side * 0.052], [0.042, 0.1, 0.01], iron);
  }
}

function buildSmugglerDoor(out, place) {
  const iron = flatPaint([0.24, 0.22, 0.18]);
  const wood = flatPaint([0.81, 0.62, 0.41]);
  pushPlacedBox(out.planks, place, [0, 1.45, 0], [2, 3.08, 0.04], wood);
  for (let i = 0; i < 10; i++) {
    pushPiece(out.planks, place, [i * 0.2 - 0.9, 1.45, 0], [0.194, 3.08, 0.13], wood, 1.4, out.rng);
  }
  for (const side of [-1, 1]) {
    for (const y of [0.33, 2.24, 2.82]) {
      pushPlacedBox(out.painted, place, [0, y, side * 0.077], [1.99, 0.105, 0.038], iron);
      for (let i = -4; i <= 4; i++) pushCylinder(out.painted, place, [i * 0.21, y, 0], [i * 0.21, y, side * 0.113], 0.031, iron, { sides: 6 });
    }
    pushHoop(out.painted, place, [0.64, 1.06, side * 0.12], 0.098, 0.023, 'xy', iron);
    pushPlacedBox(out.painted, place, [0.64, 1.16, side * 0.09], [0.12, 0.13, 0.11], iron);
  }
  pushPiece(out.planks, place, [0, 1.38, -0.13], [2, 0.18, 0.12], wood, 1.5, out.rng);
  for (const x of [-0.74, 0.74]) pushPlacedBox(out.painted, place, [x, 1.38, -0.2], [0.09, 0.32, 0.055], iron);
}

function buildContraband(out, place) {
  const cord = flatPaint([0.36, 0.23, 0.11]);
  for (let i = 0; i < 6; i++) {
    const y = 0.05 + i * 0.087;
    const cloth = flatPaint([[0.55, 0.31, 0.18], [0.45, 0.49, 0.38], [0.69, 0.55, 0.33]][i % 3]);
    pushPlacedBox(out.painted, place, [0, y, 0], [0.97, 0.087, 0.62], cloth, { yaw: out.rng() * 0.05 });
    pushCylinder(out.painted, place, [-0.48, y, -0.3], [0.48, y, -0.3], 0.045, cloth, { sides: 8 });
  }
  for (const x of [-0.29, 0.29]) {
    for (const z of [-0.335, 0.32]) pushPlacedBox(out.painted, place, [x, 0.27, z], [0.042, 0.54, 0.035], cord);
    pushPlacedBox(out.painted, place, [x, 0.532, 0], [0.042, 0.025, 0.69], cord);
  }
  pushPlacedBox(out.painted, place, [0, 0.54, 0], [0.98, 0.02, 0.04], cord);
  pushCylinder(out.painted, place, [0.29, 0.54, 0], [0.29, 0.57, 0], 0.072, flatPaint([0.61, 0.12, 0.06]));
}

function buildRatNest(out, place) {
  for (let i = 0; i < 96; i++) {
    const a = i * 2.4;
    const r = 0.27 + out.rng() * 0.44;
    const h = 0.04 + (1 - Math.abs(r - 0.48) * 4) * out.rng() * 0.24;
    const straw = flatPaint(i % 3 ? [0.47, 0.31, 0.14] : [0.71, 0.57, 0.29]);
    pushPlacedBox(out.painted, place, [r * Math.sin(a), h, r * Math.cos(a)], [0.25 + out.rng() * 0.33, 0.042, 0.063], straw, { yaw: a + out.rng() * 0.8, tiltZ: out.rng() * 0.4 - 0.2 });
  }
  for (let i = 0; i < 7; i++) {
    const x = out.rng() - 0.5;
    const z = out.rng() - 0.5;
    pushCylinder(out.painted, place, [x, 0.12, z], [x + 0.22, 0.16, z + out.rng() * 0.19], 0.028, flatPaint([0.8, 0.75, 0.57]), { sides: 6 });
  }
}

function buildBottleRack(out, place) {
  const plank = (at, size) => pushPiece(out.planks, place, at, size, flatPaint([0.72, 0.58, 0.44]), 1.2, out.rng);
  for (const x of [-0.74, 0.74]) plank([x, 0.82, 0], [0.09, 1.64, 0.49]);
  for (let row = 0; row <= 3; row++) {
    const y = 0.13 + row * 0.49;
    plank([0, y, 0], [1.56, 0.07, 0.48]);
    if (row === 3) break;
    for (let i = -3; i <= 3; i++) {
      if (out.rng() < 0.24) continue;
      const x = i * 0.19;
      const paint = flatPaint(i % 2 ? [0.18, 0.33, 0.21] : [0.49, 0.24, 0.09]);
      const bottle = (lo, hi, radius, tint) => pushCylinder(out.painted, place, [x, y + lo, 0], [x, y + hi, 0], radius, tint, { sides: 8 });
      bottle(0.035, 0.27, 0.077, paint);
      bottle(0.27, 0.39, 0.034, paint);
      bottle(0.39, 0.415, 0.028, flatPaint([0.67, 0.51, 0.29]));
      bottle(0.1, 0.18, 0.079, flatPaint([0.76, 0.64, 0.4]));
    }
  }
}

function buildStoneSteps(out, place) {
  for (let i = 0; i < 5; i++) {
    const tone = 0.72 + out.rng() * 0.2;
    pushPlacedBox(out.painted, place, [0, i * 0.1 - 0.29, i * 0.4 - 0.8], [1.43 + out.rng() * 0.25, 0.29, 0.41], flatPaint([tone, tone * 0.98, tone * 0.91]), { yaw: out.rng() * 0.045 - 0.022 });
  }
}

function buildBrew(out, style, place) {
  pushCylinder(out.glow, place, [0, 0, 0], [0, 0.015, 0], style.radius, flatPaint(style.color), { sides: 20 });
  for (let i = 0; i < style.bubbles; i += 1) {
    const reach = style.radius * 0.85 * Math.sqrt((i + 0.5) / style.bubbles);
    const at = [Math.sin(i * 2.4) * reach, Math.cos(i * 2.4) * reach];
    const size = style.bubble[0] + (style.bubble[1] - style.bubble[0]) * out.rng();
    pushCylinder(out.glow, place, [at[0], 0.01, at[1]], [at[0], size * 0.8, at[1]], size, flatPaint(style.color.map((value) => Math.min(1, value * 1.25))), { sides: 9, taper: 0.6, segments: 3 });
  }
}

function buildPlankHeap(out, style, place) {
  const paint = shaded(out, style);
  const { rng } = out;
  for (let k = 0; k < style.count; k += 1) {
    const length = style.length[0] + (style.length[1] - style.length[0]) * rng();
    const layer = Math.floor(k / 3);
    const spread = style.spread * (1 - layer * 0.18);
    const at = [(rng() - 0.5) * 2 * spread, 0.03 + layer * 0.075 + rng() * 0.02, (rng() - 0.5) * 2 * spread];
    pushPlacedBox(out.planks, place, at, [length, style.thick, style.width * (0.8 + rng() * 0.5)], paint, { yaw: rng() * Math.PI, tiltZ: (rng() - 0.5) * 0.16 }, style.tile);
  }
}

function buildKey(out, style, place) {
  const iron = flatPaint(style.iron);
  const y = style.thick;
  pushCylinder(out.painted, place, [0, y, 0], [style.length, y, 0], style.thick, iron, { sides: 8 });
  for (const [x, size] of [[style.length - 0.012, 0.034], [style.length - 0.036, 0.026]]) {
    pushPlacedBox(out.painted, place, [x, y, size / 2], [0.012, style.thick * 1.6, size], iron);
  }
  const loop = (cx, cz, radius, thick, paint) => {
    const point = (k) => [cx + Math.cos((k / 10) * Math.PI * 2) * radius, y, cz + Math.sin((k / 10) * Math.PI * 2) * radius];
    for (let k = 0; k < 10; k += 1) pushCylinder(out.painted, place, point(k), point(k + 1), thick, paint, { sides: 6 });
  };
  loop(-style.ring, 0, style.ring, style.thick * 0.85, iron);
  loop(-style.ring * 3, 0.012, style.ring * 1.5, 0.003, flatPaint(style.twine));
}

function buildSeaStone(out, style, place) {
  const ash = flatPaint(style.ash);
  pushCylinder(out.painted, place, [0, -0.02, 0], [0, 0.045, 0], style.mound, ash, { sides: 12, taper: 0.55 });
  pushCylinder(out.glow, place, [0, 0.02, 0], [0, 0.02 + style.radius * 1.5, 0], style.radius, flatPaint(style.glow), { sides: 10, taper: 0.55, segments: 3 });
}

function buildPiece(out, piece) {
  const style = FURNITURE_STYLES[piece.kind];
  const place = { x: 0, y: piece.lift || 0, z: 0, yaw: 0, tilt: piece.tilt || 0 };
  if (piece.kind === 'map') {
    out.sheet = mapSheet(style, place);
    pushMapDagger(out.painted, style, place);
  } else if (piece.kind === 'page') out.sheet = mapSheet(style, place);
  else if (piece.kind === 'plankHeap') buildPlankHeap(out, style, place);
  else if (piece.kind === 'key') buildKey(out, style, place);
  else if (piece.kind === 'seaStone') buildSeaStone(out, style, place);
  else if (piece.kind === 'mug') pushMug(out.painted, style, place);
  else if (piece.kind === 'torch') buildTorch(out, style, place);
  else if (piece.kind === 'smugglerDoor') buildSmugglerDoor(out, place);
  else if (piece.kind === 'contraband') buildContraband(out, place);
  else if (piece.kind === 'ratNest') buildRatNest(out, place);
  else if (piece.kind === 'bottleRack') buildBottleRack(out, place);
  else if (piece.kind === 'stoneSteps') buildStoneSteps(out, place);
  else if (piece.kind === 'candles') buildCandles(out, style);
  else if (piece.kind === 'skullPost') buildSkullPost(out, style, piece);
  else if (piece.kind === 'ghostLamp') buildGhostLamp(out, style, piece);
  else if (piece.kind === 'herbBed') buildHerbBed(out, style);
  else if (piece.kind === 'clayPots') buildClayPots(out, style);
  else if (piece.kind === 'herbBasket') buildHerbBasket(out, style);
  else if (piece.kind === 'toadCage') buildToadCage(out, style);
  else if (piece.kind === 'books') buildBooks(out, style);
  else if (piece.kind === 'brew') buildBrew(out, style, place);
  else if (piece.kind === 'grate') buildGrate(out, piece, style, place);
  else if (piece.kind === 'furnace') buildFurnace(out, style, place);
  else if (piece.kind === 'forge') buildForge(out, style, place);
  else if (piece.kind === 'workbench') buildWorkbench(out, style, place);
  else if (piece.kind === 'table') buildTable(out, style, place);
  else if (piece.kind === 'bar') buildBar(out, style, place);
  else if (piece.kind === 'chest') buildChest(out, style, place);
  else if (piece.kind === 'boat') buildBoat(out, style, place);
  else if (piece.kind === 'netRack') buildNetRack(out, style, place);
  else if (piece.kind === 'oars') buildOars(out, style, place);
  else if (piece.kind === 'timber') buildTimber(out, piece, style, place);
  else if (piece.kind === 'runeStone') buildRuneStone(out, style);
  else if (piece.kind === 'lighthouse') buildLighthousePiece(out, piece, style);
  else if (piece.kind === 'crypt') buildCryptPiece(out, piece, style);
}

export function furnitureTemplate(scene, piece) {
  let byPiece = templates.get(scene);
  if (!byPiece) {
    byPiece = new Map();
    templates.set(scene, byPiece);
  }
  const cached = byPiece.get(piece);
  if (cached && !cached.isDisposed()) return cached;
  const out = {
    planks: createBuffer(),
    painted: createBuffer(),
    logs: createBuffer(),
    ends: createBuffer(),
    stones: createBuffer(),
    glow: createBuffer(),
    rune: createBuffer(),
    sheet: null,
    rng: createRng(piece.seed),
    paint: agePaint(FURNITURE_WEAR, piece.seed),
  };
  buildPiece(out, piece);
  const materials = materialsFor(scene);
  const root = new TransformNode(`tplFurniture_${piece.kind}_${piece.seed}`, scene);
  for (const part of ['planks', 'painted', 'logs', 'ends', 'stones', 'glow', 'rune', 'sheet']) {
    if (!out[part]) continue;
    const mesh = meshFromBuffer(`furniture_${piece.kind}_${piece.seed}_${part}`, out[part], scene);
    if (!mesh) continue;
    if (piece.kind === 'stoneSteps') {
      mesh.material = new StandardMaterial('wornStoneSteps', scene);
      mesh.material.diffuseTexture = new Texture(CLIFF_TEXTURE, scene);
      mesh.material.specularColor.set(0.025, 0.025, 0.025);
    } else mesh.material = part === 'sheet' ? sheetMaterial(scene, materials, piece.kind) : materials[part];
    mesh.parent = root;
  }
  root.setEnabled(false);
  byPiece.set(piece, root);
  return root;
}
