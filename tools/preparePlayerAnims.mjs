// Připraví soubory s dalšími animacemi postavy z Meshy: nechá jen vyjmenované animace (ostatní už hra má
// v jiných souborech) a zmenší textury, protože postava z tohoto souboru se nekreslí, bere se jen pohyb kostí.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, textureCompress } from '@gltf-transform/functions';

const TARGET_DIR = 'public/assets/characters/castaway';
const FILES = [
  {
    source: '_sources/Meshy_AI_CASTAWAY_20261102_animate.glb',
    file: 'castaway_crouch.glb',
    keep: ['Cautious_Crouch_Walk_Forward_inplace', 'CrouchLookAroundBow'],
  },
];

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const entry of FILES) {
  const doc = await io.read(entry.source);
  const root = doc.getRoot();
  for (const animation of root.listAnimations()) {
    if (!entry.keep.includes(animation.getName())) animation.dispose();
  }
  await doc.transform(
    dedup(),
    prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 70, resize: [64, 64] }),
  );
  const target = path.join(TARGET_DIR, entry.file);
  await io.write(target, doc);
  const names = root.listAnimations().map((animation) => animation.getName()).join(', ');
  console.log(`hotovo: ${target} | ${names} | ${(fs.statSync(target).size / 1024).toFixed(0)} kB`);
}
