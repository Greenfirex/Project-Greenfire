// Připraví goblinské chýše z Meshy: v Blenderu smaže podlahu, rozřízne je ve výšce cut (metry) na spodek a vršek
// a zjednoduší (bl_hut.py), natáhne na šířku z katalogu staveb (výška protažená o stretch, střed půdorysu v nule,
// spodek v nule, vchod míří k +Z jako ve zdroji), listí stáhne k zelené rostlin kolem (greener: jen olivové a zelené
// odstíny, suché hnědé listí, provazy, kůže a lebka zůstanou), zmenší textury na WebP a do src/data/catalogs/hutWalls.json zapíše
// naměřený tvar stěny: v každém směru, kde začíná listí zevnitř (spodek) a kde končí zvenku (celý model do výšky postavy).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds, prune, dedup, textureCompress, transformMesh } from '@gltf-transform/functions';
import { BUILDINGS } from '../src/data/catalogs/buildings.js';

const BLENDER = 'C:/Users/lukyl/Downloads/blender-5.2.3-windows-x64/blender.exe';
const TARGET_DIR = 'public/assets/props/goblin_hut';
const HUTS = [
  { key: 'goblin_chief_hut', source: '_sources/Meshy_AI_Shaman_s_Leaf_Hut_20261203_texture.glb', file: 'shaman_hut.glb', ratio: 0.3 },
  { key: 'goblin_hut', source: '_sources/Meshy_AI_Leafbound_Shelter_20261203_texture.glb', file: 'goblin_hut_a.glb', ratio: 0.25 },
  { key: 'goblin_hut_b', source: '_sources/Meshy_AI_Forest_Hideaway_20261203_texture.glb', file: 'goblin_hut_b.glb', ratio: 0.25 },
];
const FLOOR = { floorHeight: 0.08, floorReach: 0.95 };
const LEAF_HUES = [40, 130];
const WALLS_FILE = 'src/data/catalogs/hutWalls.json';
const WALL_BINS = 48;
const WALL_FROM = 0.1;
const WALL_TO = 1.7;
const INNER_SHARE = 0.05;
const OUTER_SHARE = 1;

function wallProfile(root) {
  const inner = Array.from({ length: WALL_BINS }, () => []);
  const outer = Array.from({ length: WALL_BINS }, () => []);
  for (const mesh of root.listMeshes()) {
    const lower = mesh.getName().includes('hut_lower');
    for (const prim of mesh.listPrimitives()) {
      const position = prim.getAttribute('POSITION');
      const v = [];
      for (let i = 0; i < position.getCount(); i += 1) {
        position.getElement(i, v);
        if (v[1] < WALL_FROM || v[1] > WALL_TO) continue;
        const turn = (Math.atan2(v[2], v[0]) + Math.PI * 2) % (Math.PI * 2);
        const bin = Math.floor((turn / (Math.PI * 2)) * WALL_BINS) % WALL_BINS;
        const reach = Math.hypot(v[0], v[2]);
        for (const near of [bin - 1, bin, bin + 1]) {
          const at = (near + WALL_BINS) % WALL_BINS;
          outer[at].push(reach);
          if (lower) inner[at].push(reach);
        }
      }
    }
  }
  const share = (list, part) => {
    if (!list.length) return null;
    list.sort((a, b) => a - b);
    return Math.round(list[Math.floor(part * (list.length - 1))] * 100) / 100;
  };
  return { inner: inner.map((list) => share(list, INNER_SHARE)), outer: outer.map((list) => share(list, OUTER_SHARE)) };
}

async function greenLeaves(bytes, { hue, from, spread, saturation, lift = 1 }) {
  const { data, info } = await sharp(Buffer.from(bytes)).raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += info.channels) {
    const [r, g, b] = [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (max - min < 0.04) continue;
    let h = max === r ? ((g - b) / (max - min)) % 6 : max === g ? (b - r) / (max - min) + 2 : (r - g) / (max - min) + 4;
    h = (h * 60 + 360) % 360;
    if (h < LEAF_HUES[0] || h > LEAF_HUES[1]) continue;
    const s = Math.min(1, ((max - min) / max) * saturation);
    const nh = (((hue + (h - from) * spread) % 360) + 360) % 360 / 60;
    const value = Math.min(1, max * lift);
    const c = value * s;
    const x = c * (1 - Math.abs((nh % 2) - 1));
    const m = value - c;
    const [rr, gg, bb] = nh < 1 ? [c, x, 0] : nh < 2 ? [x, c, 0] : nh < 3 ? [0, c, x] : nh < 4 ? [0, x, c] : nh < 5 ? [x, 0, c] : [c, 0, x];
    data[i] = Math.round((rr + m) * 255);
    data[i + 1] = Math.round((gg + m) * 255);
    data[i + 2] = Math.round((bb + m) * 255);
  }
  return new Uint8Array(await sharp(data, { raw: info }).webp({ quality: 85 }).toBuffer());
}

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
fs.mkdirSync(TARGET_DIR, { recursive: true });
fs.mkdirSync('tools/_temp', { recursive: true });
const credits = [];
const walls = {};

for (const hut of HUTS) {
  const model = BUILDINGS[hut.key].hut.model;
  const source = await io.read(hut.source);
  const raw = getBounds(source.getRoot().getDefaultScene() || source.getRoot().listScenes()[0]);
  const height = (raw.max[1] - raw.min[1]) * (model.width / (raw.max[0] - raw.min[0])) * (model.stretch || 1);
  const reduced = path.resolve('tools/_temp', `hut_${hut.key}.glb`);
  const run = spawnSync(BLENDER, [
    '--background', '--factory-startup', '--python', 'tools/bl_hut.py', '--',
    JSON.stringify({ src: path.resolve(hut.source), out: reduced, ratio: hut.ratio, cut: model.cut / height, ...FLOOR }),
  ], { encoding: 'utf8', windowsHide: true });
  const tris = (run.stdout || '').split('\n').filter((line) => /^(TRIS|FLOOR_FACES)/.test(line)).join(' | ');
  if (run.status !== 0 || !fs.existsSync(reduced)) throw new Error(`Blender selhal u ${hut.key}: ${run.stderr || run.stdout}`);

  const doc = await io.read(reduced);
  const root = doc.getRoot();
  const bounds = getBounds(root.getDefaultScene() || root.listScenes()[0]);
  const scale = model.width / (bounds.max[0] - bounds.min[0]);
  const rise = scale * (model.stretch || 1);
  const cx = (bounds.min[0] + bounds.max[0]) * 0.5;
  const cz = (bounds.min[2] + bounds.max[2]) * 0.5;
  const fit = [
    scale, 0, 0, 0,
    0, rise, 0, 0,
    0, 0, scale, 0,
    -cx * scale, -bounds.min[1] * rise, -cz * scale, 1,
  ];
  for (const mesh of root.listMeshes()) transformMesh(mesh, fit);
  for (const node of root.listNodes()) node.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  for (const material of root.listMaterials()) {
    material.setMetallicFactor(0).setRoughnessFactor(0.95).setMetallicRoughnessTexture(null).setDoubleSided(true);
  }
  await doc.transform(
    dedup(),
    prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 85, resize: [1024, 1024] }),
  );

  if (model.greener) {
    for (const material of root.listMaterials()) {
      const texture = material.getBaseColorTexture();
      if (texture) texture.setImage(await greenLeaves(texture.getImage(), model.greener));
    }
  }

  const target = path.join(TARGET_DIR, hut.file);
  await io.write(target, doc);
  walls[hut.file] = wallProfile(root);
  credits.push(`${hut.file} — zdroj: Meshy AI (${hut.source}), upraveno pro tento projekt.`);

  const check = await io.read(target);
  const out = getBounds(check.getRoot().getDefaultScene() || check.getRoot().listScenes()[0]);
  const size = out.max.map((value, index) => (value - out.min[index]).toFixed(2)).join(' × ');
  console.log(`hotovo: ${target} | ${size} m | ${tris} | ${(fs.statSync(target).size / 1024).toFixed(0)} kB`);
}

fs.writeFileSync(WALLS_FILE, `${JSON.stringify(walls, null, 1)}
`);
fs.writeFileSync(
  path.join(TARGET_DIR, 'CREDITS.txt'),
  `${credits.join('\n')}\nLicence: podle licence účtu Meshy, na kterém byly modely vytvořeny.\n`,
);
