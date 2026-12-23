// Připraví díly zdí ruin z Meshy: v Blenderu je zjednoduší a přidá krátké verze (bl_ruin_walls.py), všechny textury
// složí do jednoho společného obrázku (celá stavba se pak kreslí naráz), díl postaví spodkem na nulu a do středu
// a do src/data/catalogs/ruinWalls.json zapíše jeho rozměry a tvar horní hrany (podíl výšky po délce).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, transformMesh } from '@gltf-transform/functions';

const BLENDER = 'C:/Users/lukyl/Downloads/blender-5.2.3-windows-x64/blender.exe';
const TARGET_DIR = 'public/assets/props/ruin_walls';
const SHAPE_FILE = 'src/data/catalogs/ruinWalls.json';
const TRIS = 1300;
const TILE = 1024;
const TOP_BINS = 12;
const WALLS = [
  { key: 'notch', source: '_sources/Meshy_AI_Damaged_Wall_Variant_1_3D_20261223_image-to-3d-texture_remesh_tri.glb' },
  { key: 'slope', source: '_sources/Meshy_AI_Damaged_Wall_Variant_2_3D_20261223_image-to-3d-texture_remesh_tri.glb' },
  { key: 'worn', source: '_sources/Meshy_AI_Stone_Wall_Section_1_MultiView_20261223_image-to-3d-texture_remesh_tri.glb', short: true },
  { key: 'straight', source: '_sources/Meshy_AI_Straight_Wall_Variant_2_3D_20261223_image-to-3d-texture_remesh_tri.glb', short: true },
];

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
fs.mkdirSync(TARGET_DIR, { recursive: true });
fs.mkdirSync('tools/_temp', { recursive: true });

const reduced = path.resolve('tools/_temp/ruin_walls.glb');
const run = spawnSync(BLENDER, [
  '--background', '--factory-startup', '--python', 'tools/bl_ruin_walls.py', '--',
  JSON.stringify({ out: reduced, tris: TRIS, walls: WALLS.map(({ key, source, short }) => ({ key, src: path.resolve(source), short })) }),
], { encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
if (run.status !== 0 || !/WALL straight_short/.test(run.stdout || '')) throw new Error(`Blender selhal: ${run.stderr || run.stdout}`);
console.log(run.stdout.split('\n').filter((line) => line.startsWith('WALL')).join('\n'));

const doc = await io.read(reduced);
const root = doc.getRoot();
const materials = WALLS.map(({ key }) => root.listMaterials().find((material) => material.getName() === key));

async function atlas(textureOf) {
  const tiles = await Promise.all(materials.map(async (material, i) => ({
    input: await sharp(Buffer.from(textureOf(material).getImage())).removeAlpha().resize(TILE, TILE).toBuffer(),
    left: (i % 2) * TILE,
    top: Math.floor(i / 2) * TILE,
  })));
  const image = await sharp({ create: { width: TILE * 2, height: TILE * 2, channels: 3, background: '#808080' } }).composite(tiles).webp({ quality: 85 }).toBuffer();
  return new Uint8Array(image);
}

const color = doc.createTexture('ruin_walls_color').setMimeType('image/webp').setImage(await atlas((material) => material.getBaseColorTexture()));
const normal = doc.createTexture('ruin_walls_normal').setMimeType('image/webp').setImage(await atlas((material) => material.getNormalTexture()));
const shared = doc.createMaterial('ruin_walls').setBaseColorTexture(color).setNormalTexture(normal).setMetallicFactor(0).setRoughnessFactor(0.95).setDoubleSided(false);
doc.createExtension(ALL_EXTENSIONS.find((extension) => extension.EXTENSION_NAME === 'EXT_texture_webp')).setRequired(true);

const shapes = {};
for (const node of root.listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  const key = node.getName();
  const points = [];
  for (const prim of mesh.listPrimitives()) {
    const tile = materials.indexOf(prim.getMaterial());
    const uv = prim.getAttribute('TEXCOORD_0').clone();
    const at = [];
    for (let i = 0; i < uv.getCount(); i += 1) {
      uv.getElement(i, at);
      uv.setElement(i, [(at[0] + (tile % 2)) / 2, (at[1] + Math.floor(tile / 2)) / 2]);
    }
    prim.setAttribute('TEXCOORD_0', uv).setAttribute('TANGENT', null).setMaterial(shared);
    const position = prim.getAttribute('POSITION');
    for (let i = 0; i < position.getCount(); i += 1) points.push(position.getElement(i, []));
  }
  const min = [0, 1, 2].map((axis) => Math.min(...points.map((point) => point[axis])));
  const max = [0, 1, 2].map((axis) => Math.max(...points.map((point) => point[axis])));
  transformMesh(mesh, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -(min[0] + max[0]) / 2, -min[1], -(min[2] + max[2]) / 2, 1]);
  mesh.setName(key);
  const [width, height, depth] = max.map((value, axis) => value - min[axis]);
  const top = Array.from({ length: TOP_BINS }, () => 0);
  for (const [x, y] of points) {
    const bin = Math.min(TOP_BINS - 1, Math.floor(((x - min[0]) / width) * TOP_BINS));
    top[bin] = Math.max(top[bin], (y - min[1]) / height);
  }
  const round = (value) => Math.round(value * 100) / 100;
  shapes[key] = { width: round(width), height: round(height), depth: round(depth), top: top.map(round) };
}
await doc.transform(dedup(), prune());

const target = path.join(TARGET_DIR, 'ruin_walls.glb');
await io.write(target, doc);
fs.writeFileSync(SHAPE_FILE, `${JSON.stringify(shapes)}\n`);
fs.writeFileSync(
  path.join(TARGET_DIR, 'CREDITS.txt'),
  `ruin_walls.glb — zdroj: Meshy AI (${WALLS.map(({ source }) => path.basename(source)).join(', ')}), upraveno pro tento projekt.\n`
    + 'Licence: podle licence účtu Meshy, na kterém byly modely vytvořeny.\n',
);
console.log(`hotovo: ${target} | ${(fs.statSync(target).size / 1024).toFixed(0)} kB`);
console.log(shapes);
