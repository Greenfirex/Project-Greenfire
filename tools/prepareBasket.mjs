// Připraví goblinský koš s víkem z Meshy (dva soubory už zjednodušené remeshem v Meshy): koš postaví na zem do výšky HEIGHT,
// víko zmenší na šířku okraje, zploští (LID_FLATTEN) a posadí na něj. Víko je samostatný kus „basket_lid“, který hra odsune a opře o koš.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds, prune, dedup, textureCompress, transformMesh, mergeDocuments, unpartition } from '@gltf-transform/functions';

const TARGET_DIR = 'public/assets/props/goblin_camp';
const FILE = 'basket.glb';
const PARTS = {
  body: { source: '_sources/Meshy_AI_Goblin_Palm_Basket_Body_20261203_image-to-3d-texture_remesh_tri.glb', name: 'basket_body' },
  lid: { source: '_sources/Meshy_AI_Goblin_Palm_Basket_Lid_20261203_image-to-3d-texture_remesh_tri.glb', name: 'basket_lid' },
};
const HEIGHT = 0.6;
const TEXTURE = 512;
const RIM_SHARE = 0.97;
const RIM_BAND = 0.15;
const LID_OVERHANG = 1.04;
const LID_SINK = 0.03;
const LID_FLATTEN = 0.6;
const CREDIT = 'Goblinský koš s víkem';
const LICENCE = 'Licence: podle licence účtu Meshy, na kterém byl model vytvořen.';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const sceneOf = (root) => root.getDefaultScene() || root.listScenes()[0];

function bake(doc, name) {
  const root = doc.getRoot();
  for (const node of root.listNodes()) {
    const mesh = node.getMesh();
    if (mesh) transformMesh(mesh, node.getWorldMatrix());
  }
  for (const node of root.listNodes()) {
    node.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    if (node.getMesh()) node.setName(name).getMesh().setName(name);
  }
}

function fit(doc, scale, shift, rise = scale) {
  const m = [scale, 0, 0, 0, 0, rise, 0, 0, 0, 0, scale, 0, shift[0], shift[1], shift[2], 1];
  for (const mesh of doc.getRoot().listMeshes()) transformMesh(mesh, m);
}

function points(doc) {
  const out = [];
  const v = [];
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    const position = prim.getAttribute('POSITION');
    for (let i = 0; i < position.getCount(); i += 1) out.push(position.getElement(i, v).slice());
  }
  return out;
}

const body = await io.read(PARTS.body.source);
const lid = await io.read(PARTS.lid.source);
bake(body, PARTS.body.name);
bake(lid, PARTS.lid.name);

const raw = getBounds(sceneOf(body.getRoot()));
const scale = HEIGHT / (raw.max[1] - raw.min[1]);
fit(body, scale, [-(raw.min[0] + raw.max[0]) * 0.5 * scale, -raw.min[1] * scale, -(raw.min[2] + raw.max[2]) * 0.5 * scale]);

const heights = points(body).map((p) => p[1]).sort((a, b) => a - b);
const rimY = heights[Math.floor(RIM_SHARE * (heights.length - 1))];
const rim = points(body).filter((p) => p[1] > rimY - RIM_BAND * HEIGHT);
const span = (axis) => [Math.min(...rim.map((p) => p[axis])), Math.max(...rim.map((p) => p[axis]))];
const [rx, rz] = [span(0), span(2)];
const rimWidth = ((rx[1] - rx[0]) + (rz[1] - rz[0])) / 2;

const lidRaw = getBounds(sceneOf(lid.getRoot()));
const lidScale = (rimWidth * LID_OVERHANG) / Math.max(lidRaw.max[0] - lidRaw.min[0], lidRaw.max[2] - lidRaw.min[2]);
fit(lid, lidScale, [
  (rx[0] + rx[1]) / 2 - (lidRaw.min[0] + lidRaw.max[0]) * 0.5 * lidScale,
  rimY - LID_SINK * HEIGHT - lidRaw.min[1] * lidScale * LID_FLATTEN,
  (rz[0] + rz[1]) / 2 - (lidRaw.min[2] + lidRaw.max[2]) * 0.5 * lidScale,
], lidScale * LID_FLATTEN);

mergeDocuments(body, lid);
const scenes = body.getRoot().listScenes();
for (const extra of scenes.slice(1)) {
  for (const node of extra.listChildren()) scenes[0].addChild(node);
  extra.dispose();
}
for (const material of body.getRoot().listMaterials()) {
  material.setMetallicFactor(0).setRoughnessFactor(0.9).setMetallicRoughnessTexture(null).setNormalTexture(null).setDoubleSided(true);
}
await body.transform(
  unpartition(),
  dedup(),
  prune(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 85, resize: [TEXTURE, TEXTURE] }),
);

fs.mkdirSync(TARGET_DIR, { recursive: true });
const target = path.join(TARGET_DIR, FILE);
await io.write(target, body);
const check = getBounds(sceneOf((await io.read(target)).getRoot()));
const size = check.max.map((value, index) => (value - check.min[index]).toFixed(3)).join(' × ');
console.log(`hotovo: ${target} | ${size} | okraj ve výšce ${rimY.toFixed(3)}, šířka ${rimWidth.toFixed(3)} | ${(fs.statSync(target).size / 1024).toFixed(0)} kB`);

const credits = path.join(TARGET_DIR, 'CREDITS.txt');
const others = fs.existsSync(credits)
  ? fs.readFileSync(credits, 'utf8').split('\n').filter((line) => line && line !== LICENCE && !line.startsWith(`${CREDIT} —`))
  : [];
const sources = `${PARTS.body.source}, ${PARTS.lid.source}`;
fs.writeFileSync(credits, `${[...others, `${CREDIT} — zdroj: Meshy AI (${sources}), upraveno pro tento projekt.`, LICENCE].join('\n')}\n`);
