// Pavučiny a pavoučí hnízda — obrázek vláken se jednou nakreslí v kódu a kusy jsou zprohýbané plachty, které z něj berou svou čtvrtinu.
// Hnízdo skládá modely vajíček na pavučinu a přehodí přes ně řídkou blánu. Velikosti a rozestavení jsou v data/catalogs/webs.js.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Material } from '@babylonjs/core/Materials/material';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { createRng, rngIn } from './rng.js';
import { resolveModel } from './assetLoader.js';
import { EGG_MODELS, WEB_LOOK } from '../data/catalogs/webs.js';

const PART = 512;
const SIZE = PART * 2;
const PARTS = { orb: [0, 0], sheet: [1, 0], drape: [0, 1], strands: [1, 1] };
const EDGE = 10;
const LANES = 4;
const GLINTING = ['threads', 'curtain'];
const TAU = Math.PI * 2;
const materials = new WeakMap();
const templates = new WeakMap();

function thread(ctx, from, to, sag, width, alpha) {
  const middle = [(from[0] + to[0]) / 2 + sag[0], (from[1] + to[1]) / 2 + sag[1]];
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(from[0], from[1]);
  ctx.quadraticCurveTo(middle[0], middle[1], to[0], to[1]);
  ctx.stroke();
}

function haze(ctx, x, y, radius, alpha) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, `rgba(255,255,255,${alpha})`);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function drawOrb(ctx, rng) {
  const center = [PART * 0.5, PART * 0.47];
  const reach = PART / 2 - EDGE;
  const count = 17;
  const spokes = Array.from({ length: count }, (_, index) => ({
    angle: ((index + (rng() - 0.5) * 0.55) / count) * TAU,
    length: reach * (0.84 + rng() * 0.16),
  }));
  const at = (spoke, share) => [center[0] + Math.cos(spoke.angle) * spoke.length * share, center[1] + Math.sin(spoke.angle) * spoke.length * share * 0.97];
  haze(ctx, center[0], center[1], reach * 0.75, 0.2);
  for (const spoke of spokes) thread(ctx, center, at(spoke, 1), [(rng() - 0.5) * 12, rng() * 10], 3, 0.85);
  for (let ring = 1; ring <= 12; ring += 1) {
    const share = 0.07 + (ring / 12) * 0.8;
    for (let index = 0; index < count; index += 1) {
      if (rng() < 0.05 + ring * 0.008) continue;
      const from = at(spokes[index], share + (rng() - 0.5) * 0.015);
      const to = at(spokes[(index + 1) % count], share + (rng() - 0.5) * 0.015);
      const pull = 0.12 + rng() * 0.07;
      const sag = [(center[0] - (from[0] + to[0]) / 2) * pull * 1.6, (center[1] - (from[1] + to[1]) / 2) * pull * 1.6 + 2];
      thread(ctx, from, to, sag, 2.1, 0.62);
    }
  }
}

function drawSheet(ctx, rng) {
  const center = [PART / 2, PART / 2];
  const reach = PART / 2 - EDGE;
  const spot = (angle, share) => [center[0] + Math.cos(angle) * reach * share, center[1] + Math.sin(angle) * reach * share];
  haze(ctx, center[0], center[1], reach * 0.85, 0.42);
  for (let index = 0; index < 16; index += 1) {
    const [x, y] = spot(rng() * TAU, rng() * 0.6);
    haze(ctx, x, y, reach * (0.14 + rng() * 0.2), 0.16);
  }
  for (let index = 0; index < 150; index += 1) {
    const angle = rng() * TAU;
    const from = spot(angle, 0.15 + rng() * 0.65);
    const to = spot(angle + (rng() - 0.5) * 2.4, 0.15 + rng() * 0.68);
    thread(ctx, from, to, [(rng() - 0.5) * 34, (rng() - 0.5) * 34], 1.2 + rng() * 1.3, 0.28 + rng() * 0.35);
  }
  for (let group = 0; group < 9; group += 1) {
    const middle = ((group + rng() * 0.9) / 9) * TAU;
    const length = 0.74 + rng() * 0.26;
    const count = 1 + Math.floor(rng() * 4);
    for (let index = 0; index < count; index += 1) {
      const from = spot(middle + (rng() - 0.5) * 1.5, 0.3 + rng() * 0.35);
      const to = spot(middle + (rng() - 0.5) * 0.12, length * (0.92 + rng() * 0.08));
      thread(ctx, from, to, [(rng() - 0.5) * 30, (rng() - 0.5) * 30], 1.8, 0.42);
    }
  }
}

function drawDrape(ctx, rng) {
  const left = EDGE;
  const wide = PART - EDGE * 2;
  const lengths = Array.from({ length: 23 }, (_, index) => {
    const side = Math.abs(index / 11 - 1);
    return (0.5 + 0.42 * side * side + (rng() - 0.5) * 0.3) * wide;
  }).map((length) => Math.min(wide, Math.max(wide * 0.32, length)));
  const shifts = lengths.map(() => (rng() - 0.5) * 15);
  const column = (index, y) => left + Math.min(wide, Math.max(0, (index / 22) * wide + shifts[index] + Math.sin(y * 0.014 + index * 1.7) * 10));
  const film = ctx.createLinearGradient(0, 0, 0, PART);
  film.addColorStop(0, 'rgba(255,255,255,0.34)');
  film.addColorStop(0.45, 'rgba(255,255,255,0.14)');
  film.addColorStop(0.75, 'rgba(255,255,255,0)');
  ctx.fillStyle = film;
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.moveTo(left, 0);
  lengths.forEach((length, index) => ctx.lineTo(column(index, length), length));
  ctx.lineTo(left + wide, 0);
  ctx.fill();
  lengths.forEach((length, index) => {
    const strength = 0.3 + rng() * 0.5;
    for (let y = 0; y < length; y += 32) {
      const next = Math.min(length, y + 32);
      thread(ctx, [column(index, y), y], [column(index, next), next], [0, 0], 1.6 + strength * 1.3, strength * (1 - (y / length) * 0.45));
    }
  });
  for (let row = 0; row < 24; row += 1) {
    for (let index = 0; index < 22; index += 1) {
      const y = row * 20 + rng() * 18;
      if (y > Math.min(lengths[index], lengths[index + 1]) || rng() < 0.16 + row * 0.014) continue;
      const other = y + (rng() - 0.5) * 20;
      thread(ctx, [column(index, y), y], [column(index + 1, other), other], [0, 9 + rng() * 9], 1.8, 0.55);
    }
  }
}

function drawStrands(ctx, rng) {
  const lane = PART / LANES;
  for (let index = 0; index < LANES; index += 1) {
    const middle = lane * (index + 0.5);
    const at = (y, drift = 0) => middle + Math.sin(y * 0.018 + index * 2.3) * 9 + drift;
    for (let strand = 0; strand < 3; strand += 1) {
      const length = strand ? PART * (0.35 + rng() * 0.5) : PART - EDGE;
      const drift = strand * (rng() - 0.5) * 42;
      for (let y = 0; y < length; y += 24) {
        const next = Math.min(length, y + 24);
        const fade = Math.min(1, y / 130) * (strand ? 1 - y / length : 1);
        thread(ctx, [at(y, drift * (1 - y / length)), y], [at(next, drift * (1 - next / length)), next], [0, 0], strand ? 7 : 11, fade * (strand ? 0.5 : 0.8));
      }
    }
    for (let tuft = 0; tuft < 5; tuft += 1) {
      const y = PART * (0.35 + rng() * 0.6);
      haze(ctx, at(y), y, 14 + rng() * 20, 0.55);
    }
  }
}

function webTexture(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const rng = createRng(WEB_LOOK.seed);
  const draw = { orb: drawOrb, sheet: drawSheet, drape: drawDrape, strands: drawStrands };
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  for (const [part, [column, row]] of Object.entries(PARTS)) {
    ctx.save();
    ctx.translate(column * PART, row * PART);
    ctx.beginPath();
    ctx.rect(0, 0, PART, PART);
    ctx.clip();
    draw[part](ctx, rng);
    ctx.restore();
  }
  const pixels = ctx.getImageData(0, 0, SIZE, SIZE).data;
  for (let index = 0; index < pixels.length; index += 4) pixels.fill(255, index, index + 3);
  const texture = RawTexture.CreateRGBATexture(new Uint8Array(pixels.buffer), SIZE, SIZE, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  texture.name = 'spiderWebs';
  texture.wrapU = Texture.CLAMP_ADDRESSMODE;
  texture.wrapV = Texture.CLAMP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = 4;
  texture.hasAlpha = true;
  return texture;
}

function webMaterial(scene, name, texture) {
  const material = new StandardMaterial(name, scene);
  material.diffuseTexture = texture;
  material.useAlphaFromDiffuseTexture = true;
  material.transparencyMode = Material.MATERIAL_ALPHABLEND;
  material.diffuseColor = Color3.FromArray(WEB_LOOK.color);
  material.specularColor = new Color3(0.05, 0.05, 0.05);
  material.alpha = WEB_LOOK.opacity;
  material.backFaceCulling = false;
  return material;
}

function webMaterials(scene) {
  const cached = materials.get(scene);
  if (cached) return cached;
  const texture = webTexture(scene);
  const set = { cloth: webMaterial(scene, 'spiderWebMat', texture), glint: webMaterial(scene, 'spiderWebGlintMat', texture) };
  set.glint.alphaMode = Constants.ALPHA_ADD;
  materials.set(scene, set);
  return set;
}

function createCloth() {
  return { positions: [], normals: [], uvs: [], colors: [], indices: [] };
}

function pushCloth(cloth, part, columns, rows, normal, shape) {
  const first = cloth.positions.length / 3;
  const [column, row] = PARTS[part];
  for (let j = 0; j <= rows; j += 1) {
    for (let i = 0; i <= columns; i += 1) {
      const { at, uv, seen = 1 } = shape(i / columns, j / rows);
      cloth.positions.push(...at);
      cloth.normals.push(...normal);
      cloth.colors.push(1, 1, 1, seen);
      cloth.uvs.push((column + uv[0]) / 2, (row + uv[1]) / 2);
    }
  }
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < columns; i += 1) {
      const a = first + j * (columns + 1) + i;
      const b = a + columns + 1;
      cloth.indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
}

const FACING = [0, 0.6, 0.8];
const LYING = [0, 1, 0];
const SIDES = [[0, 0.3, 0.95], [0, 0.3, -0.95]];

function pushDisc(cloth, part, radius, normal, place) {
  pushCloth(cloth, part, 28, 7, normal, (turn, share) => {
    const angle = turn * TAU;
    const x = Math.cos(angle) * share;
    const y = Math.sin(angle) * share;
    return { at: place(x * radius, y * radius, share, angle), uv: [0.5 + x * 0.498, 0.5 - y * 0.498] };
  });
}

function pushFloorWeb(cloth, radius, lift) {
  pushDisc(cloth, 'sheet', radius, LYING, (x, z, share, angle) => [
    x, lift * (1 - share * 0.75) + Math.sin(angle * 5 + share * 7) * 0.012 * (1 - share), z,
  ]);
}

const FORMS = {
  wall(cloth, { radius, center, out, back }) {
    pushDisc(cloth, 'orb', radius, FACING, (x, y, share, angle) => {
      const rim = Math.max(0, (share - 0.72) / 0.28);
      return [x, center + y, out + (back - out) * rim * rim * (0.7 + 0.3 * Math.sin(angle * 4)) - 0.05 * (1 - share)];
    });
  },

  corner(cloth, { width, height, reach, back }) {
    pushCloth(cloth, 'drape', 14, 12, FACING, (side, down) => {
      const wide = width[0] + (width[1] - width[0]) * down;
      const hang = Math.sin(side * Math.PI) * 0.12;
      const fall = 1 - down;
      return {
        at: [(side - 0.5) * wide, Math.max(0.03, height * fall ** 1.35 - hang * fall), back + (reach - back) * down ** 1.3],
        uv: [side, down],
      };
    });
  },

  floor(cloth, { radius, lift }) {
    pushFloorWeb(cloth, radius, lift);
  },

  threads(cloth, { radius, height, ends, width, count }, rng) {
    for (let index = 0; index < count; index += 1) {
      const angle = index * 2.4;
      const spread = radius * Math.sqrt((index + 0.3) / count);
      const x = Math.cos(angle) * spread;
      const z = Math.sin(angle) * spread;
      const bottom = rngIn(rng, ends);
      for (const turn of [index, index + Math.PI / 2]) {
        const dx = Math.cos(turn) * width / 2;
        const dz = Math.sin(turn) * width / 2;
        const out = turn === index ? 1 : -1;
        pushCloth(cloth, 'strands', 1, 1, [Math.cos(index + 0.8) * out, 0, Math.sin(index + 0.8) * out], (side, down) => ({
          at: [x + dx * (side * 2 - 1), height + (bottom - height) * down, z + dz * (side * 2 - 1)],
          uv: [((index % LANES) + side) / LANES, 0.004 + down * 0.99],
        }));
      }
    }
  },

  curtain(cloth, { width, height, bottom }) {
    for (const normal of SIDES) {
      pushCloth(cloth, 'drape', 16, 10, normal, (side, down) => ({
        at: [
          (side - 0.5) * width * (1 - 0.08 * down),
          height + (bottom - height) * down - Math.sin(side * Math.PI) * 0.22 * (1 - down),
          Math.sin(side * 9) * 0.07 * (0.3 + down) + Math.sin(side * 4 + 1) * 0.1 * down,
        ],
        uv: [side, down],
        seen: Math.min(1, down / 0.35),
      }));
    }
  },
};

function clothMesh(scene, name, cloth, material) {
  const mesh = new Mesh(name, scene);
  const data = new VertexData();
  Object.assign(data, cloth);
  data.applyToMesh(mesh);
  mesh.material = material;
  mesh.hasVertexAlpha = true;
  mesh.receiveShadows = true;
  mesh.isPickable = false;
  mesh.metadata = { castsNoShadow: true };
  return mesh;
}

function pushCover(cloth, [radius, height]) {
  pushDisc(cloth, 'sheet', radius, FACING, (x, z, share, angle) => [
    x, 0.02 + height * (1 - share ** 3) * (0.9 + 0.1 * Math.sin(angle * 3 + 1)), z,
  ]);
}

async function addEggs(root, scene, eggs) {
  const models = {};
  for (const [kind, url] of Object.entries(EGG_MODELS)) models[kind] = await resolveModel(scene, url);
  eggs.forEach((egg, index) => {
    const model = models[egg.broken ? 'broken' : 'whole'];
    if (!model) return;
    const seat = new TransformNode(`nestEgg_${index}`, scene);
    seat.parent = root;
    seat.position.set(egg.at[0], -0.03, egg.at[1]);
    seat.rotation.set(egg.tilt[0], egg.turn, egg.tilt[1]);
    seat.scaling.setAll(egg.size);
    const copy = model.clone(`nestEggModel_${index}`, seat, false);
    copy.setEnabled(true);
    for (const mesh of copy.getChildMeshes()) {
      mesh.setEnabled(true);
      mesh.material.usePhysicalLightFalloff = false;
    }
  });
}

async function buildWeb(scene, piece) {
  const root = new TransformNode(`tplWeb_${piece.form || 'nest'}`, scene);
  const cloth = createCloth();
  if (piece.eggs) await addEggs(root, scene, piece.eggs);
  if (piece.cover) {
    pushFloorWeb(cloth, piece.web, 0.07);
    pushCover(cloth, piece.cover);
  }
  if (piece.form) FORMS[piece.form](cloth, piece, createRng(WEB_LOOK.seed + 1));
  const { cloth: plain, glint } = webMaterials(scene);
  if (cloth.indices.length) clothMesh(scene, `spiderWeb_${piece.form || 'nest'}`, cloth, GLINTING.includes(piece.form) ? glint : plain).parent = root;
  root.setEnabled(false);
  return root;
}

export function webTemplate(scene, piece) {
  if (!templates.has(scene)) templates.set(scene, new Map());
  const byPiece = templates.get(scene);
  if (!byPiece.has(piece)) byPiece.set(piece, buildWeb(scene, piece));
  return byPiece.get(piece);
}
