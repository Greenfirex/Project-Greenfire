// Šablona nábytku (i kulatého stolu, stoliček a výčepního pultu), drobností, ponku, lucerny, pochodně v zemi, děla, pytlů, sušáku na sítě a rozcestníku, složených z prken, válců a kvádrů. Dřevo má pevné opotřebení
// (mech a špína dole), každý kus se staví jednou. Sklíčka a plamínek lucerny jsou zvlášť (`…_glass`, `…_flame`), aby jim šlo svítit.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Material } from '@babylonjs/core/Materials/material';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import {
  createBuffer, meshFromBuffer, pushBox, pushLog, pushLogEnd, pushSheet, placeAlongX, placeUpright,
  turnPoint, pushPiece, pushPlacedBox, pushCylinder, pushHoop, flatPaint,
} from './buildingGeometry.js';
import { agePaint } from './agePaint.js';
import { logEndTexture } from './logEndTexture.js';
import { plankMaterial } from './plankFactory.js';
import { pushBottle, pushMug, pushSpyglass, pushCompass, mapSheet, pushMapDagger } from './pirateTrinkets.js';
import { treasureMapTexture, logPageTexture, fishingNetTexture } from './pirateCloth.js';
import { createRng } from './rng.js';
import { LOG_TEXTURE, LOG_NORMAL } from '../data/catalogs/assetPaths.js';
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
  const set = { planks: plankMaterial(scene), painted, logs, ends };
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

function lampMaterial(scene, materials, part) {
  if (materials[part]) return materials[part];
  const style = FURNITURE_STYLES.lantern;
  const material = new StandardMaterial(`furnitureLamp_${part}`, scene);
  if (part === 'glass') {
    material.diffuseColor = Color3.FromArray(style.glass);
    material.specularColor = new Color3(0.3, 0.3, 0.3);
    material.alpha = style.glassAlpha;
  } else {
    material.disableLighting = true;
    material.diffuseColor = Color3.Black();
  }
  material.emissiveColor = Color3.Black();
  materials[part] = material;
  return material;
}

function shaded(out, style) {
  const shade = 1 + (out.rng() - 0.5) * (style.shadeSpread || 0);
  const tint = style.tint.map((value) => value * shade);
  return (x, y, z, up) => out.paint(tint, x, y, z, up);
}

function addLog(out, log, place, tint, style, capFrom = true, capTo = true) {
  const paint = (x, y, z, up) => out.paint(tint, x, y, z, up, 0, style.weather);
  const rings = pushLog(out.logs, log, place, paint, style.logTile);
  if (capFrom) pushLogEnd(out.ends, rings[0], log.sides, out.rng() * Math.PI * 2, -1, place, paint);
  if (capTo) pushLogEnd(out.ends, rings[rings.length - 1], log.sides, out.rng() * Math.PI * 2, 1, place, paint);
}

function logShade(out, style) {
  const shade = 1 + (out.rng() - 0.5) * style.logShadeSpread;
  return style.logTint.map((value) => value * shade);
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

function buildRoundTable(out, style, place) {
  const paint = shaded(out, style);
  const { rng } = out;
  const { radius, height: h, top } = style;
  const strips = Math.max(3, Math.round((radius * 2) / style.plank));
  const pitch = (radius * 2) / strips;
  for (let k = 0; k < strips; k += 1) {
    const z = -radius + pitch * (k + 0.5);
    const length = 2 * Math.sqrt(radius * radius - z * z);
    pushPiece(out.planks, place, [(rng() - 0.5) * 0.02, h - top / 2 + (rng() - 0.5) * 0.006, z], [length, top, pitch - 0.008], paint, style.tile, rng);
  }
  const under = h - top;
  for (const turn of [0, Math.PI / 2]) {
    const turned = { ...place, yaw: (place.yaw || 0) + turn };
    pushPiece(out.planks, turned, [0, under - style.batten / 2, 0], [radius * 1.5, style.batten, style.batten * 0.8], paint, style.tile, rng);
    pushPiece(out.planks, turned, [0, style.foot / 2, 0], [radius * 1.6, style.foot, style.foot * 1.2], paint, style.tile, rng);
  }
  pushCylinder(out.planks, place, [0, style.foot, 0], [0, under - style.batten, 0], style.post, paint, { sides: 10 });
}

function buildStool(out, style, piece, place) {
  const paint = shaded(out, style);
  const seat = piece.tall ? style.tallSeat : style.seat;
  const { radius, top, leg } = style;
  pushCylinder(out.planks, place, [0, seat - top, 0], [0, seat, 0], radius, paint, { sides: 14 });
  const legs = [];
  for (let k = 0; k < 3; k += 1) {
    const angle = (k / 3) * Math.PI * 2 + (out.rng() - 0.5) * 0.2;
    const dirX = Math.cos(angle);
    const dirZ = Math.sin(angle);
    const head = [dirX * radius * 0.6, seat - top, dirZ * radius * 0.6];
    const foot = [dirX * (radius * 0.6 + style.splay * seat), 0, dirZ * (radius * 0.6 + style.splay * seat)];
    pushCylinder(out.planks, place, foot, head, leg, paint, { sides: 6 });
    legs.push((share) => foot.map((value, axis) => value + (head[axis] - value) * share));
  }
  legs.forEach((along, k) => {
    pushCylinder(out.planks, place, along(style.rung), legs[(k + 1) % legs.length](style.rung), leg * 0.6, paint, { sides: 5 });
  });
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

function buildChair(out, style, place) {
  const paint = shaded(out, style);
  const { rng } = out;
  const [w, , d] = style.size;
  const seat = style.seat;
  pushPiece(out.planks, place, [0, seat, 0], [w, style.top, d], paint, style.tile, rng);
  const lx = w / 2 - style.leg / 2;
  const lz = d / 2 - style.leg / 2;
  for (const [x, z] of [[-lx, -lz], [lx, -lz], [-lx, lz], [lx, lz]]) {
    pushPiece(out.planks, place, [x, seat / 2, z], [style.leg, seat, style.leg], paint, style.tile, rng);
  }
  const back = style.size[1] - seat;
  for (const x of [-lx, lx]) pushPiece(out.planks, place, [x, seat + back / 2, -lz], [style.leg, back, style.leg], paint, style.tile, rng);
  for (const share of style.slats) pushPiece(out.planks, place, [0, seat + back * share, -lz], [w - style.leg, style.slat, style.leg * 0.6], paint, style.tile, rng);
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

function buildBarrel(out, style, piece) {
  const { rng } = out;
  const { height, radius } = style;
  const paint = shaded(out, style);
  const hoopPaint = (x, y, z, up) => out.paint(style.hoopTint, x, y, z, up);
  const place = piece.lying ? placeAlongX(0) : placeUpright(0, 0);
  const from = piece.lying ? -height / 2 : 0;
  const lift = piece.lying ? radius * (1 + style.bulge) : 0;
  const shape = (start, end, r, bulge, staves) => ({
    from: start, to: end, radius: r, startLift: lift, endLift: lift, sag: 0, bow: 0, taper: 0,
    bulge, bulgeWaves: 1, bulgePhase: 0, segments: 8, sides: style.sides, shiftU: rng(), shiftV: rng(), staves,
  });
  const rings = pushLog(out.planks, shape(from, from + height, radius, style.bulge, style.staves / style.texturePlanks), place, paint, style.tile);
  pushLogEnd(out.planks, rings[0], style.sides, rng() * Math.PI * 2, -1, place, paint);
  pushLogEnd(out.planks, rings[rings.length - 1], style.sides, rng() * Math.PI * 2, 1, place, paint);
  for (const at of style.hoops) {
    const swell = radius * (1 + style.bulge * Math.sin(at * Math.PI)) + style.hoopOut;
    const middle = from + at * height;
    pushLog(out.planks, shape(middle - style.hoopWidth / 2, middle + style.hoopWidth / 2, swell, 0), place, hoopPaint, style.tile);
  }
}

function buildCrate(out, style, crate) {
  const { rng } = out;
  const [x, z] = crate.at || [0, 0];
  const size = style.size * (crate.scale || 1);
  const t = style.thickness;
  const y0 = crate.lift || 0;
  const yaw = crate.yaw || 0;
  const paint = shaded(out, style);
  const half = size / 2;
  const panels = [
    [[0, t / 2 - half, 0], [size, t, size]],
    [[half - t / 2, 0, 0], [t, size, size]],
    [[t / 2 - half, 0, 0], [t, size, size]],
    [[0, 0, half - t / 2], [size, size, t]],
    [[0, 0, t / 2 - half], [size, size, t]],
  ];
  if (!crate.open) panels.push([[0, half - t / 2, 0], [size, t, size]]);
  for (const [[ox, oy, oz], dims] of panels) {
    pushBox(out.planks, {
      center: [x + ox * Math.cos(yaw) + oz * Math.sin(yaw), y0 + half + oy, z - ox * Math.sin(yaw) + oz * Math.cos(yaw)],
      size: dims,
      yaw,
      shiftU: rng(),
      shiftV: rng(),
    }, paint, style.tile);
  }
  if (!crate.open) return;
  const reach = size * 0.95;
  pushBox(out.planks, {
    center: [x + reach * Math.cos(yaw + 0.4), y0 + t / 2 + 0.01, z - reach * Math.sin(yaw + 0.4)],
    size: [size, t, size],
    yaw: yaw + 0.7,
    tiltX: 0.05,
    shiftU: rng(),
  }, paint, style.tile);
}

function buildAnchor(out, style, place) {
  const iron = flatPaint(style.iron);
  const r = style.thick;
  const h = style.height;
  const w = style.width;
  pushCylinder(out.painted, place, [0, 0.1, 0], [0, h, 0], r, iron);
  pushHoop(out.painted, place, [0, h + style.ring, 0], style.ring, r * 0.6, 'xy', iron);
  pushCylinder(out.painted, place, [-w * 0.45, h - 0.14, 0], [w * 0.45, h - 0.14, 0], r * 0.8, iron);
  for (const sign of [-1, 1]) {
    pushCylinder(out.painted, place, [0, 0.1, 0], [sign * w * 0.3, 0.16, 0], r, iron);
    pushCylinder(out.painted, place, [sign * w * 0.3, 0.16, 0], [sign * w * 0.48, 0.42, 0], r * 0.9, iron);
    pushPlacedBox(out.painted, place, [sign * w * 0.5, 0.4, 0], [0.15, 0.17, 0.04], iron);
  }
  pushPlacedBox(out.painted, place, [0, 0.1, 0], [r * 3, r * 3, r * 3], iron);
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

function buildBench(out, style, place) {
  const [length, height] = style.size;
  const seat = style.seat;
  for (const x of [-length * 0.32, length * 0.32]) {
    const foot = turnPoint(place, [x, 0, 0]);
    const stump = { from: foot.y - 0.1, to: foot.y + height - seat * 1.6, radius: style.stump, startLift: 0, endLift: 0, sag: 0, bow: 0, taper: 0.1, bulge: 0.05, bulgeWaves: 1, bulgePhase: 0, segments: 3, sides: 10, shiftU: x, shiftV: 0 };
    addLog(out, stump, placeUpright(foot.x, foot.z), logShade(out, style), style, false, true);
  }
  const log = { from: -length / 2, to: length / 2, radius: seat, startLift: place.y + height - seat, endLift: place.y + height - seat, sag: 0.02, bow: 0.02, taper: 0.12, bulge: 0.05, bulgeWaves: 2, bulgePhase: 0.3, segments: 6, sides: 10, shiftU: -length / 2, shiftV: 0 };
  const yaw = place.yaw || 0;
  const along = (a, lift, side) => [place.x + a * Math.cos(yaw) + side * Math.sin(yaw), lift, place.z - a * Math.sin(yaw) + side * Math.cos(yaw)];
  addLog(out, log, along, logShade(out, style), style);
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

function buildSack(out, style, piece) {
  const tie = flatPaint(style.tie);
  for (const sack of piece.sacks) {
    const scale = sack.scale || 1;
    const [x, z] = sack.at || [0, 0];
    const place = { x, y: sack.lift || 0, z, yaw: out.rng() * Math.PI * 2, tilt: (out.rng() - 0.5) * 0.15 };
    const r = style.radius * scale;
    const h = style.height * scale;
    pushCylinder(out.painted, place, [0, 0, 0], [0, h * 0.82, 0], r, shaded(out, style), { sides: 12, segments: 6, bulge: 0.3, taper: 0.35 });
    pushCylinder(out.painted, place, [0, h * 0.8, 0], [0, h * 0.86, 0], style.neck * scale, tie, { sides: 8 });
    pushCylinder(out.painted, place, [0, h * 0.86, 0], [0.02, h, 0], style.neck * 1.4 * scale, shaded(out, style), { sides: 8, taper: -0.4 });
  }
}

function buildCannon(out, style, place) {
  const wood = shaded(out, style);
  const iron = flatPaint(style.iron);
  const { rng } = out;
  const [length, height, width] = style.carriage;
  const axle = style.wheel;
  for (const z of [-width / 2 + 0.05, width / 2 - 0.05]) {
    pushPiece(out.planks, place, [0, axle + height / 2, z], [length, height, 0.08], wood, 1.2, rng);
  }
  pushPiece(out.planks, place, [0, axle - 0.02, 0], [length * 0.9, 0.08, width - 0.1], wood, 1.2, rng);
  for (const x of [-length * 0.32, length * 0.32]) {
    pushCylinder(out.painted, place, [x, axle, -width / 2 - 0.08], [x, axle, width / 2 + 0.08], 0.035, iron, { sides: 8 });
    for (const z of [-width / 2 - 0.04, width / 2 + 0.04]) {
      pushCylinder(out.planks, place, [x, axle, z - style.wheelWidth / 2], [x, axle, z + style.wheelWidth / 2], style.wheel, wood, { sides: 14 });
    }
  }
  const [barrel, radius] = style.barrel;
  const back = -length * 0.45;
  const y = axle + height + radius * 0.55;
  const front = [back + barrel, y + 0.07, 0];
  pushCylinder(out.painted, place, [back, y, 0], front, radius, iron, { sides: 16, taper: 0.28 });
  pushCylinder(out.painted, place, [front[0] - 0.08, front[1] - 0.006, 0], front, style.muzzle * 0.72, iron, { sides: 16 });
  pushCylinder(out.painted, place, [back - 0.04, y, 0], [back + 0.06, y, 0], radius * 1.08, iron, { sides: 16 });
  pushCylinder(out.painted, place, [back - 0.04 - style.knob * 2, y, 0], [back - 0.04, y, 0], style.knob * 0.4, iron, { sides: 8, segments: 4, bulge: 2 });
}

function buildShot(out, style, place) {
  const iron = flatPaint(style.iron);
  const r = style.radius;
  for (let layer = 0; layer < style.layers; layer += 1) {
    const count = style.layers - layer;
    const y = r + layer * r * Math.SQRT2;
    for (let i = 0; i < count; i += 1) {
      for (let k = 0; k < count; k += 1) {
        const x = (i - (count - 1) / 2) * r * 2;
        const z = (k - (count - 1) / 2) * r * 2;
        pushCylinder(out.painted, place, [x, y - r, z], [x, y + r, z], r * 0.25, iron, { sides: 8, segments: 4, bulge: 3 });
      }
    }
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

function buildSignpost(out, style, place) {
  const { rng } = out;
  const paint = shaded(out, style);
  const pole = { from: -0.35, to: style.height, radius: style.pole, startLift: 0, endLift: 0.04, sag: 0, bow: 0.01, taper: 0.12, bulge: 0.04, bulgeWaves: 2, bulgePhase: 0.4, segments: 4, sides: 8, shiftU: 0, shiftV: 0 };
  addLog(out, pole, placeUpright(0, 0), logShade(out, style), style, false, true);
  const [width, thick] = style.board;
  for (const [y, yaw, length] of style.boards) {
    const turned = { ...place, yaw: (place.yaw || 0) + yaw };
    pushPiece(out.planks, turned, [length / 2 - 0.05, y, 0], [length, width, thick], paint, style.tile, rng);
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

function lanternParts(style) {
  const h = style.size[1];
  const foot = h * 0.06;
  const body = h * 0.5;
  return { foot, body, roof: foot + body };
}

export function lampLift(kind) {
  const style = FURNITURE_STYLES[kind];
  if (kind === 'torch') return { light: style.height + 0.1, flame: style.height - 0.02 };
  const { foot, body } = lanternParts(style);
  return { light: foot + body * 0.5, flame: foot + body * 0.5 };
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

function buildLantern(out, style, place) {
  const metal = flatPaint(style.metal);
  const wax = flatPaint(style.candle);
  const plain = flatPaint([1, 1, 1]);
  const w = style.size[0];
  const h = style.size[1];
  const { foot, body, roof } = lanternParts(style);
  const half = w / 2;
  const post = w * 0.09;
  const frame = out.painted;
  pushPiece(frame, place, [0, foot / 2, 0], [w, foot, w], metal, 1);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    pushPiece(frame, place, [x * (half - post / 2), foot + body / 2, z * (half - post / 2)], [post, body, post], metal, 1);
  }
  pushPiece(frame, place, [0, roof + foot / 2, 0], [w * 1.1, foot, w * 1.1], metal, 1);
  pushPiece(frame, place, [0, roof + foot * 1.8, 0], [w * 0.7, foot * 1.6, w * 0.7], metal, 1);
  pushPiece(frame, place, [0, roof + foot * 3.1, 0], [w * 0.35, foot, w * 0.35], metal, 1);
  for (const x of [-1, 1]) pushPiece(frame, place, [x * w * 0.2, h - foot * 1.2, 0], [post * 0.7, foot * 2.4, post * 0.7], metal, 1);
  pushPiece(frame, place, [0, h, 0], [w * 0.48, post * 0.7, post * 0.7], metal, 1);
  pushPiece(frame, place, [0, foot + body * 0.18, 0], [w * 0.2, body * 0.36, w * 0.2], wax, 1);
  out.glass = createBuffer();
  out.flame = createBuffer();
  for (const turn of [0, Math.PI / 2]) {
    for (const side of [-1, 1]) {
      pushPiece(out.glass, { ...place, yaw: place.yaw + turn }, [0, foot + body / 2, side * (half - post / 2)], [w - post * 2, body, 0.004], plain, 1);
    }
  }
  pushPiece(out.flame, place, [0, foot + body * 0.36 + body * 0.1, 0], [w * 0.12, body * 0.2, w * 0.12], plain, 1);
}

function buildPiece(out, piece) {
  const style = FURNITURE_STYLES[piece.kind];
  const place = { x: 0, y: piece.lift || 0, z: 0, yaw: 0, tilt: piece.tilt || 0 };
  if (piece.kind === 'map') {
    out.sheet = mapSheet(style, place);
    pushMapDagger(out.painted, style, place);
  } else if (piece.kind === 'page') out.sheet = mapSheet(style, place);
  else if (piece.kind === 'bottle') pushBottle(out.painted, style, place, piece.color, piece.broken);
  else if (piece.kind === 'mug') pushMug(out.painted, style, place);
  else if (piece.kind === 'spyglass') pushSpyglass(out.painted, style, place);
  else if (piece.kind === 'compass') pushCompass(out.painted, style, place);
  else if (piece.kind === 'lantern') buildLantern(out, style, place);
  else if (piece.kind === 'torch') buildTorch(out, style, place);
  else if (piece.kind === 'workbench') buildWorkbench(out, style, place);
  else if (piece.kind === 'table') buildTable(out, style, place);
  else if (piece.kind === 'roundTable') buildRoundTable(out, style, place);
  else if (piece.kind === 'stool') buildStool(out, style, piece, place);
  else if (piece.kind === 'bar') buildBar(out, style, place);
  else if (piece.kind === 'chair') buildChair(out, style, place);
  else if (piece.kind === 'chest') buildChest(out, style, place);
  else if (piece.kind === 'barrel') buildBarrel(out, style, piece);
  else if (piece.kind === 'crate') for (const crate of piece.crates) buildCrate(out, style, crate);
  else if (piece.kind === 'anchor') buildAnchor(out, style, place);
  else if (piece.kind === 'boat') buildBoat(out, style, place);
  else if (piece.kind === 'bench') buildBench(out, style, place);
  else if (piece.kind === 'keg') buildBarrel(out, style, piece);
  else if (piece.kind === 'sack') buildSack(out, style, piece);
  else if (piece.kind === 'cannon') buildCannon(out, style, place);
  else if (piece.kind === 'shot') buildShot(out, style, place);
  else if (piece.kind === 'netRack') buildNetRack(out, style, place);
  else if (piece.kind === 'signpost') buildSignpost(out, style, place);
  else if (piece.kind === 'oars') buildOars(out, style, place);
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
    sheet: null,
    glass: null,
    flame: null,
    rng: createRng(piece.seed),
    paint: agePaint(FURNITURE_WEAR, piece.seed),
  };
  buildPiece(out, piece);
  const materials = materialsFor(scene);
  const root = new TransformNode(`tplFurniture_${piece.kind}_${piece.seed}`, scene);
  for (const part of ['planks', 'painted', 'logs', 'ends', 'sheet', 'glass', 'flame']) {
    if (!out[part]) continue;
    const mesh = meshFromBuffer(`furniture_${piece.kind}_${piece.seed}_${part}`, out[part], scene);
    if (!mesh) continue;
    mesh.material = part === 'sheet' ? sheetMaterial(scene, materials, piece.kind) : part === 'glass' || part === 'flame' ? lampMaterial(scene, materials, part) : materials[part];
    mesh.parent = root;
  }
  root.setEnabled(false);
  byPiece.set(piece, root);
  return root;
}
