// Připraví potvory z Meshy pro hru: kostra, tvar a animace zůstanou, textury se zmenší na WebP
// a z animací zmizí stopy, které nic nemění (měřítko, posun kostí mimo kořen).
// Tvor se `skinTint` dostane do zelena jen kůži: šedé pixely textury na místech rukou, hlavy a nohou (podle kostí).
// Tvor s `borrow` dostane vyjmenované pohyby jiných postav z Meshy, převedené na svou kostru
// (`bones` přejmenuje kostru zdroje, když je pojmenovaná jinak).
// node tools/prepareCreatures.mjs [druh]   (bez druhu připraví všechny ze seznamu)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, resample, textureCompress } from '@gltf-transform/functions';
import { MESHY_FROM_MIXAMO, adoptJointNames, retargetClip } from './retarget.mjs';

const NPC_CLIPS = [
  'Idle_3', 'Idle_4', 'Idle_7', 'Idle_9', 'Stand_to_Sit_Transition_M', 'Sit_to_Stand_Transition_M', 'Sit_and_Drink', 'Sit_and_Doze_Off',
  'Sleep_Normally', 'Cough_While_Sleeping', 'Lie_down', 'Wake_up_from_bed', 'Talk_with_Hands_Open', 'Talk_with_Right_Hand_Open',
];
const NPC_MOVES = { from: 'public/assets/creatures/pirate_hermit/pirate_hermit.glb', clips: NPC_CLIPS };
const FIRE_MOVES = {
  from: '_sources/Meshy_AI_Grimjaw_the_Dockside_Brawler_20261213_animate (1).glb',
  clips: ['Adding_to_campfire', 'Light_campfire'],
  bones: MESHY_FROM_MIXAMO,
};
const FLOOR_MOVES = [
  { from: '_sources/Meshy_AI_Barefoot_Dockhand_20261213_animate (2).glb', clips: ['Lie_on_the_ground'] },
  { from: '_sources/Meshy_AI_Barefoot_Dockhand_20261213_animate (3).glb', clips: ['Standing_up'] },
];

const CREATURES = {
  gnaw_rat: {
    source: '_sources/Meshy_AI_A_single_giant_cave_rat_monster_creature_20261122_animated_All_animation (1).glb',
    movingBone: 'root',
    textureSize: 1024,
    credit: 'Hryzokrysa',
    dropAnimations: ['cat_idle2', 'wolf_idle1', 'wolf_jump_start', 'wolf_jump_loop', 'wolf_jump_end'],
  },
  wild_boar: {
    source: '_sources/Meshy_AI_Wild_Boar_20261213_animate (2).glb',
    movingBone: 'spine_01',
    textureSize: 1024,
    credit: 'Divoké prase',
    dropAnimations: ['dog_idle1'],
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
    skinTint: { bones: /Hand|ForeArm|^Head$|^neck$|Foot|Toe|Leg$/, hue: 50, saturation: 0.45 },
  },
  pirate_hermit: {
    source: '_sources/Meshy_AI_Ragged_Hermit_20261206_animate (1).glb',
    movingBone: 'Hips',
    textureSize: 1024,
    credit: 'Starý pirát',
    dropAnimations: ['Running'],
  },
  pirate_cook: {
    source: '_sources/Meshy_AI_Grimjaw_the_Dockside_Brawler_20261213_animate.glb',
    movingBone: 'Hips',
    textureSize: 1024,
    credit: 'Pirát Bručoun',
    dropAnimations: ['Running'],
    borrow: [NPC_MOVES, FIRE_MOVES, ...FLOOR_MOVES],
  },
  pirate_deckhand: {
    source: '_sources/Meshy_AI_Barefoot_Dockhand_20261213_animate.glb',
    movingBone: 'Hips',
    textureSize: 1024,
    credit: 'Pirát Ukecanec',
    dropAnimations: ['Running'],
    borrow: [NPC_MOVES, FIRE_MOVES, ...FLOOR_MOVES],
  },
};
const SKIN_SHARE = 0.6;
const SKIN_GREY = { from: 0.28, span: 0.1 };
const SKIN_BRIGHT = { from: 0.62, span: 0.12 };
const SKIN_BLUE = [170, 290];

function toHsv(r, g, b) {
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);
  let hue = 0;
  if (range) {
    if (max === r) hue = ((g - b) / range) % 6;
    else if (max === g) hue = (b - r) / range + 2;
    else hue = (r - g) / range + 4;
  }
  return [(hue * 60 + 360) % 360, max ? range / max : 0, max / 255];
}

function toRgb(hue, saturation, value) {
  const c = value * saturation;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = value - c;
  const [r, g, b] = hue < 60 ? [c, x, 0] : hue < 120 ? [x, c, 0] : hue < 180 ? [0, c, x] : hue < 240 ? [0, x, c] : hue < 300 ? [x, 0, c] : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

function skinRegion(root, bones, width, height) {
  const joints = root.listSkins()[0].listJoints().map((joint) => joint.getName());
  const region = new Uint8Array(width * height);
  const j = [];
  const w = [];
  const uv = [];
  for (const prim of root.listMeshes().flatMap((mesh) => mesh.listPrimitives())) {
    const coords = prim.getAttribute('TEXCOORD_0');
    const jointsOf = prim.getAttribute('JOINTS_0');
    const weights = prim.getAttribute('WEIGHTS_0');
    if (!coords || !jointsOf || !weights || !prim.getIndices()) continue;
    const share = new Float32Array(coords.getCount());
    for (let i = 0; i < share.length; i++) {
      jointsOf.getElement(i, j);
      weights.getElement(i, w);
      for (let k = 0; k < 4; k++) if (bones.test(joints[j[k]])) share[i] += w[k];
    }
    const indices = prim.getIndices().getArray();
    for (let t = 0; t < indices.length; t += 3) {
      const corners = [indices[t], indices[t + 1], indices[t + 2]];
      if (corners.some((i) => share[i] < SKIN_SHARE)) continue;
      const [a, b, c] = corners.map((i) => {
        coords.getElement(i, uv);
        return [uv[0] * width, uv[1] * height];
      });
      const area = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
      if (Math.abs(area) < 1e-9) continue;
      const xs = [a[0], b[0], c[0]];
      const ys = [a[1], b[1], c[1]];
      for (let y = Math.max(0, Math.floor(Math.min(...ys)) - 1); y <= Math.min(height - 1, Math.ceil(Math.max(...ys)) + 1); y++) {
        for (let x = Math.max(0, Math.floor(Math.min(...xs)) - 1); x <= Math.min(width - 1, Math.ceil(Math.max(...xs)) + 1); x++) {
          const px = x + 0.5;
          const py = y + 0.5;
          const l1 = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (py - c[1])) / area;
          const l2 = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (py - c[1])) / area;
          if (l1 >= -0.02 && l2 >= -0.02 && 1 - l1 - l2 >= -0.02) region[y * width + x] = 1;
        }
      }
    }
  }
  return region;
}

async function tintSkin(doc, tint) {
  const root = doc.getRoot();
  const texture = root.listMaterials()[0].getBaseColorTexture();
  const { data, info } = await sharp(Buffer.from(texture.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const region = skinRegion(root, tint.bones, info.width, info.height);
  const clamp = (value) => Math.max(0, Math.min(1, value));
  for (let i = 0; i < region.length; i++) {
    if (!region[i]) continue;
    const k = i * 3;
    const [hue, saturation, value] = toHsv(data[k], data[k + 1], data[k + 2]);
    if (saturation > 0.08 && hue > SKIN_BLUE[0] && hue < SKIN_BLUE[1]) continue;
    const share = clamp((SKIN_GREY.from - saturation) / SKIN_GREY.span) * clamp((SKIN_BRIGHT.from - value) / SKIN_BRIGHT.span);
    if (share <= 0) continue;
    const green = toRgb(tint.hue, tint.saturation, value);
    for (let c = 0; c < 3; c++) data[k + c] += (green[c] - data[k + c]) * share;
  }
  const png = await sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } }).png().toBuffer();
  texture.setImage(new Uint8Array(png)).setMimeType('image/png');
}

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const only = process.argv[2];

for (const [kind, creature] of Object.entries(CREATURES)) {
  if (only && only !== kind) continue;
  const doc = await io.read(creature.source);
  for (const animation of doc.getRoot().listAnimations()) {
    if ((creature.dropAnimations || []).includes(animation.getName())) {
      for (const channel of animation.listChannels()) channel.dispose();
      for (const sampler of animation.listSamplers()) sampler.dispose();
      animation.dispose();
      continue;
    }
    for (const channel of animation.listChannels()) {
      const target = channel.getTargetPath();
      const bone = channel.getTargetNode() ? channel.getTargetNode().getName() : '';
      if (target === 'scale' || (target === 'translation' && bone !== creature.movingBone)) channel.dispose();
    }
  }
  if (creature.skinTint) await tintSkin(doc, creature.skinTint);
  for (const moves of creature.borrow || []) {
    const donor = await io.read(moves.from);
    if (moves.bones) adoptJointNames(donor, moves.bones);
    for (const clip of moves.clips) retargetClip(doc, donor, clip, moves.from);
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
      + `Upraveno: textura zmenšená na ${creature.textureSize} px (WebP), z animací odebrané stopy beze změny${creature.dropAnimations ? ', vyřazené nepoužité animace' : ''}${creature.skinTint ? ', kůže přebarvená do zelena' : ''}${creature.borrow ? `, převzaté pohyby z ${creature.borrow.map((moves) => path.basename(moves.from)).join(' a ')}` : ''}.\n`,
  );
  const root = (await io.read(target)).getRoot();
  const skins = root.listSkins().map((skin) => skin.listJoints().length);
  const clips = root.listAnimations().map((animation) => animation.getName());
  console.log(`hotovo: ${target} | kosti ${skins.join(', ')} | ${(fs.statSync(target).size / 1024).toFixed(0)} kB`);
  console.log(`animace: ${clips.join(', ')}`);
}
