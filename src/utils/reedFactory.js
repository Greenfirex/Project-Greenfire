// Z prohnutých listů a stébel skládá trsy rákosí a orobince na březích.
// Každý druh má jednu společnou šablonu, ve větru se hýbou hlavně špičky.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import TreeWindPlugin from '../systems/flora/treeWindPlugin.js';
import { buildMesh, createBuffer, mulberry32, pushVertex } from './meshBuilder.js';

const templates = new WeakMap();
const green = new Color3(0.35, 0.43, 0.17);
const straw = new Color3(0.71, 0.59, 0.29);
const brown = new Color3(0.38, 0.19, 0.08);

function blade(buffer, base, angle, rise, reach, width, tint) {
  const out = new Vector3(Math.cos(angle), 0, Math.sin(angle));
  const side = new Vector3(-out.z, 0, out.x);
  for (let i = 0; i <= 4; i += 1) {
    const t = i / 4;
    const center = base.add(out.scale(reach * t * t));
    center.y += rise * t - reach * 0.75 * t * t * t;
    const normal = new Vector3(-out.x, 0.45 + t, -out.z).normalize();
    const edge = side.scale(width * (1 - 0.98 * t * t));
    const color = tint.scale(0.38 + t * 0.92);
    const a = pushVertex(buffer, center.subtract(edge), normal, color, 0, t);
    pushVertex(buffer, center.add(edge), normal, color.scale(0.83), 1, t);
    if (i) buffer.indices.push(a - 2, a - 1, a, a, a - 1, a + 1);
  }
}

function stalk(buffer, base, tip, cattail, rng) {
  const rings = cattail
    ? [[0, 0.014, green], [0.76, 0.011, straw], [0.77, 0.037, brown], [0.95, 0.034, brown], [0.97, 0.009, straw], [1, 0.002, straw]]
    : [[0, 0.013, green], [0.8, 0.009, straw], [1, 0.002, straw]];
  const sides = 6;
  for (const [t, radius, color] of rings) {
    const center = Vector3.Lerp(base, tip, t);
    const start = buffer.positions.length / 3;
    for (let i = 0; i < sides; i += 1) {
      const angle = 2 * Math.PI * i / sides;
      const n = new Vector3(Math.cos(angle), 0, Math.sin(angle));
      const a = pushVertex(buffer, center.add(n.scale(radius)), n, color, i / sides, t);
      const b = start + (i + 1) % sides;
      if (t) buffer.indices.push(a - sides, b - sides, a, a, b - sides, b);
    }
  }
  if (cattail) return;
  for (let i = 0; i < 10; i += 1) {
    const joint = Vector3.Lerp(base, tip, 0.8 + i * 0.018);
    blade(buffer, joint, i * 2.4, 0.16 + rng() * 0.09, 0.12 - i * 0.009, 0.016, straw.scale(1.2));
  }
}

export function reedTemplate(scene, type) {
  let cache = templates.get(scene);
  if (!cache) templates.set(scene, cache = new Map());
  const cached = cache.get(type);
  if (cached && !cached.isDisposed()) return cached;
  const rng = mulberry32(type.seed);
  const buffer = createBuffer();
  for (let i = 0; i < type.shoots; i += 1) {
    const angle = i * 2.4 + rng() * 0.5;
    const radius = 0.5 * Math.sqrt((i + 0.5) / type.shoots);
    const base = new Vector3(radius * Math.cos(angle), -0.16, radius * Math.sin(angle));
    const height = type.height * (0.82 + rng() * 0.32);
    const tint = Color3.Lerp(green, straw, rng() ** 3 * 0.85);
    for (let j = 0; j < 6; j += 1) {
      const reach = 0.12 + rng() * 0.46;
      blade(buffer, base, angle + j * 2.4, height * (0.63 + rng() * 0.37) + 0.16, reach, 0.024 + rng() * 0.025, tint);
    }
    if (i < type.heads) {
      const tip = new Vector3(base.x * 1.6, height, base.z * 1.6);
      stalk(buffer, base, tip, type.cattail, rng);
    }
  }
  const root = new TransformNode(`reed_${type.seed}`, scene);
  const material = new StandardMaterial(root.name, scene);
  material.specularColor = Color3.Black();
  material.backFaceCulling = false;
  new TreeWindPlugin(material, { strength: type.height * 0.065, height: type.height });
  buildMesh(scene, root.name, buffer, material).parent = root;
  root.setEnabled(false);
  cache.set(type, root);
  return root;
}
