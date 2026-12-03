// Připraví potvory z Meshy pro hru: kostra, tvar a animace zůstanou, textury se zmenší na WebP
// a z animací zmizí stopy, které nic nemění (měřítko, posun kostí mimo kořen).
// node tools/prepareCreatures.mjs [druh]   (bez druhu připraví všechny ze seznamu)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, resample, textureCompress } from '@gltf-transform/functions';

const CREATURES = {
  gnaw_rat: {
    source: '_sources/Meshy_AI_A_single_giant_cave_rat_monster_creature_20261122_animated_All_animation (1).glb',
    movingBone: 'root',
    textureSize: 1024,
    credit: 'Hryzokrysa',
  },
  goblin_huntress: {
    source: '_sources/Meshy_AI_Goblin_Wildling_20261130_animated_meshyrig_All_animation.glb',
    movingBone: 'Hips',
    textureSize: 1024,
    credit: 'Goblinka lovkyně',
  },
  goblin_warrior: {
    source: '_sources/Meshy_AI_Goblin_Grump_20261130_animated_meshyrig_All_animation (1).glb',
    movingBone: 'Hips',
    textureSize: 1024,
    credit: 'Goblin válečník',
  },
  goblin_shaman: {
    source: '_sources/Meshy_AI_Goblin_Shaman_of_the_Violet_Void_20261203_animate.glb',
    movingBone: 'Hips',
    textureSize: 1024,
    credit: 'Goblin šaman',
  },
};

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const only = process.argv[2];

for (const [kind, creature] of Object.entries(CREATURES)) {
  if (only && only !== kind) continue;
  const doc = await io.read(creature.source);
  for (const animation of doc.getRoot().listAnimations()) {
    for (const channel of animation.listChannels()) {
      const target = channel.getTargetPath();
      const bone = channel.getTargetNode() ? channel.getTargetNode().getName() : '';
      if (target === 'scale' || (target === 'translation' && bone !== creature.movingBone)) channel.dispose();
    }
  }
  await doc.transform(
    resample(),
    prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 85, resize: [creature.textureSize, creature.textureSize] }),
  );
  const targetDir = path.join('public/assets/creatures', kind);
  fs.mkdirSync(targetDir, { recursive: true });
  const target = path.join(targetDir, `${kind}.glb`);
  await io.write(target, doc);
  fs.writeFileSync(
    path.join(targetDir, 'CREDITS.txt'),
    `Model a animace ${creature.credit} — zdroj: Meshy AI (${path.basename(creature.source)}), upraveno pro tento projekt.\n`
      + 'Licence: podle licence účtu Meshy, na kterém byl model vytvořen.\n'
      + `Upraveno: textura zmenšená na ${creature.textureSize} px (WebP), z animací odebrané stopy beze změny.\n`,
  );
  const root = (await io.read(target)).getRoot();
  const skins = root.listSkins().map((skin) => skin.listJoints().length);
  const clips = root.listAnimations().map((animation) => animation.getName());
  console.log(`hotovo: ${target} | kosti ${skins.join(', ')} | ${(fs.statSync(target).size / 1024).toFixed(0)} kB`);
  console.log(`animace: ${clips.join(', ')}`);
}
