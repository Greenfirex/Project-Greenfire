// Připraví předměty z Meshy pro hru: natočí je, zmenší na skutečnou velikost v metrech, postaví na zem
// se středem v nule (size: šířka, height: výška) a zmenší texturu na 1024 px WebP. Nástroje do ruky (hold) staví vestoje jako ostatní
// zbraně: rukojeť dole na ose, délka 1. Jména předmětů za příkazem připraví jen ty, bez nich všechny.
// Předmět s `glow` dostane svítící místa: z textury se vyberou jasně oranžové pixely (žhnoucí krystal).
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import { getBounds, prune, textureCompress, transformMesh } from '@gltf-transform/functions';

const TURNS = {
  side: [0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  flat: [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1],
};
const HANDLE_SPAN = 0.3;

const ITEMS = {
  cooked_egg: {
    source: '_sources/Meshy_AI_Cracked_Speckled_Egg_20261126_texture.glb',
    turn: 'side',
    size: 0.17,
    roughness: 0.85,
    credit: 'Pečené vejce',
  },
  twine: {
    source: '_sources/Meshy_AI_Straw_Wreath_20261126_texture_opraveno.glb',
    size: 0.14,
    roughness: 0.9,
    credit: 'Provázek (textura dobarvená: prosvítající pozadí nahrazeno barvou slámy)',
  },
  rope: {
    source: '_sources/Meshy_AI_Coiled_Hemp_Rope_20261126_texture_opraveno.glb',
    size: 0.34,
    roughness: 0.9,
    credit: 'Lano (textura dobarvená: šedý konec nahrazen barvou lana)',
  },
  herb: {
    source: '_sources/Meshy_AI_Autumn_Leaf_Bouquet_20261126_texture.glb',
    turn: 'side',
    size: 0.26,
    roughness: 0.8,
    credit: 'Svazek léčivé byliny',
  },
  turtle_shell: {
    source: '_sources/Meshy_AI_Ancient_Tortoise_Shell_20261126_texture.glb',
    size: 0.4,
    roughness: 0.7,
    credit: 'Želví krunýř',
  },
  sharp_stone: {
    source: '_sources/Meshy_AI_Flint_Arrowhead_20261126_texture.glb',
    turn: 'flat',
    size: 0.1,
    roughness: 0.6,
    credit: 'Ostrý kámen (pazourek)',
  },
  stone_axe: {
    source: '_sources/Meshy_AI_Primitive_Stone_Axe_20261126_texture.glb',
    hold: true,
    roughness: 0.8,
    credit: 'Kamenná sekera',
  },
  blowgun: {
    source: '_sources/Meshy_AI_Feathered_Spirit_Staff_20261130_texture.glb',
    turn: 'side',
    hold: true,
    roughness: 0.75,
    credit: 'Goblinská foukačka',
  },
  goblin_staff: {
    source: '_sources/Meshy_AI_Ember_Totem_Staff_20261203_texture.glb',
    hold: true,
    roughness: 0.75,
    glow: 7,
    credit: 'Hůl goblinského šamana (krystal svítí: oranžová místa textury jako svítící vrstva)',
  },
  coconut_bowl: {
    source: '_sources/Meshy_AI_Broken_Coconut_Bowl_20261202_texture.glb',
    size: 0.14,
    roughness: 0.85,
    credit: 'Kokosová miska',
  },
  herb_paste: {
    source: '_sources/Meshy_AI_Emerald_Shell_Risotto_20261202_texture.glb',
    size: 0.11,
    roughness: 0.6,
    credit: 'Bylinková pasta v mušli',
  },
  herb_mash: {
    source: '_sources/Meshy_AI_Coconut_Swamp_Bowl_20261202_texture.glb',
    size: 0.14,
    roughness: 0.7,
    credit: 'Léčivá kaše v kokosové misce',
  },
  plank_a: {
    source: '_sources/Meshy_AI_Weathered_Plank_on_Purple_20261202_texture (1).glb',
    folder: 'plank',
    size: 1,
    roughness: 0.85,
    credit: 'Prkno (užší)',
  },
  plank_b: {
    source: '_sources/Meshy_AI_Weathered_Plank_on_Purple_20261202_texture.glb',
    folder: 'plank',
    size: 1,
    roughness: 0.85,
    credit: 'Prkno (širší)',
  },
  wood_log: {
    source: '_sources/Meshy_AI_Weathered_Timber_20261202_texture_dec.glb',
    size: 1,
    roughness: 0.85,
    credit: 'Kus zvětralé kulatiny (zjednodušený na čtvrtinu v Blenderu, bl_decimate.py)',
  },
  wood_pole: {
    source: '_sources/Meshy_AI_Purple_Wand_20261202_texture_dec.glb',
    folder: 'wood_pole',
    size: 1,
    roughness: 0.9,
    credit: 'Kmínek s kůrou (zjednodušený na pětinu v Blenderu, bl_decimate.py)',
  },
  wood_branch: {
    source: '_sources/Meshy_AI_Broken_Branch_20261202_texture_dec.glb',
    folder: 'wood_pole',
    size: 1,
    roughness: 0.9,
    credit: 'Zlomený kmínek s kůrou (zjednodušený na pětinu v Blenderu, bl_decimate.py)',
  },
  goblin_totem: {
    source: '_sources/Meshy_AI_Goblin_Totem_of_the_Wilds_20261203_texture.glb',
    folder: 'goblin_camp',
    height: 2.7,
    roughness: 0.9,
    credit: 'Totem před šamanovou chýší',
  },
  meat_spit: {
    source: '_sources/Meshy_AI_Roasted_Meat_Spit_20261203_texture.glb',
    folder: 'goblin_camp',
    size: 2,
    roughness: 0.85,
    credit: 'Rožeň s masem nad ohněm',
  },
  hide_rack: {
    source: '_sources/Meshy_AI_Primitive_Hide_Rack_20261203_texture.glb',
    folder: 'goblin_camp',
    size: 1.8,
    roughness: 0.9,
    credit: 'Sušák na kůže',
  },
  campfire_human: {
    source: '_sources/Meshy_AI_Unlit_Campfire_20261203_texture.glb',
    folder: 'campfire',
    size: 1.45,
    roughness: 0.9,
    credit: 'Lidské ohniště',
  },
  campfire_goblin: {
    source: '_sources/Meshy_AI_Forgotten_Campfire_20261203_texture.glb',
    folder: 'campfire',
    size: 1.15,
    roughness: 0.9,
    credit: 'Goblinské ohniště',
  },
};
const ONLY = process.argv.slice(2);

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

async function addGlow(doc, strength) {
  const extension = doc.createExtension(KHRMaterialsEmissiveStrength);
  for (const material of doc.getRoot().listMaterials()) {
    const base = material.getBaseColorTexture();
    if (!base) continue;
    const { data, info } = await sharp(Buffer.from(base.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const glow = Buffer.alloc(data.length);
    for (let i = 0; i < data.length; i += 3) {
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      const share = Math.max(0, Math.min(1, (r - b - 120) / 60)) * Math.max(0, Math.min(1, (r - 170) / 50));
      glow[i] = r * share;
      glow[i + 1] = g * share;
      glow[i + 2] = b * share;
    }
    const png = await sharp(glow, { raw: { width: info.width, height: info.height, channels: 3 } }).png().toBuffer();
    const texture = doc.createTexture('glow').setImage(new Uint8Array(png)).setMimeType('image/png');
    material.setEmissiveTexture(texture).setEmissiveFactor([1, 1, 1]);
    material.setExtension('KHR_materials_emissive_strength', extension.createEmissiveStrength().setEmissiveStrength(strength));
  }
}
const sceneOf = (root) => root.getDefaultScene() || root.listScenes()[0];

function handleAxis(root, below) {
  let x = 0;
  let z = 0;
  let count = 0;
  const v = [];
  for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION');
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, v);
      if (v[1] > below) continue;
      x += v[0];
      z += v[2];
      count++;
    }
  }
  return count ? [x / count, z / count] : [0, 0];
}

for (const [name, item] of Object.entries(ITEMS).filter(([key]) => !ONLY.length || ONLY.includes(key))) {
  const targetDir = path.join('public/assets/props', item.folder || name);
  fs.mkdirSync(targetDir, { recursive: true });
  const doc = await io.read(item.source);
  const root = doc.getRoot();
  if (item.turn) for (const mesh of root.listMeshes()) transformMesh(mesh, TURNS[item.turn]);
  const bounds = getBounds(sceneOf(root));
  const height = bounds.max[1] - bounds.min[1];
  const span = Math.max(bounds.max[0] - bounds.min[0], bounds.max[2] - bounds.min[2]);
  const scale = item.hold ? 1 / height : item.height ? item.height / height : item.size / span;
  const [cx, cz] = item.hold
    ? handleAxis(root, bounds.min[1] + height * HANDLE_SPAN)
    : [(bounds.min[0] + bounds.max[0]) * 0.5, (bounds.min[2] + bounds.max[2]) * 0.5];
  const fit = [scale, 0, 0, 0, 0, scale, 0, 0, 0, 0, scale, 0, -cx * scale, -bounds.min[1] * scale, -cz * scale, 1];
  for (const mesh of root.listMeshes()) transformMesh(mesh, fit);
  for (const material of root.listMaterials()) {
    material.setMetallicFactor(0).setRoughnessFactor(item.roughness).setMetallicRoughnessTexture(null).setNormalTexture(null);
  }
  if (item.glow) await addGlow(doc, item.glow);
  await doc.transform(
    prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 85, resize: [1024, 1024] }),
  );
  const target = path.join(targetDir, `${name}.glb`);
  await io.write(target, doc);
  const check = getBounds(sceneOf((await io.read(target)).getRoot()));
  const size = check.max.map((value, index) => (value - check.min[index]).toFixed(3)).join(' × ');
  console.log(`hotovo: ${target} | ${size} | ${(fs.statSync(target).size / 1024).toFixed(0)} kB`);
  const credits = path.join(targetDir, 'CREDITS.txt');
  const licence = 'Licence: podle licence účtu Meshy, na kterém byl model vytvořen.';
  const others = item.folder && fs.existsSync(credits)
    ? fs.readFileSync(credits, 'utf8').split('\n').filter((line) => line && line !== licence && !line.startsWith(`${item.credit} —`))
    : [];
  const line = `${item.credit} — zdroj: Meshy AI (${item.source}), upraveno pro tento projekt.`;
  fs.writeFileSync(credits, `${[...others, line, licence].join('\n')}\n`);
}
