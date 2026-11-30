// Připraví stromy a houštiny z Meshy pro džungli (fíkovník, palma v trsu, dvě kostry houštiny): odstraní ulétlé kousíčky větviček
// (malé a nízké díly; dlouhé visící kořeny zůstanou), zjednoduší na zhruba `triangles` trojúhelníků
// a nechá jen texturu barvy (1024 px WebP). Velikost a postavení na zem řeší hra podle katalogu stromů.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { MeshoptSimplifier } from 'meshoptimizer';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds, prune, dedup, weld, simplify, compactPrimitive, textureCompress } from '@gltf-transform/functions';

const TARGET_DIR = 'public/assets/nature/plants';
const TREES = [
  { source: '_sources/Meshy_AI_Twisted_Banyan_on_Violet_20261130_texture.glb', target: 'fig.glb', triangles: 13000, bits: { triangles: 100, span: 0.15 } },
  { source: '_sources/Meshy_AI_Purple_Palm_Oasis_20261130_texture.glb', target: 'palm_cluster.glb', triangles: 16000 },
  { source: '_sources/Meshy_AI_Purple_Bramble_Tree_20261130_texture.glb', target: 'thicket_a.glb', triangles: 9000, bits: { triangles: 13, span: 0.05 } },
  { source: '_sources/Meshy_AI_Purple_Thorn_Crown_20261130_texture.glb', target: 'thicket_b.glb', triangles: 9000, bits: { triangles: 31, span: 0.08 } },
];

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const sceneOf = (root) => root.getDefaultScene() || root.listScenes()[0];

function countTriangles(root) {
  let total = 0;
  for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
    const indices = prim.getIndices();
    total += (indices ? indices.getCount() : prim.getAttribute('POSITION').getCount()) / 3;
  }
  return total;
}

function dropBits(root, bits) {
  const bounds = getBounds(sceneOf(root));
  const tall = bounds.max[1] - bounds.min[1];
  let dropped = 0;
  for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
    const indices = prim.getIndices();
    const position = prim.getAttribute('POSITION');
    if (!indices || !position) continue;
    const list = indices.getArray();
    const point = [];
    const same = new Map();
    const owner = new Int32Array(position.getCount());
    for (let i = 0; i < owner.length; i += 1) {
      position.getElement(i, point);
      const key = point.map((value) => Math.round(value * 2e4)).join(',');
      if (!same.has(key)) same.set(key, i);
      owner[i] = same.get(key);
    }
    const parent = Int32Array.from(owner, (_, i) => i);
    const find = (a) => {
      while (parent[a] !== a) {
        parent[a] = parent[parent[a]];
        a = parent[a];
      }
      return a;
    };
    for (let i = 0; i < list.length; i += 3) {
      const a = find(owner[list[i]]);
      parent[find(owner[list[i + 1]])] = a;
      parent[find(owner[list[i + 2]])] = a;
    }
    const parts = new Map();
    for (let i = 0; i < list.length; i += 3) {
      const root = find(owner[list[i]]);
      if (!parts.has(root)) parts.set(root, { triangles: 0, low: Infinity, high: -Infinity });
      const part = parts.get(root);
      part.triangles += 1;
      for (let j = 0; j < 3; j += 1) {
        position.getElement(list[i + j], point);
        part.low = Math.min(part.low, point[1]);
        part.high = Math.max(part.high, point[1]);
      }
    }
    const keep = [];
    for (let i = 0; i < list.length; i += 3) {
      const part = parts.get(find(owner[list[i]]));
      if (part.triangles < bits.triangles && (part.high - part.low) / tall < bits.span) {
        dropped += 1;
        continue;
      }
      keep.push(list[i], list[i + 1], list[i + 2]);
    }
    indices.setArray(new Uint32Array(keep));
    compactPrimitive(prim);
  }
  return dropped;
}

await MeshoptSimplifier.ready;
for (const tree of TREES) {
  const doc = await io.read(tree.source);
  const root = doc.getRoot();
  const before = countTriangles(root);
  const dropped = tree.bits ? dropBits(root, tree.bits) : 0;
  await doc.transform(
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, tree.triangles / countTriangles(root)), error: 0.01 }),
  );
  for (const material of root.listMaterials()) {
    material.setMetallicFactor(0).setRoughnessFactor(0.85).setMetallicRoughnessTexture(null).setNormalTexture(null);
  }
  await doc.transform(
    dedup(),
    prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 85, resize: [1024, 1024] }),
  );
  const target = path.join(TARGET_DIR, tree.target);
  await io.write(target, doc);
  console.log(`hotovo: ${target} | ${before} → ${countTriangles(root)} trojúhelníků (ulétlých ${dropped}) | ${(fs.statSync(target).size / 1024).toFixed(0)} kB`);
}
