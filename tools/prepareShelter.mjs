// Připraví rybářský přístřešek z Meshy: v Blenderu ho rozřízne ve výšce cut (metry) na spodek a střechu (bl_hut.py),
// otočí otevřenou stranu k +X, zvětší na délku z katalogu (výšku protáhne o stretch), zmenší textury na WebP a vypíše rozměry podlahy, střechy a stěn pro katalog staveb.
//   node tools/prepareShelter.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds, prune, dedup, textureCompress, transformMesh } from '@gltf-transform/functions';
import { BUILDINGS } from '../src/data/catalogs/buildings.js';

const BLENDER = 'C:/Users/lukyl/Downloads/blender-5.2.3-windows-x64/blender.exe';
const SOURCE = '_sources/Meshy_AI_Rustic_Timber_Shelter_20261214_texture.glb';
const TARGET_DIR = 'public/assets/props/fishing_shelter';
const FILE = 'fishing_shelter.glb';
const RATIO = 0.35;
const KEEP_FLOOR = { floorHeight: 0, floorReach: 0 };
const FLOOR_BELOW = 0.5;
const INNER_SHARE = 0.3;
const EDGE_SHARE = 0.08;

const model = BUILDINGS.lean_to.leanTo.model;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const source = await io.read(SOURCE);
const raw = getBounds(source.getRoot().getDefaultScene() || source.getRoot().listScenes()[0]);
const scale = model.length / (raw.max[0] - raw.min[0]);
const rise = scale * (model.stretch || 1);
const height = (raw.max[1] - raw.min[1]) * rise;
fs.mkdirSync('tools/_temp', { recursive: true });
fs.mkdirSync(TARGET_DIR, { recursive: true });
const reduced = path.resolve('tools/_temp', 'fishing_shelter_cut.glb');
const run = spawnSync(BLENDER, [
  '--background', '--factory-startup', '--python', 'tools/bl_hut.py', '--',
  JSON.stringify({ src: path.resolve(SOURCE), out: reduced, ratio: RATIO, cut: model.cut / height, ...KEEP_FLOOR }),
], { encoding: 'utf8', windowsHide: true });
const log = (run.stdout || '').split('\n').filter((line) => /^(TRIS|FLOOR_FACES)/.test(line)).join(' | ');
if (run.status !== 0 || !fs.existsSync(reduced)) throw new Error(`Blender selhal: ${run.stderr || run.stdout}`);

const doc = await io.read(reduced);
const root = doc.getRoot();
const bounds = getBounds(root.getDefaultScene() || root.listScenes()[0]);
const cx = (bounds.min[0] + bounds.max[0]) * 0.5;
const cz = (bounds.min[2] + bounds.max[2]) * 0.5;
const fit = [
  0, 0, -scale, 0,
  0, rise, 0, 0,
  scale, 0, 0, 0,
  -cz * scale, -bounds.min[1] * rise, cx * scale, 1,
];
for (const mesh of root.listMeshes()) transformMesh(mesh, fit);
for (const node of root.listNodes()) node.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
for (const material of root.listMaterials()) {
  material.setMetallicFactor(0).setRoughnessFactor(0.95).setMetallicRoughnessTexture(null).setDoubleSided(true);
}
await doc.transform(dedup(), prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 85, resize: [1024, 1024] }));
const target = path.join(TARGET_DIR, FILE);
await io.write(target, doc);

const upper = [];
const lower = [];
for (const mesh of root.listMeshes()) {
  const list = mesh.getName().includes('hut_lower') ? lower : upper;
  for (const prim of mesh.listPrimitives()) {
    const position = prim.getAttribute('POSITION');
    for (let i = 0; i < position.getCount(); i += 1) list.push(position.getElement(i, []));
  }
}
const out = getBounds(root.getDefaultScene() || root.listScenes()[0]);
const span = out.max[0] - out.min[0];
const top = (test) => Math.max(...upper.filter(test).map((v) => v[1]));
const round = (value) => Math.round(value * 100) / 100;
const shape = {
  back: round(out.min[0]), front: round(out.max[0]), side: round(out.max[2]),
  roofBack: round(top((v) => v[0] < out.min[0] + span * EDGE_SHARE)),
  roofFront: round(top((v) => v[0] > out.max[0] - span * EDGE_SHARE)),
  floor: round(Math.max(...lower.filter((v) => v[1] < FLOOR_BELOW && Math.abs(v[0]) < span * INNER_SHARE && Math.abs(v[2]) < out.max[2] * INNER_SHARE * 2).map((v) => v[1]))),
  wallTop: round(Math.max(...lower.map((v) => v[1]))),
};
fs.writeFileSync(path.join(TARGET_DIR, 'CREDITS.txt'), `${FILE} — zdroj: Meshy AI (${SOURCE}), upraveno pro tento projekt.\nLicence: podle licence účtu Meshy, na kterém byl model vytvořen.\n`);
const size = out.max.map((value, index) => (value - out.min[index]).toFixed(2)).join(' × ');
console.log(`hotovo: ${target} | ${size} m | ${log} | ${(fs.statSync(target).size / 1024).toFixed(0)} kB`);
console.log('tvar pro katalog:', JSON.stringify(shape));
