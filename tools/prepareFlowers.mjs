// Připraví drobné rostliny z Meshy (heliconia, bromélie, kapradina, sloní uši a liána ze stromů do džungle, lučné kvítky, pařezy a padlý kmen): zjednoduší je na `triangles`
// trojúhelníků, zmenší na výšku v metrech, postaví na zem se středem v nule, textura 1024 px WebP; `tone` zesvětlí tmavé,
// `matte` vypne lesk a nerovnosti z Meshy (velké listy jinak šednou), `cutWood` z vršku vyřízne dřevo (kůl v liáně);
// `glow` udělá ze sytě barevných míst textury svítící vrstvu (klobouky svítivé houby, bledé nožičky ne),
// `shine` z míst, která projdou podmínkou na barvu (květy vzácných rostlin); jména za příkazem zpracují jen tyhle rostliny.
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
  { source: '_sources/Meshy_AI_Emerald_Fern_Crown_20261203_texture.glb', target: 'fern_meshy.glb', height: 0.6, triangles: 3000, matte: true },
  { source: '_sources/Meshy_AI_Elephant_Ear_Plant_20261203_texture.glb', target: 'elephant_ear_a.glb', height: 1.4, triangles: 4000, matte: true },
  { source: '_sources/Meshy_AI_Emerald_Elephant_Ears_20261203_texture.glb', target: 'elephant_ear_b.glb', height: 1.2, triangles: 4000, matte: true },
  { source: '_sources/Meshy_AI_Bird_s_Nest_Fern_20261203_texture.glb', target: 'fern_nest.glb', height: 0.9, triangles: 5000, matte: true },
  { source: '_sources/Meshy_AI_Vine_Wrapped_Wooden_Post_20261203_texture.glb', target: 'tree_liana.glb', height: 1, triangles: 3000, matte: true, cutWood: 0.84 },
  { source: '_sources/Meshy_AI_Golden_Mushroom_Trio_20261204_texture.glb', target: 'mushroom_glow.glb', height: 0.45, triangles: 1000, glow: [0.5, 0.15] },
  { source: '_sources/Meshy_AI_Crimson_Dahlias_on_Pink_20261214_texture.glb', target: 'rare_bull_flower.glb', height: 0.55, triangles: 3000, matte: true, shine: ([r, g, b]) => r > 70 && r > g * 1.8 && r > b * 1.4 },
  { source: '_sources/Meshy_AI_White_Lilies_on_Magenta_20261214_texture.glb', target: 'rare_wind_orchid.glb', height: 0.6, triangles: 3000, matte: true, shine: ([r, g, b]) => Math.min(r, g, b) > 150 },
  { source: '_sources/Meshy_AI_Paradise_in_Bloom_20261214_texture.glb', target: 'rare_iron_lotus.glb', height: 0.65, triangles: 3500, matte: true, shine: ([r, g, b]) => r > 140 && r > g * 1.15 && g > b * 1.2 },
  { source: '_sources/Meshy_AI_Moonlit_Bluebells_20261214_texture.glb', target: 'rare_moon_flower.glb', height: 0.62, triangles: 5000, matte: true, shine: ([r, g, b]) => b > 140 && b > r * 1.25 },
  { source: '_sources/Meshy_AI_Shattered_Stump_20261215_texture.glb', target: 'stump_broken.glb', height: 1.3, triangles: 4000 },
  { source: '_sources/Meshy_AI_Mossy_Hollow_Stump_20261215_texture.glb', target: 'stump_hollow.glb', height: 0.8, triangles: 6000 },
  { source: '_sources/Meshy_AI_Weathered_Tree_Stump_20261215_texture.glb', target: 'stump_weathered.glb', height: 0.6, triangles: 6000 },
  { source: '_sources/Meshy_AI_Mossbound_Fallen_Log_20261215_texture.glb', target: 'log_mossy.glb', height: 0.8, triangles: 4000 },
];
const ONLY = process.argv.slice(2);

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

async function cutWood(doc, prim, limit) {
  const positions = prim.getAttribute('POSITION');
  const uvs = prim.getAttribute('TEXCOORD_0');
  const indices = prim.getIndices();
  const texture = prim.getMaterial() && prim.getMaterial().getBaseColorTexture();
  if (!indices || !uvs || !texture) return;
  const { data, info } = await sharp(Buffer.from(texture.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const at = (index, out) => positions.getElement(index, out);
  const kept = [];
  const point = [];
  const uv = [];
  for (let i = 0; i < indices.getCount(); i += 3) {
    const tri = [indices.getScalar(i), indices.getScalar(i + 1), indices.getScalar(i + 2)];
    if (tri.every((index) => at(index, point)[1] > limit)) {
      let u = 0;
      let v = 0;
      for (const index of tri) { uvs.getElement(index, uv); u += uv[0] / 3; v += uv[1] / 3; }
      const x = Math.min(info.width - 1, Math.max(0, Math.floor((u - Math.floor(u)) * info.width)));
      const y = Math.min(info.height - 1, Math.max(0, Math.floor((v - Math.floor(v)) * info.height)));
      const pixel = (y * info.width + x) * 3;
      if (data[pixel + 1] < data[pixel] * 1.1) continue;
    }
    kept.push(...tri);
  }
  prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(kept)).setBuffer(indices.getBuffer()));
}

async function addGlow(doc, [from, soft]) {
  for (const material of doc.getRoot().listMaterials()) {
    const base = material.getBaseColorTexture();
    if (!base) continue;
    const { data, info } = await sharp(Buffer.from(base.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const glow = Buffer.alloc(data.length);
    for (let i = 0; i < data.length; i += 3) {
      const top = Math.max(data[i], data[i + 1]);
      const vivid = (top - data[i + 2]) / Math.max(1, top);
      const share = Math.max(0, Math.min(1, (vivid - from) / soft));
      for (let c = 0; c < 3; c++) glow[i + c] = data[i + c] * share;
    }
    const png = await sharp(glow, { raw: { width: info.width, height: info.height, channels: 3 } }).png().toBuffer();
    material.setEmissiveTexture(doc.createTexture('glow').setImage(new Uint8Array(png)).setMimeType('image/png')).setEmissiveFactor([1, 1, 1]);
  }
}

async function addShine(doc, shines) {
  for (const material of doc.getRoot().listMaterials()) {
    const base = material.getBaseColorTexture();
    if (!base) continue;
    const { data, info } = await sharp(Buffer.from(base.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const glow = Buffer.alloc(data.length);
    for (let i = 0; i < data.length; i += 3) {
      if (shines([data[i], data[i + 1], data[i + 2]])) data.copy(glow, i, i, i + 3);
    }
    const png = await sharp(glow, { raw: { width: info.width, height: info.height, channels: 3 } }).png().toBuffer();
    material.setEmissiveTexture(doc.createTexture('glow').setImage(new Uint8Array(png)).setMimeType('image/png')).setEmissiveFactor([0.6, 0.6, 0.6]);
  }
}

await MeshoptSimplifier.ready;
for (const flower of FLOWERS.filter((entry) => !ONLY.length || ONLY.includes(entry.target.replace('.glb', '')))) {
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
  if (flower.cutWood) for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) await cutWood(doc, prim, flower.cutWood * flower.height);
  for (const material of root.listMaterials()) {
    material.setMetallicFactor(0).setRoughnessFactor(flower.matte ? 1 : 0.75).setMetallicRoughnessTexture(null).setDoubleSided(true);
    if (flower.matte) material.setNormalTexture(null);
  }
  if (flower.glow) await addGlow(doc, flower.glow);
  if (flower.shine) await addShine(doc, flower.shine);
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
