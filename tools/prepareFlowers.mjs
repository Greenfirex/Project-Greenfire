// Připraví kvetoucí rostliny z Meshy (heliconia a bromélie do džungle, lučné kvítky): zjednoduší je
// na zhruba `triangles` trojúhelníků, zmenší na skutečnou výšku v metrech, postaví na zem se středem v nule
// a zmenší texturu na 1024 px WebP. Tmavé textury zesvětlí `tone` (násobek červené, zelené, modré).
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { MeshoptSimplifier } from 'meshoptimizer';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds, prune, dedup, weld, simplify, textureCompress, transformMesh } from '@gltf-transform/functions';

const TARGET_DIR = 'public/assets/nature/plants';
const FLOWERS = [
  { source: '_sources/Meshy_AI_Tropical_Violet_Bloom_20261130_texture.glb', target: 'heliconia.glb', height: 1.3, triangles: 2500 },
  { source: '_sources/Meshy_AI_Crimson_Bromeliad_on_Violet_20261130_texture.glb', target: 'bromeliad.glb', height: 0.2, triangles: 1800, tone: [1.7, 2.2, 1.9] },
  { source: '_sources/Meshy_AI_Daisies_in_Violet_Solitude_20261130_texture.glb', target: 'flowers_daisy.glb', height: 0.45, triangles: 4000 },
  { source: '_sources/Meshy_AI_Purple_Meadow_Bouquet_20261130_texture.glb', target: 'flowers_meadow.glb', height: 0.4, triangles: 2500 },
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

await MeshoptSimplifier.ready;
for (const flower of FLOWERS) {
  const doc = await io.read(flower.source);
  const root = doc.getRoot();
  const before = countTriangles(root);
  await doc.transform(
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, flower.triangles / before), error: 0.01 }),
  );
  const bounds = getBounds(sceneOf(root));
  const scale = flower.height / (bounds.max[1] - bounds.min[1]);
  const cx = (bounds.min[0] + bounds.max[0]) * 0.5;
  const cz = (bounds.min[2] + bounds.max[2]) * 0.5;
  const fit = [scale, 0, 0, 0, 0, scale, 0, 0, 0, 0, scale, 0, -cx * scale, -bounds.min[1] * scale, -cz * scale, 1];
  for (const mesh of root.listMeshes()) transformMesh(mesh, fit);
  for (const material of root.listMaterials()) {
    material.setMetallicFactor(0).setRoughnessFactor(0.75).setMetallicRoughnessTexture(null).setDoubleSided(true);
  }
  await doc.transform(
    dedup(),
    prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 85, resize: [1024, 1024] }),
  );
  if (flower.tone) for (const material of root.listMaterials()) {
    const texture = material.getBaseColorTexture();
    if (!texture) continue;
    const image = await sharp(Buffer.from(texture.getImage())).linear(flower.tone, [0, 0, 0]).webp({ quality: 85 }).toBuffer();
    texture.setImage(new Uint8Array(image));
  }
  const target = path.join(TARGET_DIR, flower.target);
  await io.write(target, doc);
  const out = getBounds(sceneOf(root));
  const size = out.max.map((value, index) => (value - out.min[index]).toFixed(2)).join(' × ');
  console.log(`hotovo: ${target} | ${size} m | ${before} → ${countTriangles(root)} trojúhelníků | ${(fs.statSync(target).size / 1024).toFixed(0)} kB`);
}
