// Láva na dně propasti — tmavá vrásčitá slupka, která se trhá a pouští ven žhavou taveninu s občasnou bublinou.
// Hladina leží výš než dno v mapě, aby na ni kamera přes okraj propasti viděla.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CELL_SIZE } from '../../utils/gridMath.js';

const LAVA_ABOVE_BOTTOM = 5;
const BUBBLE_SPACING = 2.2;
const BUBBLE_SHARE = 0.22;
export const LAVA_BOXES = 10;

const LAVA_FUNCTIONS = `
float lavaHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float lavaNoise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(lavaHash(cell), lavaHash(cell + vec2(1.0, 0.0)), f.x),
    mix(lavaHash(cell + vec2(0.0, 1.0)), lavaHash(cell + vec2(1.0, 1.0)), f.x), f.y);
}

float lavaFolds(vec2 p) {
  float sum = 0.0;
  float share = 0.5;
  for (int i = 0; i < 4; i += 1) {
    sum += share * lavaNoise(p);
    p = mat2(0.8, 0.6, -0.6, 0.8) * p * 2.03 + 13.7;
    share *= 0.5;
  }
  return sum / 0.9375;
}

vec3 lavaHeatColor(float heat) {
  float h = heat * 0.8 + 0.02;
  vec3 tone = mix(vec3(0.10, 0.008, 0.002), vec3(0.62, 0.07, 0.005), smoothstep(0.0, 0.35, h));
  tone = mix(tone, vec3(1.0, 0.30, 0.02), smoothstep(0.3, 0.62, h));
  tone = mix(tone, vec3(1.0, 0.66, 0.14), smoothstep(0.6, 0.85, h));
  return mix(tone, vec3(1.0, 0.93, 0.58), smoothstep(0.85, 1.05, h));
}

vec3 lavaBubble(vec3 tone, vec2 p, float open) {
  vec2 grid = p / ${BUBBLE_SPACING.toFixed(1)};
  vec2 cell = floor(grid);
  float own = lavaHash(cell);
  float turn = lavaTime * (0.24 + 0.14 * own) + own * 17.0;
  float life = fract(turn);
  vec2 key = cell + mod(floor(turn), 512.0) * 3.1;
  if (lavaHash(key + 5.7) > ${BUBBLE_SHARE.toFixed(2)}) return tone;
  vec2 offset = (fract(grid) - 0.3 - 0.4 * vec2(lavaHash(key), lavaHash(key + 47.3))) * ${BUBBLE_SPACING.toFixed(1)};
  float full = 0.13 + 0.13 * lavaHash(key + 21.9);
  float dist = length(offset);
  vec3 bubbled = tone;
  if (life < 0.7) {
    float size = max(0.02, full * smoothstep(0.0, 0.62, life));
    float d = dist / size;
    vec3 skin = lavaHeatColor(0.5 + 0.4 * (1.0 - d * d));
    skin = mix(skin, vec3(1.0, 0.86, 0.45), 0.6 * smoothstep(0.4, 0.0, length(offset + 0.3 * size) / size));
    bubbled = d < 1.0 ? skin : mix(tone, vec3(0.16, 0.02, 0.0), 0.5 * smoothstep(1.35, 1.0, d));
  } else {
    float fade = 1.0 - (life - 0.7) / 0.3;
    float ring = (dist - full * (2.4 - 1.4 * fade)) * 14.0;
    bubbled += vec3(0.8, 0.36, 0.06) * exp(-ring * ring) * fade;
    bubbled = mix(bubbled, vec3(1.0, 0.72, 0.24), fade * fade * smoothstep(full, 0.0, dist));
  }
  return mix(tone, bubbled, open);
}
`;

const LAVA_SURFACE = `
{
  vec2 spot = vPositionW.xz;
  vec2 q = (spot - vec2(0.0, lavaTime * 0.05)) * 0.33;
  vec2 bend = vec2(lavaFolds(q + 3.0), lavaFolds(q + 17.0));
  float phase = lavaFolds(q * 0.8 + 1.9 * bend) * 62.0 + lavaNoise(spot * 1.7) * 1.6;
  float ridge = sin(phase);
  float slope = max(cos(phase), 0.0);
  float grain = lavaFolds(spot * 2.6);
  float torn = lavaFolds(spot * 0.27 + 2.0 * bend + lavaTime * vec2(0.018, -0.03));
  vec3 skin = vec3(0.105, 0.075, 0.065) * (0.55 + 0.45 * ridge) * (0.6 + 0.9 * grain) + vec3(0.07, 0.046, 0.035) * slope;
  skin += vec3(0.85, 0.10, 0.006) * pow(0.5 - 0.5 * ridge, 3.0) * (0.12 + 1.1 * smoothstep(0.36, 0.56, torn));
  float swirl = lavaFolds(spot * 0.8 - vec2(0.0, lavaTime * 0.2) + 2.0 * bend);
  vec3 molten = lavaHeatColor(0.42 + 0.62 * smoothstep(0.25, 0.75, swirl) + 0.1 * ridge);
  float open = smoothstep(0.25, 0.6, smoothstep(0.43, 0.59, torn) + 0.12 * ridge);
  color.rgb = lavaBubble(mix(skin, molten, open), spot, open);
}
`;

class LavaPlugin extends MaterialPluginBase {
  constructor(material) {
    super(material, 'Lava', 310, {}, true, true);
  }

  getClassName() {
    return 'LavaPlugin';
  }

  getUniforms() {
    return { ubo: [{ name: 'lavaTime', size: 1, type: 'float' }] };
  }

  bindForSubMesh(ubo) {
    ubo.updateFloat('lavaTime', performance.now() / 1000);
  }

  getCustomCode(type) {
    if (type !== 'fragment') return null;
    return { CUSTOM_FRAGMENT_DEFINITIONS: LAVA_FUNCTIONS, CUSTOM_FRAGMENT_BEFORE_FOG: LAVA_SURFACE };
  }
}

export function lavaMaterial(scene) {
  const material = new StandardMaterial('terrainCaveLavaMat', scene);
  material.disableLighting = true;
  material.backFaceCulling = false;
  new LavaPlugin(material);
  return material;
}

export function lavaPoolOf(floor) {
  const cells = (floor || []).filter((cell) => cell.chasm);
  if (!cells.length) return null;
  const rows = new Map();
  for (const { cx, cz } of cells) {
    const row = rows.get(cz) || [cx, cx];
    rows.set(cz, [Math.min(row[0], cx), Math.max(row[1], cx)]);
  }
  const order = [...rows.keys()].sort((a, b) => a - b);
  const share = Math.ceil(order.length / LAVA_BOXES);
  const boxes = [];
  for (let i = 0; i < order.length; i += share) {
    const group = order.slice(i, i + share);
    const left = Math.min(...group.map((cz) => rows.get(cz)[0]));
    const right = Math.max(...group.map((cz) => rows.get(cz)[1]));
    const back = group[0];
    const front = group[group.length - 1];
    boxes.push([(left + right) / 2 * CELL_SIZE, (back + front) / 2 * CELL_SIZE,
      (right - left + 1) / 2 * CELL_SIZE, (front - back + 1) / 2 * CELL_SIZE]);
  }
  const top = Math.min(...cells.map((cell) => cell.liftY)) + LAVA_ABOVE_BOTTOM;
  return { cells, boxes, top, level: cells[0].level };
}

export function lavaMesh(scene, { cells, top }, material) {
  const positions = [];
  const indices = [];
  const normals = [];
  for (const { cx, cz } of cells) {
    const first = positions.length / 3;
    for (const [dx, dz] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
      positions.push((cx + dx) * CELL_SIZE, top, (cz + dz) * CELL_SIZE);
      normals.push(0, 1, 0);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const mesh = new Mesh('caveLava', scene);
  Object.assign(new VertexData(), { positions, indices, normals }).applyToMesh(mesh);
  mesh.material = material;
  mesh.isPickable = false;
  return mesh;
}
