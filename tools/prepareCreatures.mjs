// Připraví potvory z Meshy pro hru: kostra, tvar a animace zůstanou, textury se zmenší na WebP
// a z animací zmizí stopy, které nic nemění (měřítko, posun kostí mimo kořen).
// Tvor se `skinTint` dostane do zelena jen kůži: šedé pixely textury na místech rukou, hlavy a nohou (podle kostí).
// Tvor s `borrow` dostane vyjmenované pohyby jiných postav z Meshy, převedené na svou kostru
// (`bones` přejmenuje kostru zdroje, když je pojmenovaná jinak; `skeleton` dá pohybům ze souboru bez kostry kostru z jiného modelu). `cuts` vystřihne z animace úsek jako novou animaci (i pozpátku),
// `lean` v animaci předkloní páteř (s `ramp` jen v části animace), `plant` drží útok na místě jako u hráče (boky se otočí jen
// z podílu `hips`, pánev bez výpadu, nohy z podílu `legs`) a `attach` připevní ke kosti pevný předmět (kopí na záda; `roll` ho pootočí kolem vlastní délky).
// `eyes` přidá do očních důlků svítící body (poloha na modelu v metrech), které se hýbou s hlavou.
// `shards` přidá druhou, skrytou verzi modelu rozdělenou na kusy podle kostí (seznam kusů je v bonePieces.js); hra ji ukáže, když se kostlivec při smrti rozpadne nebo rozpůlí.
// `matte` nahradí kovový lesk z Meshy matným povrchem (číslo je drsnost).
// Tvor s `rigFrom` má model upravený v Blenderu (Kvakoun s rozříznutou tlamou, tools/bl_toad_jaw.py): klidovou polohu kostí
// a všechny animace dostane podle jmen kostí z původního souboru z Meshy, protože Blender je při uložení nezachová.
// node tools/prepareCreatures.mjs [druh]   (bez druhu připraví všechny ze seznamu)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import { mergeDocuments, prune, resample, textureCompress } from '@gltf-transform/functions';
import { BODY_HALVES, BONE_PIECES } from '../src/data/catalogs/creatures/bonePieces.js';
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
const COOK_FIRE_MOVES = { from: 'public/assets/creatures/pirate_cook/pirate_cook.glb', clips: FIRE_MOVES.clips };
const FLOOR_MOVES = [
  { from: 'public/assets/creatures/pirate_deckhand/pirate_deckhand.glb', clips: ['Lie_on_the_ground', 'Standing_up'] },
];
const FISHING_MOVES = {
  from: 'public/assets/animations/humanoid/fishing.glb',
  skeleton: 'public/assets/characters/castaway/castaway.glb',
  clips: ['Fishing_Idle', 'Fishing_Cast', 'Fishing_Tug', 'Fishing_Reeling', 'Fishing_Catch'],
};
const PLAYER_BODY = 'public/assets/characters/castaway/castaway.glb';
const UNDEAD_MOVES = { from: 'public/assets/creatures/goblin_warrior/goblin_warrior.glb', clips: ['Idle_02', 'Alert', 'Sword_Shout', 'Face_Punch_Reaction', 'Knock_Down', 'Stand_Up9', 'dying_backwards'] };
const GRAVE_GLOW = { color: [0.1, 1, 0.3], strength: 1.5, size: 0.008 };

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
  poison_toad: {
    source: '_sources/poison_toad_jaw.glb',
    rigFrom: '_sources/Meshy_AI_Remeshed_Horned_Toad_10k_20261220_animate (1).glb',
    movingBone: 'spine_01',
    textureSize: 1024,
    credit: 'Kvakoun',
    dropAnimations: ['rabbit_ANIM_Rabbit_Gallop', 'rabbit_ANIM_Rabbit_Death'],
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
    attach: [
      { model: 'public/assets/props/scarf/scarf.glb', name: 'scarf', bone: 'Spine', at: [0, 0.5, 0], dir: [0, 1, 0], length: 1 },
    ],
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
    borrow: [NPC_MOVES, FIRE_MOVES, ...FLOOR_MOVES, FISHING_MOVES],
  },
  pirate_lounger: {
    source: '_sources/Meshy_AI_Weathered_Wayfarer_20261217_animate.glb',
    movingBone: 'Hips',
    textureSize: 1024,
    credit: 'Pirát Povaleč',
    dropAnimations: ['Running'],
    borrow: [NPC_MOVES, COOK_FIRE_MOVES, ...FLOOR_MOVES],
  },
  pirate_guard: {
    source: '_sources/Meshy_AI_Model_for_3D_Print_20261217_animate.glb',
    movingBone: 'Hips',
    textureSize: 1024,
    credit: 'Pirát Skála',
    dropAnimations: ['Running'],
    attach: [
      { model: 'public/assets/props/saber/saber.glb', name: 'saber_hip', bone: 'Hips', at: [-0.343, 0.68, -0.157], dir: [-0.1, -0.75, -0.65], length: 0.85, roll: 90 },
    ],
    borrow: [NPC_MOVES, COOK_FIRE_MOVES, ...FLOOR_MOVES],
  },
  pirate_salvager: {
    source: '_sources/Meshy_AI_Scared_Rancher_in_Worn_Apron_20270102_animate.glb',
    movingBone: 'Hips',
    textureSize: 1024,
    credit: 'Pirát Tříska',
    dropAnimations: ['Running'],
    borrow: [NPC_MOVES, COOK_FIRE_MOVES, ...FLOOR_MOVES],
  },
  pirate_lookout: {
    source: '_sources/Meshy_AI_Rugged_Farmer_in_Striped_Shirt_20270102_animate.glb',
    movingBone: 'Hips',
    textureSize: 1024,
    credit: 'Pirát Drobek',
    dropAnimations: ['Running'],
    borrow: [NPC_MOVES, COOK_FIRE_MOVES, ...FLOOR_MOVES],
  },
  pirate_innkeeper: {
    source: '_sources/Meshy_AI_Rugged_Elderly_Blacksmith_20270102_animate.glb',
    movingBone: 'Hips',
    textureSize: 1024,
    credit: 'Hostinský',
    dropAnimations: ['Running'],
    borrow: [NPC_MOVES, COOK_FIRE_MOVES, ...FLOOR_MOVES],
  },
  old_hunter: {
    source: '_sources/Meshy_AI_Fierce_Adventurer_in_Leather_Armor_20270102_animate.glb',
    movingBone: 'Hips',
    textureSize: 1024,
    credit: 'Lovkyně Poštolka',
    dropAnimations: ['Running'],
    borrow: [NPC_MOVES, COOK_FIRE_MOVES, ...FLOOR_MOVES],
  },
  morgana: {
    source: '_sources/Meshy_AI_tribal_woman_18k_20261222_animate.glb',
    movingBone: 'Hips',
    textureSize: 1024,
    credit: 'Morgana',
    dropAnimations: ['Running'],
    borrow: [NPC_MOVES, COOK_FIRE_MOVES],
  },
  native_hunter: {
    source: '_sources/Meshy_AI_Ancient_Warrior_20261216_animate (4).glb',
    movingBone: 'Hips',
    textureSize: 1024,
    credit: 'Lovec Kaimo',
    cuts: [
      { from: 'Calm_sit', name: 'Sit_Down_Cross_Legged', start: 0, end: 3.6 },
      { from: 'Calm_sit', name: 'Sit_Cross_Legged', start: 4, end: 8.97 },
      { from: 'Stand_To_Side_Lying', name: 'Lie_Down_Side', start: 0, end: 7 },
      { from: 'Stand_To_Side_Lying', name: 'Sleep_Side', start: 7, end: 9.67 },
      { from: 'Stand_To_Side_Lying', name: 'Rise_From_Side', start: 0, end: 7, reverse: true, speed: 1.3 },
      { from: 'Thrust_Slash', name: 'Spear_Thrust', start: 0, end: 1 },
      { from: 'Draw_and_Shoot_from_Back_2', name: 'Spear_Draw', start: 0.2, end: 1 },
      { from: 'Hit_Reaction_1', name: 'Hit_Flinch', start: 0, end: 0.8, speed: 1.6 },
      { from: 'Loot_Kneel', name: 'Kneel_Rest', start: 0, end: 5.4, speed: 1.3 },
    ],
    dropAnimations: ['Thrust_Slash', 'Draw_and_Shoot_from_Back_2', 'Hit_Reaction_1', 'Loot_Kneel', 'Calm_sit', 'Stand_To_Side_Lying', 'Sit_Cross_Legged_on_Floor', 'Stand_Up3', 'Stand_Up4', 'Waking_up_from_side'],
    lean: [
      { clip: 'Sit_Down_Cross_Legged', bones: ['Spine02', 'Spine01'], angle: 28, ramp: [0.5, 1] },
      { clip: 'Sit_Cross_Legged', bones: ['Spine02', 'Spine01'], angle: 28 },
      { clip: 'Vstavani_z_tureckeho_sedu', bones: ['Spine02', 'Spine01'], angle: 28, ramp: [0.35, 0] },
    ],
    plant: [{ clip: 'Spear_Thrust', hips: 0.5, legs: 0.5 }],
    attach: [
      { model: 'public/assets/props/kaimo/kaimo_spear.glb', name: 'spear_back', bone: 'Spine', at: [0, 1.33, -0.22], dir: [-0.42, 1, 0], length: 1.9 },
      { model: 'public/assets/props/kaimo/kaimo_spear.glb', name: 'spear_hand', bone: 'RightHand', at: [-0.52, 0.885, 0.22], dir: [0, 0, 1], length: 1.9 },
    ],
    borrow: [
      { ...NPC_MOVES, clips: ['Idle_3', 'Idle_4', 'Idle_7', 'Idle_9', 'Talk_with_Hands_Open', 'Talk_with_Right_Hand_Open'] },
      FIRE_MOVES,
      { from: 'public/assets/animations/humanoid/combat.glb', skeleton: 'public/assets/characters/castaway/castaway.glb', clips: ['Thrust_Slash', 'Combat_Stance', 'Hit_Reaction_1', 'Axe_Spin_Attack'] },
      { from: 'public/assets/animations/humanoid/loot.glb', skeleton: 'public/assets/characters/castaway/castaway.glb', clips: ['Loot_Kneel'] },
      { from: 'public/assets/animations/humanoid/bow.glb', skeleton: 'public/assets/characters/castaway/castaway.glb', clips: ['Draw_and_Shoot_from_Back_2'] },
    ],
  },
  skeleton_warrior: {
    source: '_sources/Meshy_AI_Skeleton_Warrior_in_Medieval_Armor_20270102_animate.glb',
    movingBone: 'Hips',
    textureSize: 1024,
    credit: 'Kostlivec strážce',
    dropAnimations: ['Running'],
    borrow: [
      { ...UNDEAD_MOVES, clips: ['Idle_02', 'Alert', 'Sword_Shout', 'Face_Punch_Reaction', 'dying_backwards'] },
      { from: 'public/assets/animations/humanoid/combat.glb', skeleton: PLAYER_BODY, clips: ['Attack', 'Heavy_Hammer_Swing'] },
    ],
    eyes: { ...GRAVE_GLOW, at: [[-0.036, 1.766, 0.047], [0.036, 1.766, 0.047]] },
    shards: BONE_PIECES,
  },
  skeleton_crossbowman: {
    source: '_sources/Meshy_AI_Skeleton_Archer_Warrior_20270102_animate.glb',
    movingBone: 'Hips',
    textureSize: 1024,
    credit: 'Kostlivec střelec',
    dropAnimations: ['Running'],
    borrow: [UNDEAD_MOVES],
    eyes: { ...GRAVE_GLOW, at: [[-0.034, 1.739, 0.077], [0.034, 1.739, 0.077]] },
    shards: BODY_HALVES,
  },
  lich: {
    source: '_sources/Meshy_AI_Skeleton_with_Purple_Robe_and_Green_20270102_animate.glb',
    movingBone: 'Hips',
    textureSize: 1024,
    credit: 'Lich',
    dropAnimations: ['Running'],
    borrow: [
      { from: 'public/assets/creatures/goblin_shaman/goblin_shaman.glb', clips: ['Idle_13', 'Alert_Quick_Turn_Right', 'Charged_Spell_Cast', 'Hit_Reaction', 'mage_soell_cast_4'] },
      { ...UNDEAD_MOVES, clips: ['dying_backwards'] },
    ],
    eyes: { ...GRAVE_GLOW, at: [[-0.037, 1.763, 0.133], [0.037, 1.763, 0.133]] },
  },
  cave_spider: {
    source: '_sources/Meshy_AI_Armored_Steel_Spider_20270102_animate.glb',
    textureSize: 1024,
    matte: 0.7,
    credit: 'Jeskynní pavouk',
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

function cutClip(doc, cut) {
  const root = doc.getRoot();
  const source = root.listAnimations().find((animation) => animation.getName() === cut.from);
  if (!source) throw new Error(`v modelu chybí animace ${cut.from}`);
  const speed = cut.speed || 1;
  const clip = doc.createAnimation(cut.name);
  for (const channel of source.listChannels()) {
    const sampler = channel.getSampler();
    const times = sampler.getInput().getArray();
    const values = sampler.getOutput().getArray();
    const size = sampler.getOutput().getElementSize();
    const keep = [];
    for (let i = 0; i < times.length; i++) if (times[i] >= cut.start - 1e-4 && times[i] <= cut.end + 1e-4) keep.push(i);
    if (!keep.length) continue;
    if (cut.reverse) keep.reverse();
    const input = new Float32Array(keep.map((i) => (cut.reverse ? cut.end - times[i] : times[i] - cut.start) / speed));
    const output = new Float32Array(keep.length * size);
    keep.forEach((i, k) => output.set(values.slice(i * size, (i + 1) * size), k * size));
    const buffer = sampler.getInput().getBuffer();
    const copy = doc.createAnimationSampler()
      .setInterpolation(sampler.getInterpolation())
      .setInput(doc.createAccessor().setType('SCALAR').setArray(input).setBuffer(buffer))
      .setOutput(doc.createAccessor().setType(sampler.getOutput().getType()).setArray(output).setBuffer(buffer));
    clip.addSampler(copy).addChannel(doc.createAnimationChannel().setTargetNode(channel.getTargetNode()).setTargetPath(channel.getTargetPath()).setSampler(copy));
  }
}

const qMul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const qInv = (q) => [-q[0], -q[1], -q[2], q[3]];
const qTurn = (q, v) => qMul(qMul(q, [...v, 0]), qInv(q)).slice(0, 3);
const qAxis = (axis, degrees) => {
  const half = (degrees * Math.PI) / 360;
  return [axis[0] * Math.sin(half), axis[1] * Math.sin(half), axis[2] * Math.sin(half), Math.cos(half)];
};
const smooth = (x) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

function parents(doc) {
  const map = new Map();
  for (const node of doc.getRoot().listNodes()) for (const child of node.listChildren()) map.set(child, node);
  return map;
}

function rotationAt(clip, node, time) {
  const channel = clip.listChannels().find((item) => item.getTargetNode() === node && item.getTargetPath() === 'rotation');
  if (!channel) return node.getRotation();
  const times = channel.getSampler().getInput().getArray();
  const values = channel.getSampler().getOutput().getArray();
  let i = 0;
  while (i < times.length - 1 && times[i + 1] <= time) i++;
  return [...values.slice(i * 4, i * 4 + 4)];
}

function worldRotation(clip, node, up, time) {
  if (!node) return [0, 0, 0, 1];
  return qMul(worldRotation(clip, up.get(node), up, time), rotationAt(clip, node, time));
}

function leanClip(doc, lean) {
  const clip = doc.getRoot().listAnimations().find((animation) => animation.getName() === lean.clip);
  if (!clip) throw new Error(`v modelu chybí animace ${lean.clip}`);
  const up = parents(doc);
  const share = lean.angle / lean.bones.length;
  for (const name of lean.bones) {
    const node = doc.getRoot().listNodes().find((item) => item.getName() === name);
    const channel = clip.listChannels().find((item) => item.getTargetNode() === node && item.getTargetPath() === 'rotation');
    if (!channel) throw new Error(`animace ${lean.clip} nehýbe kostí ${name}`);
    const output = channel.getSampler().getOutput();
    const times = channel.getSampler().getInput().getArray();
    const values = output.getArray().slice();
    const length = times[times.length - 1] || 1;
    times.forEach((time, i) => {
      const weight = lean.ramp ? smooth((time / length - lean.ramp[0]) / (lean.ramp[1] - lean.ramp[0])) : 1;
      const above = worldRotation(clip, up.get(node), up, time);
      const turn = qMul(qMul(qInv(above), qAxis([1, 0, 0], share * weight)), above);
      values.set(qMul(turn, [...values.slice(i * 4, i * 4 + 4)]), i * 4);
    });
    output.setArray(values);
  }
}

const qSlerp = (a, b, t) => {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const end = dot < 0 ? b.map((v) => -v) : b;
  dot = Math.abs(dot);
  if (dot > 0.9995) {
    const mix = a.map((v, i) => v + (end[i] - v) * t);
    const length = Math.hypot(...mix);
    return mix.map((v) => v / length);
  }
  const angle = Math.acos(dot);
  const wa = Math.sin((1 - t) * angle) / Math.sin(angle);
  const wb = Math.sin(t * angle) / Math.sin(angle);
  return a.map((v, i) => v * wa + end[i] * wb);
};
const LEG_BONE = /(Left|Right)(UpLeg|Leg|Foot|ToeBase|Toe_End)$/;

function plantClip(doc, plant) {
  const clip = doc.getRoot().listAnimations().find((animation) => animation.getName() === plant.clip);
  if (!clip) throw new Error(`v modelu chybí animace ${plant.clip}`);
  const channelOf = (node, path) => clip.listChannels().find((item) => item.getTargetNode() === node && item.getTargetPath() === path);
  const nodeOf = (name) => doc.getRoot().listNodes().find((item) => item.getName() === name);
  const hips = nodeOf('Hips');
  const hipsTurn = channelOf(hips, 'rotation');
  const spineTurn = channelOf(nodeOf('Spine'), 'rotation');
  const hipsAt = (time) => rotationAt(clip, hips, time);
  const start = hipsAt(0);
  const pelvis = (time) => qSlerp(start, hipsAt(time), plant.hips);
  if (spineTurn) {
    const times = spineTurn.getSampler().getInput().getArray();
    const values = spineTurn.getSampler().getOutput().getArray().slice();
    times.forEach((time, i) => values.set(qMul(qMul(qInv(pelvis(time)), hipsAt(time)), [...values.slice(i * 4, i * 4 + 4)]), i * 4));
    spineTurn.getSampler().getOutput().setArray(values);
  }
  if (hipsTurn) {
    const times = hipsTurn.getSampler().getInput().getArray();
    const values = new Float32Array(times.length * 4);
    times.forEach((time, i) => values.set(pelvis(time), i * 4));
    hipsTurn.getSampler().getOutput().setArray(values);
  }
  const hipsMove = channelOf(hips, 'translation');
  if (hipsMove) {
    const values = hipsMove.getSampler().getOutput().getArray().slice();
    for (let i = 0; i < values.length; i += 3) {
      values[i] = values[0];
      values[i + 2] = values[2];
    }
    hipsMove.getSampler().getOutput().setArray(values);
  }
  for (const channel of clip.listChannels()) {
    if (channel.getTargetPath() !== 'rotation' || !LEG_BONE.test(channel.getTargetNode().getName())) continue;
    const values = channel.getSampler().getOutput().getArray().slice();
    const still = [...values.slice(0, 4)];
    for (let i = 0; i < values.length; i += 4) values.set(qSlerp(still, [...values.slice(i, i + 4)], plant.legs), i);
    channel.getSampler().getOutput().setArray(values);
  }
}

async function attachProp(doc, prop) {
  const bone = doc.getRoot().listNodes().find((item) => item.getName() === prop.bone);
  if (!bone) throw new Error(`v modelu chybí kost ${prop.bone}`);
  const up = parents(doc);
  const chain = [];
  for (let node = bone; node; node = up.get(node)) chain.unshift(node);
  let place = [0, 0, 0];
  let turn = [0, 0, 0, 1];
  for (const node of chain) {
    place = qTurn(turn, node.getTranslation()).map((value, i) => value + place[i]);
    turn = qMul(turn, node.getRotation());
  }
  const size = Math.hypot(...prop.dir);
  const dir = prop.dir.map((value) => value / size);
  const cross = [dir[2], 0, -dir[0]];
  const sin = Math.hypot(...cross);
  const tilt = sin > 1e-6 ? qAxis(cross.map((value) => value / sin), (Math.atan2(sin, dir[1]) * 180) / Math.PI) : [0, 0, 0, 1];
  const along = qMul(tilt, qAxis([0, 1, 0], prop.roll || 0));
  const base = prop.at.map((value, i) => value - (dir[i] * prop.length) / 2);
  const holder = doc.createNode(prop.name || `${path.basename(prop.model, '.glb')}_attached`)
    .setTranslation(qTurn(qInv(turn), base.map((value, i) => value - place[i])))
    .setRotation(qMul(qInv(turn), along))
    .setScale([prop.length, prop.length, prop.length]);
  bone.addChild(holder);
  const scenes = new Set(doc.getRoot().listScenes());
  mergeDocuments(doc, await io.read(prop.model));
  for (const scene of doc.getRoot().listScenes()) {
    if (scenes.has(scene)) continue;
    for (const child of scene.listChildren()) holder.addChild(child);
    scene.dispose();
  }
  const [buffer, ...extra] = doc.getRoot().listBuffers();
  for (const accessor of doc.getRoot().listAccessors()) accessor.setBuffer(buffer);
  for (const item of extra) item.dispose();
}

function addEyes(doc, eyes) {
  const head = doc.getRoot().listNodes().find((item) => item.getName() === 'Head');
  const up = parents(doc);
  const chain = [];
  for (let node = head; node; node = up.get(node)) chain.unshift(node);
  let place = [0, 0, 0];
  let turn = [0, 0, 0, 1];
  for (const node of chain) {
    place = qTurn(turn, node.getTranslation()).map((value, i) => value + place[i]);
    turn = qMul(turn, node.getRotation());
  }
  const corners = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const points = [];
  const unit = (v) => v.map((value) => value / Math.hypot(...v));
  const split = ([a, b, c], depth) => {
    if (!depth) {
      points.push(a, b, c);
      return;
    }
    const [ab, bc, ca] = [[a, b], [b, c], [c, a]].map(([p, q]) => unit(p.map((value, i) => value + q[i])));
    for (const part of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]) split(part, depth - 1);
  };
  for (const x of [0, 1]) for (const y of [2, 3]) for (const z of [4, 5]) {
    const face = [corners[x], corners[y], corners[z]];
    split((x + y + z) % 2 === 0 ? face : face.reverse(), 1);
  }
  const buffer = doc.getRoot().listBuffers()[0];
  const array = (list) => doc.createAccessor().setType('VEC3').setArray(new Float32Array(list.flat())).setBuffer(buffer);
  const at = eyes.at.flatMap((spot) => points.map((point) => qTurn(qInv(turn), point.map((value, i) => value * eyes.size + spot[i] - place[i]))));
  const normals = eyes.at.flatMap(() => points.map((point) => qTurn(qInv(turn), point)));
  const glow = doc.createExtension(KHRMaterialsEmissiveStrength).createEmissiveStrength().setEmissiveStrength(eyes.strength);
  const material = doc.createMaterial('eyes').setBaseColorFactor([0, 0, 0, 1]).setRoughnessFactor(1).setMetallicFactor(0)
    .setEmissiveFactor(eyes.color).setExtension('KHR_materials_emissive_strength', glow);
  const prim = doc.createPrimitive().setAttribute('POSITION', array(at)).setAttribute('NORMAL', array(normals)).setMaterial(material);
  head.addChild(doc.createNode('eyes').setMesh(doc.createMesh('eyes').addPrimitive(prim)));
}

function addShards(doc, pieces) {
  const whole = doc.getRoot().listNodes().find((node) => node.getSkin() && node.getMesh());
  const joints = whole.getSkin().listJoints();
  const up = parents(doc);
  const roots = new Map(pieces.map((piece, index) => [piece.root, index]));
  const pieceOf = joints.map((joint) => {
    let node = joint;
    while (node && !roots.has(node.getName())) node = up.get(node);
    return node ? roots.get(node.getName()) : 0;
  });
  const buffer = doc.getRoot().listBuffers()[0];
  const mesh = doc.createMesh('shards');
  for (const prim of whole.getMesh().listPrimitives()) {
    const index = prim.getIndices();
    const boneAt = prim.getAttribute('JOINTS_0');
    const weightAt = prim.getAttribute('WEIGHTS_0');
    const picked = new Map();
    const from = [];
    const bones = [];
    const weights = [];
    const faces = [];
    for (let i = 0; i < index.getCount(); i += 3) {
      const corners = [0, 1, 2].map((step) => index.getScalar(i + step));
      const share = joints.map(() => 0);
      for (const corner of corners) {
        const own = weightAt.getElement(corner, []);
        boneAt.getElement(corner, []).forEach((bone, k) => { share[bone] += own[k]; });
      }
      const total = pieces.map((piece, at) => share.reduce((sum, value, bone) => sum + (pieceOf[bone] === at ? value : 0), 0));
      const piece = total.indexOf(Math.max(...total));
      const main = share.reduce((best, value, bone) => (pieceOf[bone] === piece && (best < 0 || value > share[best]) ? bone : best), -1);
      for (const corner of corners) {
        const key = `${corner}:${piece}`;
        if (!picked.has(key)) {
          const ids = boneAt.getElement(corner, []);
          const kept = weightAt.getElement(corner, []).map((value, k) => (pieceOf[ids[k]] === piece ? value : 0));
          const sum = kept.reduce((a, b) => a + b, 0);
          picked.set(key, from.length);
          from.push(corner);
          bones.push(...(sum > 0.01 ? ids : [main, 0, 0, 0]));
          weights.push(...(sum > 0.01 ? kept.map((value) => value / sum) : [1, 0, 0, 0]));
        }
        faces.push(picked.get(key));
      }
    }
    const shard = doc.createPrimitive().setMaterial(prim.getMaterial())
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(faces)).setBuffer(buffer))
      .setAttribute('JOINTS_0', doc.createAccessor().setType('VEC4').setArray(new Uint8Array(bones)).setBuffer(buffer))
      .setAttribute('WEIGHTS_0', doc.createAccessor().setType('VEC4').setArray(new Float32Array(weights)).setBuffer(buffer));
    for (const name of ['POSITION', 'NORMAL', 'TEXCOORD_0']) {
      const source = prim.getAttribute(name);
      const list = from.flatMap((corner) => source.getElement(corner, []));
      shard.setAttribute(name, doc.createAccessor().setType(source.getType()).setArray(new Float32Array(list)).setBuffer(buffer));
    }
    if (from.length > 65535) throw new Error('kusy kostry mají moc vrcholů');
    mesh.addPrimitive(shard);
  }
  const parent = up.get(whole);
  const node = doc.createNode('shards').setMesh(mesh).setSkin(whole.getSkin()).setTranslation(whole.getTranslation()).setRotation(whole.getRotation()).setScale(whole.getScale());
  if (parent) parent.addChild(node);
  else doc.getRoot().listScenes()[0].addChild(node);
}

async function clipsOnSkeleton(moves) {
  const doc = await io.read(moves.skeleton);
  copyClips(doc, await io.read(moves.from), moves.clips, moves.from);
  return doc;
}

async function adoptRig(doc, file) {
  const source = await io.read(file);
  const rest = new Map(source.getRoot().listNodes().map((node) => [node.getName(), node]));
  const skin = doc.getRoot().listSkins()[0];
  const joints = skin.listJoints();
  const before = joints.map((joint) => joint.getWorldMatrix());
  for (const joint of joints) {
    const from = rest.get(joint.getName());
    if (from) joint.setTranslation(from.getTranslation()).setRotation(from.getRotation()).setScale(from.getScale());
  }
  const shift = [12, 13, 14].map((i) => joints[0].getWorldMatrix()[i] - before[0][i]);
  joints.forEach((joint, index) => {
    const after = joint.getWorldMatrix();
    const moved = after.some((value, i) => Math.abs(value - before[index][i] - (i >= 12 && i < 15 ? shift[i - 12] : 0)) > 1e-4);
    if (moved) throw new Error(`${file}: kost ${joint.getName()} se v Blenderu změnila víc než posunem celé kostry`);
  });
  const done = new Set();
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const positions = prim.getAttribute('POSITION');
      if (!positions || done.has(positions)) continue;
      done.add(positions);
      const array = positions.getArray();
      for (let i = 0; i < array.length; i += 3) for (let k = 0; k < 3; k++) array[i + k] += shift[k];
      positions.setArray(array);
    }
  }
  const scene = doc.getRoot().listScenes()[0];
  for (const node of doc.getRoot().listNodes()) {
    if (!node.getMesh() || !node.getSkin()) continue;
    const parent = node.getParentNode();
    if (parent) parent.removeChild(node);
    scene.addChild(node.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]));
  }
  const binds = skin.getInverseBindMatrices();
  const matrices = binds.getArray();
  for (let m = 0; m < matrices.length; m += 16) {
    for (let row = 0; row < 3; row++) {
      matrices[m + 12 + row] -= matrices[m + row] * shift[0] + matrices[m + 4 + row] * shift[1] + matrices[m + 8 + row] * shift[2];
    }
  }
  binds.setArray(matrices);
  copyClips(doc, source, source.getRoot().listAnimations().map((animation) => animation.getName()), file);
}

function copyClips(doc, source, names, file) {
  const nodes = new Map(doc.getRoot().listNodes().map((node) => [node.getName(), node]));
  const buffer = doc.getRoot().listBuffers()[0];
  const copy = (accessor) => doc.createAccessor().setType(accessor.getType()).setArray(accessor.getArray().slice()).setBuffer(buffer);
  for (const name of names) {
    const from = source.getRoot().listAnimations().find((animation) => animation.getName() === name);
    if (!from) throw new Error(`${file}: chybí animace ${name}`);
    const clip = doc.createAnimation(name);
    for (const channel of from.listChannels()) {
      const node = channel.getTargetNode() && nodes.get(channel.getTargetNode().getName());
      if (!node) continue;
      const original = channel.getSampler();
      const sampler = doc.createAnimationSampler().setInterpolation(original.getInterpolation())
        .setInput(copy(original.getInput())).setOutput(copy(original.getOutput()));
      clip.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(channel.getTargetPath()).setSampler(sampler));
    }
  }
}

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const only = process.argv[2];

for (const [kind, creature] of Object.entries(CREATURES)) {
  if (only && only !== kind) continue;
  const doc = await io.read(creature.source);
  if (creature.rigFrom) await adoptRig(doc, creature.rigFrom);
  for (const moves of creature.borrow || []) {
    const donor = moves.skeleton ? await clipsOnSkeleton(moves) : await io.read(moves.from);
    if (moves.bones) adoptJointNames(donor, moves.bones);
    for (const clip of moves.clips) retargetClip(doc, donor, clip, moves.from);
  }
  for (const cut of creature.cuts || []) cutClip(doc, cut);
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
  for (const lean of creature.lean || []) leanClip(doc, lean);
  for (const plant of creature.plant || []) plantClip(doc, plant);
  for (const prop of creature.attach || []) await attachProp(doc, prop);
  if (creature.shards) addShards(doc, creature.shards);
  if (creature.eyes) addEyes(doc, creature.eyes);
  if (creature.skinTint) await tintSkin(doc, creature.skinTint);
  if (creature.matte) for (const material of doc.getRoot().listMaterials()) {
    material.setMetallicFactor(0).setRoughnessFactor(creature.matte).setMetallicRoughnessTexture(null);
  }
  const moving = doc.getRoot().listAnimations().length > 0;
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
    `Model${moving ? ' a animace' : ''} ${creature.credit} — zdroj: Meshy AI (${path.basename(creature.source)}), upraveno pro tento projekt.\n`
      + 'Licence: podle licence účtu Meshy, na kterém byl model vytvořen.\n'
      + `Upraveno: textura zmenšená na ${creature.textureSize} px (WebP)${moving ? ', z animací odebrané stopy beze změny' : ''}${creature.matte ? ', kovový lesk nahrazený matným' : ''}${creature.dropAnimations ? ', vyřazené nepoužité animace' : ''}${creature.skinTint ? ', kůže přebarvená do zelena' : ''}${creature.borrow ? `, převzaté pohyby z ${creature.borrow.map((moves) => path.basename(moves.from)).join(' a ')}` : ''}.\n`,
  );
  const root = (await io.read(target)).getRoot();
  const skins = root.listSkins().map((skin) => skin.listJoints().length);
  const clips = root.listAnimations().map((animation) => animation.getName());
  console.log(`hotovo: ${target} | kosti ${skins.join(', ')} | ${(fs.statSync(target).size / 1024).toFixed(0)} kB`);
  console.log(`animace: ${clips.join(', ')}`);
}
