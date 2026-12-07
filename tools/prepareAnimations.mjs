// Skládá knihovnu animací lidských postav z exportů Meshy: z každého zdroje vezme jen vyjmenované pohyby,
// kostem dá jména kostry trosečníka a uloží je po tématech bez těla a textur. Model trosečníka uloží bez animací.
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune } from '@gltf-transform/functions';

const SOURCE_DIR = '_sources/castaway';
const MODEL_SOURCE = `${SOURCE_DIR}/castaway.glb`;
const MODEL_TARGET = 'public/assets/characters/castaway/castaway.glb';
const LIBRARY_DIR = 'public/assets/animations/humanoid';

const LIBRARY = {
  move: [
    ['castaway.glb', ['Idle_11', 'Walking', 'Running']],
    ['castaway_crouch.glb', ['Cautious_Crouch_Walk_Forward_inplace', 'CrouchLookAroundBow']],
    ['castaway_2026-12-07.glb', ['Idle_Turn_Left', 'Idle_Turn_Right', 'Walk_Turn_Left', 'Walk_Turn_Right', 'Run_Sharp_Turn_Right', 'Run_to_Walk_Transition_inplace']],
  ],
  combat: [
    ['castaway.glb', ['Attack', 'Boxing_Guard_Prep_Straight_Punch', 'Boxing_Guard_Right_Straight_Kick', 'Charged_Slash', 'Combat_Stance', 'Face_Punch_Reaction', 'Heavy_Hammer_Swing', 'Left_Slash', 'Right_Hand_Sword_Slash', 'Shot_in_the_Back_and_Fall', 'dying_backwards']],
    ['castaway_combat.glb', ['Axe_Spin_Attack', 'Axe_Stance', 'Charged_Axe_Chop', 'Hit_Reaction_1', 'Roll_Dodge_1', 'Roll_Dodge_2', 'Stand_Dodge', 'Sword_Parry', 'Thrust_Slash', 'Triple_Combo_Attack']],
    ['castaway_double.glb', ['Double_Combo_Attack']],
  ],
  everyday: [
    ['castaway.glb', ['Collect_Object', 'Stand_Up1', 'Stand_and_Drink']],
    ['castaway_drink.glb', ['Scoop_Water']],
  ],
  sit: [
    ['castaway_2026-12-07.glb', ['Chair_Sit_Idle_M']],
  ],
  bow: [
    ['castaway_2026-12-07.glb', ['Archery_Aim_with_Lateral_Scan', 'Archery_Shot_1', 'Hit_Reaction_with_Bow', 'Walk_Forward_with_Bow_Aimed', 'Walk_Backward_with_Bow_Aimed', 'Walk_Backward_with_Bow_inplace']],
  ],
};

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

function jointNames(doc) {
  const skin = doc.getRoot().listSkins()[0];
  if (!skin) throw new Error('soubor nemá kostru');
  return skin.listJoints().map((joint) => joint.getName());
}

function disposeAnimation(animation) {
  const accessors = new Set();
  for (const sampler of animation.listSamplers()) {
    accessors.add(sampler.getInput());
    accessors.add(sampler.getOutput());
  }
  for (const channel of animation.listChannels()) channel.dispose();
  for (const sampler of animation.listSamplers()) sampler.dispose();
  animation.dispose();
  for (const accessor of accessors) {
    if (accessor && accessor.listParents().every((parent) => parent.propertyType === PropertyType.ROOT)) accessor.dispose();
  }
}

function stripBody(doc) {
  const root = doc.getRoot();
  for (const node of root.listNodes()) {
    if (!node.getMesh()) continue;
    node.setMesh(null).setSkin(null);
    if (!node.listChildren().length) node.dispose();
  }
  for (const mesh of root.listMeshes()) mesh.dispose();
  for (const skin of root.listSkins()) skin.dispose();
  for (const material of root.listMaterials()) material.dispose();
  for (const texture of root.listTextures()) texture.dispose();
  for (const extension of root.listExtensionsUsed()) extension.dispose();
}

async function readSource(file, reference) {
  const doc = await io.read(path.join(SOURCE_DIR, file));
  const names = jointNames(doc);
  const known = new Set(reference);
  if (!names.every((name) => known.has(name))) {
    if (names.length !== reference.length) throw new Error(`${file}: kostra se neshoduje s trosečníkem (${names.length} kostí místo ${reference.length})`);
    doc.getRoot().listSkins()[0].listJoints().forEach((joint, index) => joint.setName(reference[index]));
  }
  return doc;
}

function copyAccessor(target, buffer, accessor) {
  return target.createAccessor(accessor.getName())
    .setType(accessor.getType())
    .setArray(accessor.getArray().slice())
    .setNormalized(accessor.getNormalized())
    .setBuffer(buffer);
}

function copyClip(target, source, clip, file) {
  const from = source.getRoot().listAnimations().find((animation) => animation.getName() === clip);
  if (!from) throw new Error(`${file}: chybí animace ${clip}`);
  const nodes = new Map(target.getRoot().listNodes().map((node) => [node.getName(), node]));
  const buffer = target.getRoot().listBuffers()[0];
  const animation = target.createAnimation(clip);
  const samplers = new Map();
  let skipped = 0;
  for (const channel of from.listChannels()) {
    const node = channel.getTargetNode() && nodes.get(channel.getTargetNode().getName());
    if (!node) {
      skipped += 1;
      continue;
    }
    const original = channel.getSampler();
    if (!samplers.has(original)) {
      const sampler = target.createAnimationSampler()
        .setInterpolation(original.getInterpolation())
        .setInput(copyAccessor(target, buffer, original.getInput()))
        .setOutput(copyAccessor(target, buffer, original.getOutput()));
      animation.addSampler(sampler);
      samplers.set(original, sampler);
    }
    animation.addChannel(target.createAnimationChannel()
      .setTargetNode(node)
      .setTargetPath(channel.getTargetPath())
      .setSampler(samplers.get(original)));
  }
  if (skipped) console.warn(`  ${clip}: vynecháno ${skipped} stop mimo kostru`);
}

async function bareSkeleton() {
  const doc = await io.read(MODEL_SOURCE);
  for (const animation of doc.getRoot().listAnimations()) disposeAnimation(animation);
  stripBody(doc);
  return doc;
}

const reference = jointNames(await io.read(MODEL_SOURCE));
const sources = new Map();
const seen = new Map();
fs.mkdirSync(LIBRARY_DIR, { recursive: true });

for (const [theme, parts] of Object.entries(LIBRARY)) {
  const doc = await bareSkeleton();
  for (const [file, clips] of parts) {
    if (!sources.has(file)) sources.set(file, await readSource(file, reference));
    for (const clip of clips) {
      if (seen.has(clip)) throw new Error(`animace ${clip} je v knihovně dvakrát (${seen.get(clip)} a ${theme})`);
      seen.set(clip, theme);
      copyClip(doc, sources.get(file), clip, file);
    }
  }
  await doc.transform(dedup({ propertyTypes: [PropertyType.ACCESSOR] }), prune({ keepLeaves: true }));
  const target = path.join(LIBRARY_DIR, `${theme}.glb`);
  await io.write(target, doc);
  const names = doc.getRoot().listAnimations().map((animation) => animation.getName()).join(', ');
  console.log(`hotovo: ${target} | ${(fs.statSync(target).size / 1024).toFixed(0)} kB | ${names}`);
}

const model = await io.read(MODEL_SOURCE);
for (const animation of model.getRoot().listAnimations()) disposeAnimation(animation);
await model.transform(prune({ propertyTypes: [PropertyType.ACCESSOR], keepLeaves: true, keepAttributes: true, keepIndices: true }));
await io.write(MODEL_TARGET, model);
console.log(`hotovo: ${MODEL_TARGET} | ${(fs.statSync(MODEL_TARGET).size / 1024).toFixed(0)} kB | bez animací`);
