// Skládá knihovnu animací lidských postav z exportů Meshy: z každého zdroje vezme jen vyjmenované pohyby,
// kostem dá jména kostry trosečníka a uloží je po tématech bez těla a textur. Model trosečníka uloží bez animací.
// Pohyby jiné postavy z Meshy (`retarget`) převede přes klidovou pózu, protože osy jejích kostí jsou natočené jinak.
// Se jmény témat v příkazu (`node tools/prepareAnimations.mjs craft`) sestaví jen ta. Chybí-li zdroj v _sources, vezme pohyby
// z hotového souboru tématu ve hře (už mají kostru trosečníka) a kostru z modelu ve hře.
// Pohyb jde při převzetí přejmenovat (`['Collect_Object', 'Loot_Kneel']`), když se jméno tluče s jiným v knihovně.
// `COMPOSED` složí nový pohyb z horní půlky jednoho a dolní půlky (boky a nohy, držené v jedné chvíli) jiného: vaření vkleče.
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
    ['castaway.glb', ['Attack', 'Boxing_Guard_Prep_Straight_Punch', 'Boxing_Guard_Right_Straight_Kick', 'Combat_Stance', 'Face_Punch_Reaction', 'Heavy_Hammer_Swing', 'Right_Hand_Sword_Slash', 'Shot_in_the_Back_and_Fall', 'dying_backwards']],
    ['castaway_combat.glb', ['Axe_Spin_Attack', 'Hit_Reaction_1', 'Roll_Dodge_2', 'Stand_Dodge', 'Thrust_Slash', 'Triple_Combo_Attack']],
    ['castaway_double.glb', ['Double_Combo_Attack']],
    ['_sources/Meshy_AI_CASTAWAY_20261102_animate (2).glb', ['Skill_03']],
  ],
  everyday: [
    ['castaway.glb', ['Collect_Object', 'Stand_Up1', 'Stand_and_Drink']],
    ['castaway_drink.glb', ['Scoop_Water']],
  ],
  sit: [
    ['castaway_2026-12-07.glb', ['Chair_Sit_Idle_M']],
    ['castaway_2026-12-07b.glb', ['Stand_to_Sit_Transition_M', 'Sit_to_Stand_Transition_M']],
  ],
  talk: [
    ['public/assets/creatures/pirate_hermit/pirate_hermit.glb', ['Talk_with_Hands_Open', 'Talk_with_Right_Hand_Open'], { retarget: true }],
  ],
  craft: [
    ['_sources/Meshy_AI_CASTAWAY_20261102_animate (1).glb', ['Outdoor_crafting', 'Working_Workbench', 'Cooking_on_campfire']],
  ],
  magic: [
    ['_sources/Meshy_AI_CASTAWAY_20261102_animate (2).glb', ['Read_Magic_Scroll']],
  ],
  loot: [
    ['_sources/Meshy_AI_CASTAWAY_20261102_animate (2).glb', [['Collect_Object', 'Loot_Kneel']]],
  ],
  bow: [
    ['castaway_2026-12-07.glb', ['Archery_Aim_with_Lateral_Scan', 'Archery_Shot_1', 'Hit_Reaction_with_Bow', 'Walk_Forward_with_Bow_Aimed', 'Walk_Backward_with_Bow_Aimed', 'Walk_Backward_with_Bow_inplace']],
    ['_sources/Meshy_AI_CASTAWAY_20261102_animate (2).glb', ['Draw_and_Shoot_from_Back', 'Draw_and_Shoot_from_Back_2']],
  ],
};

const COMPOSED = {
  craft: [
    { name: 'Cooking_kneel', upper: 'Cooking_on_campfire', lower: ['everyday', 'Scoop_Water', 2.4], dropUpper: true },
  ],
};

const LOWER_BODY = ['Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'LeftToe_end', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase', 'RightToe_end'];

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

const RETARGET_FPS = 30;

function quatMul(a, b) {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
}

function quatInv(a) {
  return [-a[0], -a[1], -a[2], a[3]];
}

function quatSlerp(a, b, t) {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const end = dot < 0 ? b.map((value) => -value) : b;
  dot = Math.abs(dot);
  if (dot > 0.9995) {
    const mixed = a.map((value, index) => value + (end[index] - value) * t);
    const length = Math.hypot(...mixed);
    return mixed.map((value) => value / length);
  }
  const angle = Math.acos(dot);
  const sin = Math.sin(angle);
  const wa = Math.sin((1 - t) * angle) / sin;
  const wb = Math.sin(t * angle) / sin;
  return a.map((value, index) => value * wa + end[index] * wb);
}

function sampleAt(sampler, time) {
  const times = sampler.getInput().getArray();
  const values = sampler.getOutput().getArray();
  const size = sampler.getOutput().getElementSize();
  const read = (index) => Array.from(values.slice(index * size, index * size + size));
  if (time <= times[0]) return read(0);
  const last = times.length - 1;
  if (time >= times[last]) return read(last);
  let index = 0;
  while (times[index + 1] < time) index += 1;
  const share = (time - times[index]) / (times[index + 1] - times[index]);
  const a = read(index);
  const b = read(index + 1);
  if (size === 4) return quatSlerp(a, b, share);
  return a.map((value, item) => value + (b[item] - value) * share);
}

function skeletonOf(doc, names) {
  const nodes = doc.getRoot().listNodes();
  const parent = new Map();
  for (const node of nodes) for (const child of node.listChildren()) parent.set(child, node);
  const wanted = new Set(names);
  const byName = new Map(nodes.filter((node) => wanted.has(node.getName())).map((node) => [node.getName(), node]));
  const restWorld = new Map();
  const worldOf = (node) => {
    if (!node) return [0, 0, 0, 1];
    if (!restWorld.has(node)) restWorld.set(node, quatMul(worldOf(parent.get(node)), node.getRotation()));
    return restWorld.get(node);
  };
  for (const joint of byName.values()) worldOf(joint);
  return { parent, byName, restWorld: (node) => worldOf(node) };
}

function retargetClip(target, source, clip, file, name = clip) {
  const from = source.getRoot().listAnimations().find((animation) => animation.getName() === clip);
  if (!from) throw new Error(`${file}: chybí animace ${clip}`);
  const src = skeletonOf(source, jointNames(source));
  const dst = skeletonOf(target, reference);
  const tracks = new Map();
  let duration = 0;
  for (const channel of from.listChannels()) {
    const node = channel.getTargetNode();
    if (!node) continue;
    tracks.set(`${node.getName()}|${channel.getTargetPath()}`, channel.getSampler());
    const input = channel.getSampler().getInput().getArray();
    duration = Math.max(duration, input[input.length - 1]);
  }
  const count = Math.max(2, Math.round(duration * RETARGET_FPS) + 1);
  const times = Array.from({ length: count }, (_, index) => Math.min(duration, index / RETARGET_FPS));
  const srcHips = src.byName.get('Hips');
  const dstHips = dst.byName.get('Hips');
  const scale = dstHips.getTranslation()[1] / srcHips.getTranslation()[1];
  const joints = [...dst.byName.values()];
  const rotations = new Map(joints.map((joint) => [joint, []]));
  const hipsPath = [];
  for (const time of times) {
    const srcWorld = new Map();
    const srcWorldOf = (node) => {
      if (!node || !src.byName.has(node.getName()) || src.byName.get(node.getName()) !== node) return node ? src.restWorld(node) : [0, 0, 0, 1];
      if (!srcWorld.has(node)) {
        const track = tracks.get(`${node.getName()}|rotation`);
        srcWorld.set(node, quatMul(srcWorldOf(src.parent.get(node)), track ? sampleAt(track, time) : node.getRotation()));
      }
      return srcWorld.get(node);
    };
    const dstWorld = new Map();
    const dstWorldOf = (node) => {
      if (!node || dst.byName.get(node.getName()) !== node) return node ? dst.restWorld(node) : [0, 0, 0, 1];
      if (!dstWorld.has(node)) {
        const twin = src.byName.get(node.getName());
        dstWorld.set(node, twin
          ? quatMul(quatMul(srcWorldOf(twin), quatInv(src.restWorld(twin))), dst.restWorld(node))
          : quatMul(dstWorldOf(dst.parent.get(node)), node.getRotation()));
      }
      return dstWorld.get(node);
    };
    for (const joint of joints) rotations.get(joint).push(...quatMul(quatInv(dstWorldOf(dst.parent.get(joint))), dstWorldOf(joint)));
    const move = tracks.get('Hips|translation');
    const at = move ? sampleAt(move, time) : srcHips.getTranslation();
    const rest = srcHips.getTranslation();
    const own = dstHips.getTranslation();
    hipsPath.push(...own.map((value, index) => value + (at[index] - rest[index]) * scale));
  }
  const buffer = target.getRoot().listBuffers()[0];
  const input = target.createAccessor().setType('SCALAR').setArray(new Float32Array(times)).setBuffer(buffer);
  const animation = target.createAnimation(name);
  const add = (node, pathName, type, values) => {
    const output = target.createAccessor().setType(type).setArray(new Float32Array(values)).setBuffer(buffer);
    const sampler = target.createAnimationSampler().setInterpolation('LINEAR').setInput(input).setOutput(output);
    animation.addSampler(sampler);
    animation.addChannel(target.createAnimationChannel().setTargetNode(node).setTargetPath(pathName).setSampler(sampler));
  };
  for (const joint of joints) add(joint, 'rotation', 'VEC4', rotations.get(joint));
  add(dstHips, 'translation', 'VEC3', hipsPath);
}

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
  const doc = await io.read(sourcePath(file));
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

function copyClip(target, source, clip, file, name = clip) {
  const from = source.getRoot().listAnimations().find((animation) => animation.getName() === clip);
  if (!from) throw new Error(`${file}: chybí animace ${clip}`);
  const nodes = new Map(target.getRoot().listNodes().map((node) => [node.getName(), node]));
  const buffer = target.getRoot().listBuffers()[0];
  const animation = target.createAnimation(name);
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

const only = process.argv.slice(2);
const skeletonSource = fs.existsSync(MODEL_SOURCE) ? MODEL_SOURCE : MODEL_TARGET;
if (only.length && only.some((theme) => !LIBRARY[theme])) throw new Error(`neznámé téma: ${only.filter((theme) => !LIBRARY[theme]).join(', ')}`);

function clipNames(entry) {
  return Array.isArray(entry) ? entry : [entry, entry];
}

function sourcePath(file) {
  return file.includes('/') ? file : path.join(SOURCE_DIR, file);
}

function composeClip(target, recipe, lowerDoc) {
  const root = target.getRoot();
  const upper = root.listAnimations().find((animation) => animation.getName() === recipe.upper);
  const [, lowerName, at] = recipe.lower;
  const lower = lowerDoc.getRoot().listAnimations().find((animation) => animation.getName() === lowerName);
  if (!upper || !lower) throw new Error(`${recipe.name}: chybí ${upper ? lowerName : recipe.upper}`);
  const nodes = new Map(root.listNodes().map((node) => [node.getName(), node]));
  const buffer = root.listBuffers()[0];
  const animation = target.createAnimation(recipe.name);
  let start = Infinity;
  let end = -Infinity;
  for (const channel of upper.listChannels()) {
    const input = channel.getSampler().getInput().getArray();
    start = Math.min(start, input[0]);
    end = Math.max(end, input[input.length - 1]);
    if (LOWER_BODY.includes(channel.getTargetNode().getName())) continue;
    const original = channel.getSampler();
    const sampler = target.createAnimationSampler()
      .setInterpolation(original.getInterpolation())
      .setInput(copyAccessor(target, buffer, original.getInput()))
      .setOutput(copyAccessor(target, buffer, original.getOutput()));
    animation.addSampler(sampler);
    animation.addChannel(target.createAnimationChannel().setTargetNode(channel.getTargetNode()).setTargetPath(channel.getTargetPath()).setSampler(sampler));
  }
  for (const channel of lower.listChannels()) {
    const node = nodes.get(channel.getTargetNode().getName());
    if (!node || !LOWER_BODY.includes(node.getName())) continue;
    const value = sampleAt(channel.getSampler(), at);
    if (channel.getTargetPath() === 'rotation') {
      const length = Math.hypot(...value);
      for (let index = 0; index < value.length; index += 1) value[index] /= length;
    }
    const type = value.length === 4 ? 'VEC4' : 'VEC3';
    const sampler = target.createAnimationSampler()
      .setInterpolation('LINEAR')
      .setInput(target.createAccessor().setType('SCALAR').setArray(new Float32Array([start, end])).setBuffer(buffer))
      .setOutput(target.createAccessor().setType(type).setArray(new Float32Array([...value, ...value])).setBuffer(buffer));
    animation.addSampler(sampler);
    animation.addChannel(target.createAnimationChannel().setTargetNode(node).setTargetPath(channel.getTargetPath()).setSampler(sampler));
  }
  if (recipe.dropUpper) disposeAnimation(upper);
}

async function bareSkeleton() {
  const doc = await io.read(skeletonSource);
  for (const animation of doc.getRoot().listAnimations()) disposeAnimation(animation);
  stripBody(doc);
  return doc;
}

const reference = jointNames(await io.read(skeletonSource));
const sources = new Map();
const seen = new Map();
fs.mkdirSync(LIBRARY_DIR, { recursive: true });

for (const [theme, parts] of Object.entries(LIBRARY)) {
  if (only.length && !only.includes(theme)) {
    for (const [, clips] of parts) for (const clip of clips) seen.set(clipNames(clip)[1], theme);
    continue;
  }
  const built = `${LIBRARY_DIR}/${theme}.glb`;
  const doc = await bareSkeleton();
  for (const [wanted, clips, how = {}] of parts) {
    const missing = !fs.existsSync(sourcePath(wanted));
    if (missing && !fs.existsSync(built)) throw new Error(`chybí ${sourcePath(wanted)} i hotový ${built}`);
    const file = missing ? built : wanted;
    if (missing) console.log(`  ${wanted} chybí, pohyby ${clips.join(', ')} beru z ${built}`);
    if (!sources.has(file)) sources.set(file, missing ? await io.read(file) : await readSource(file, reference));
    for (const entry of clips) {
      const [original, name] = clipNames(entry);
      const clip = missing ? name : original;
      if (seen.has(name)) throw new Error(`animace ${name} je v knihovně dvakrát (${seen.get(name)} a ${theme})`);
      seen.set(name, theme);
      if (how.retarget && !missing) retargetClip(doc, sources.get(file), clip, file, name);
      else copyClip(doc, sources.get(file), clip, file, name);
    }
  }
  for (const recipe of COMPOSED[theme] || []) {
    const [lowerTheme, lowerClip] = recipe.lower;
    if (LIBRARY[lowerTheme] && !seen.has(lowerClip)) throw new Error(`${recipe.name}: ${lowerClip} není v knihovně`);
    composeClip(doc, recipe, await io.read(`${LIBRARY_DIR}/${lowerTheme}.glb`));
  }
  await doc.transform(dedup({ propertyTypes: [PropertyType.ACCESSOR] }), prune({ keepLeaves: true }));
  await io.write(built, doc);
  const names = doc.getRoot().listAnimations().map((animation) => animation.getName()).join(', ');
  console.log(`hotovo: ${built} | ${(fs.statSync(built).size / 1024).toFixed(0)} kB | ${names}`);
}

if (only.length) process.exit(0);
if (!fs.existsSync(MODEL_SOURCE)) {
  console.log(`model trosečníka nechávám beze změny (chybí ${MODEL_SOURCE})`);
  process.exit(0);
}
const model = await io.read(MODEL_SOURCE);
for (const animation of model.getRoot().listAnimations()) disposeAnimation(animation);
await model.transform(prune({ propertyTypes: [PropertyType.ACCESSOR], keepLeaves: true, keepAttributes: true, keepIndices: true }));
await io.write(MODEL_TARGET, model);
console.log(`hotovo: ${MODEL_TARGET} | ${(fs.statSync(MODEL_TARGET).size / 1024).toFixed(0)} kB | bez animací`);
