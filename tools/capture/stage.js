// Fotoateliér tvorů a postavy: prázdná scéna jen s jedním tvorem (nebo postavou) a rovnou zemí, bez zbytku hry.
// Otevírá ho tools/capture.cjs v neviditelném prohlížeči; tvora hýbe stejnou animací jako hra
// a ke každému snímku změří, kde je nejnižší bod těla vůči zemi.
import '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Materials/PBR/pbrMaterial';
import '@babylonjs/core/Materials/Textures/texture';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { Ray } from '@babylonjs/core/Culling/ray';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { loadContainer, instantiateModel } from '../../src/utils/assetLoader.js';
import { decorationTemplate } from '../../src/utils/decoTemplate.js';
import { getDecoration } from '../../src/data/catalogs/decorations.js';
import {
  getCreatureType, getCreatureTier, creatureLength, creatureScale, creatureBounds,
} from '../../src/data/catalogs/creatures/index.js';
import { runPlayer } from './stagePlayer.js';
import FootprintSystem from '../../src/systems/creatures/footprintSystem.js';
import { FOOT_PLANT_RATIO, footTrack, trackFoot } from '../../src/utils/footContact.js';

const TICK = 1 / 120;
const FRONT_SHARE = 0.25;
const VIEWS = {
  side: { alpha: 0, beta: Math.PI / 2 },
  side2: { alpha: Math.PI, beta: Math.PI / 2 },
  front: { alpha: Math.PI / 2, beta: Math.PI / 2 },
  back: { alpha: -Math.PI / 2, beta: Math.PI / 2 },
  diag: { alpha: Math.PI / 4, beta: Math.PI / 3 },
  top: { alpha: 0, beta: 0.01 },
  portrait: { alpha: Math.PI / 3, beta: 1.2 },
};
const PORTRAIT_CLEAR = new Color4(0, 0, 0, 0);
const TRACKS_START = -1.6;
const SAND = new Color3(0.42, 0.36, 0.26);

const canvas = document.getElementById('stage');
const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
const scene = new Scene(engine);
scene.clearColor = new Color4(0.55, 0.6, 0.65, 1);
const sky = new HemisphericLight('sky', new Vector3(0, 1, 0), scene);
sky.intensity = 0.9;
sky.groundColor = new Color3(0.35, 0.33, 0.3);
const sun = new DirectionalLight('sun', new Vector3(-0.4, -1, 0.3), scene);
sun.intensity = 1.4;
const camera = new ArcRotateCamera('camera', 0, Math.PI / 2, 20, Vector3.Zero(), scene);
camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
camera.minZ = 0.1;
camera.maxZ = 100;
const ground = CreateGround('ground', { width: 8, height: 8 }, scene);
const groundMaterial = new StandardMaterial('groundMat', scene);
groundMaterial.diffuseColor = new Color3(0.24, 0.22, 0.18);
groundMaterial.specularColor = new Color3(0, 0, 0);
ground.material = groundMaterial;

function placeModel(type, tier, container, held = {}) {
  const instance = container.instantiateModelsToScene((name) => name, false);
  const solid = [];
  for (const node of instance.rootNodes) {
    if (node.getChildMeshes) solid.push(...node.getChildMeshes().filter((mesh) => mesh.getTotalVertices() > 0));
  }
  const root = instance.rootNodes.find((node) => node.getChildMeshes().length) || instance.rootNodes[0];
  const bounds = creatureBounds(type, root);
  const spanZ = Math.max(0.001, bounds.max.z - bounds.min.z);
  const scale = (creatureLength(type) / spanZ) * creatureScale(type, tier);
  const holder = new TransformNode('holder', scene);
  root.parent = holder;
  root.scaling.set(scale, scale, scale);
  const groundOffset = Number.isFinite(type.groundOffset) ? type.groundOffset : 0;
  root.position.set(
    -((bounds.min.x + bounds.max.x) / 2) * scale,
    -(bounds.min.y + groundOffset) * scale,
    -((bounds.min.z + bounds.max.z) / 2) * scale,
  );
  const heldNodes = {};
  for (const [name, heldContainer] of Object.entries(held)) {
    const node = heldContainer.instantiateModelsToScene((part) => part, false).rootNodes[0];
    if (!node) continue;
    node.parent = holder;
    heldNodes[name] = node;
  }
  const skeleton = instance.skeletons && instance.skeletons[0] ? instance.skeletons[0] : null;
  const rig = type.rig ? type.rig.build(solid[0], skeleton, instance.animationGroups, heldNodes) : null;
  holder.rotation.y = type.yawOffset || 0;
  return {
    holder,
    body: solid.reduce((best, mesh) => (mesh.getTotalVertices() > best.getTotalVertices() ? mesh : best)),
    rig,
    skeleton,
    height: (bounds.max.y - bounds.min.y) * scale,
    length: spanZ * scale,
  };
}

function lowestPoints(mesh, frontFrom) {
  const data = mesh.getPositionData(true, true);
  if (!data) return { all: null, front: null };
  const world = mesh.getWorldMatrix();
  const point = new Vector3();
  let all = null;
  let front = null;
  for (let index = 0; index < data.length; index += 3) {
    Vector3.TransformCoordinatesFromFloatsToRef(data[index], data[index + 1], data[index + 2], world, point);
    if (!all || point.y < all.y) all = point.clone();
    if (point.z > frontFrom && (!front || point.y < front.y)) front = point.clone();
  }
  return { all, front };
}

function rounded(value, digits) {
  return Number.isFinite(value) ? Number(value.toFixed(digits)) : null;
}

function timeline(type, rig, options) {
  const scenario = options.scene;
  const idle = { mode: 'idle', moving: false, engaged: false };
  if (scenario === 'walk' || scenario === 'tracks') {
    const speed = type.walkSpeed * 0.6;
    return { speed, seconds: options.seconds || (scenario === 'tracks' ? 3 : 1.2), info: () => ({ mode: 'roam', moving: true, moved: speed * TICK }) };
  }
  if (scenario === 'attack') {
    const kind = options.attack || (type.ranged && !type.biteRange ? 'shot' : null);
    const ranged = kind === 'shot' ? type.ranged : null;
    const melee = !ranged && Array.isArray(type.meleeAttacks) && Number.isInteger(Number(options.index)) ? type.meleeAttacks[Number(options.index)] : null;
    const windup = ranged ? ranged.windup : melee ? melee.windup : type.biteWindup || 0.35;
    const recover = ranged ? ranged.recover : melee ? melee.recover : type.biteRecover || 0.5;
    return {
      seconds: options.seconds || windup + recover,
      info: (time) => ({ mode: time < windup ? 'windup' : 'recover', moving: false, engaged: true, attack: kind, attackIndex: melee ? Number(options.index) : null }),
      after: (time) => {
        if (kind && time < TICK * 1.5 && rig && 'attack' in rig) rig.attack = kind;
      },
    };
  }
  if (scenario === 'hunt') {
    const fight = type.fight;
    const attack = fight.attacks[Number(options.index) || 0];
    const draw = type.rig.choreLength(rig, 'draw');
    const ready = draw + (Number(options.stance) || 1);
    const window = attack.to - attack.from;
    return {
      seconds: options.seconds || ready + window + fight.settle + 0.4,
      ready,
      info: (time) => ({
        ...idle,
        armed: true,
        draw: time < draw ? { back: false, time, length: draw } : null,
        strike: time >= ready && time < ready + window + fight.settle ? { ...attack, time: time - ready, settle: fight.settle } : null,
        facing: 0,
      }),
    };
  }
  if (scenario === 'hit') {
    return { seconds: options.seconds || 0.6, info: (time) => ({ ...idle, hit: time < TICK }) };
  }
  if (scenario === 'death') {
    return { seconds: options.seconds || 3, info: () => ({ mode: 'dead', moving: false, deathIndex: Number(options.index) }) };
  }
  if (scenario === 'knock') {
    const down = type.knockdown.seconds;
    return {
      seconds: options.seconds || down + 1,
      info: (time) => ({ mode: time < down ? 'knocked' : 'chase', moving: false, engaged: true }),
    };
  }
  if (scenario === 'reload') {
    const { windup, recover, cooldown } = type.ranged;
    return {
      seconds: options.seconds || windup + cooldown + 0.3,
      info: (time) => ({ mode: time < windup ? 'windup' : time < windup + recover ? 'recover' : 'chase', moving: false, engaged: true, attack: 'shot' }),
    };
  }
  if (scenario === 'carry') {
    const fight = 2.5;
    const calm = 4;
    return {
      seconds: options.seconds || 6,
      info: (time) => (time < fight ? { mode: 'alert', moving: false, engaged: true } : time < calm ? { mode: 'chase', moving: false, engaged: true } : idle),
    };
  }
  if (scenario === 'bed') {
    const clips = rig && rig.clips ? rig.clips : {};
    const down = clips.lieDown ? clips.lieDown.duration : 0;
    const sleep = options.sleep || 1;
    const up = clips.wakeUp ? clips.wakeUp.duration : 0;
    return {
      seconds: options.seconds || down + sleep + up + 0.2,
      info: (time) => ({ mode: time < down + sleep ? 'sleep' : 'idle', moving: false, engaged: false, bed: options.top }),
    };
  }
  if (scenario === 'sit') {
    if (options.drink && rig && rig.drink) rig.sitLoops = [rig.drink.clip];
    return { seconds: options.seconds || 20, info: () => ({ ...idle, sit: true }) };
  }
  if (options.mode) {
    return { seconds: options.seconds || 3, info: () => ({ mode: options.mode, moving: false, engaged: true }) };
  }
  return { seconds: options.seconds || 3, info: () => idle };
}

function waitForPeck(type, rig) {
  if (!rig || !rig.idleAction) return 'tvor nemá klidové akce';
  const idle = { mode: 'idle', moving: false, engaged: false };
  for (let guard = 0; guard < 120000; guard += 1) {
    if (rig.idleAction.kind === 'peck' && rig.idleAction.time < TICK) return null;
    type.rig.pose(rig, TICK, idle);
  }
  return 'tvor nezačal zobat';
}

function shotTimes(rig, options, seconds) {
  if (options.scene === 'peck') {
    const taps = rig.idleAction.taps || [];
    const first = taps.length ? taps[0] : 0.5;
    const last = taps.length ? taps[taps.length - 1] : rig.idleAction.duration;
    const around = taps.flatMap((tap) => [tap, tap + 0.04, tap + 0.08]);
    return [first - 0.3, first - 0.08, ...around, last + 0.2]
      .filter((time) => time >= 0)
      .sort((a, b) => a - b)
      .map((time) => ({ time, label: taps.includes(time) ? 'ťuk' : '' }));
  }
  const count = Math.max(1, options.frames || 8);
  const from = Math.min(seconds, options.from || 0);
  return Array.from({ length: count }, (_, index) => ({ time: from + ((seconds - from) * index) / Math.max(1, count - 1), label: '' }));
}

function freshPosition(node) {
  const chain = [];
  for (let item = node; item; item = item.parent) chain.unshift(item);
  for (const item of chain) item.computeWorldMatrix(true);
  return node.getAbsolutePosition();
}

function makeTracks(type, tier, model) {
  const feet = model.rig && Array.isArray(model.rig.feet) ? model.rig.feet : [];
  const footprint = type.footprint || {};
  const scale = (Number.isFinite(footprint.scale) ? footprint.scale : 0.85) * (Number.isFinite(tier.scale) ? tier.scale : 1);
  const prints = new FootprintSystem(scene);
  const tracks = feet.map(() => footTrack());
  let count = 0;
  groundMaterial.diffuseColor = SAND;
  model.holder.position.z = TRACKS_START;
  return {
    feet: feet.length,
    get count() { return count; },
    step(speed) {
      model.holder.position.z += speed * TICK;
      feet.forEach((node, index) => {
        const spot = freshPosition(node);
        const print = trackFoot(tracks[index], { x: spot.x, z: spot.z }, TICK, speed * FOOT_PLANT_RATIO);
        if (!print) return;
        count += 1;
        prints.spawn({ x: print.x, y: 0.01, z: print.z, angle: 0, scale, kind: footprint.kind || 'turtle' });
      });
    },
  };
}

async function placeBed(key) {
  const def = getDecoration(key);
  if (!def || !def.bedding) return `postel ${key} nemá místo na lehnutí`;
  const node = instantiateModel(scene, await decorationTemplate(scene, def), 'bed');
  if (!node) return `model postele se nenačetl: ${key}`;
  node.scaling.setAll(Number.isFinite(def.scale) ? def.scale : 1);
  node.rotation.y = -def.bedding.face;
  node.computeWorldMatrix(true);
  const at = Vector3.TransformCoordinates(new Vector3(def.bedding.at[0], 0, def.bedding.at[1]), node.getWorldMatrix());
  node.position.set(-at.x, 0, -at.z);
  node.computeWorldMatrix(true);
  return node.getChildMeshes().filter((mesh) => mesh.getTotalVertices() > 0);
}

const BED_PARTS = ['LeftHand', 'RightHand', 'LeftForeArm', 'RightForeArm', 'Head', 'Spine02', 'Hips', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot'];

function bedSink(mesh, bed, skeleton) {
  const data = mesh.getPositionData(true, true);
  if (!data) return null;
  const world = mesh.getWorldMatrix();
  const bones = BED_PARTS.map((name) => {
    const bone = skeleton && skeleton.bones.find((item) => item.name === name);
    const node = bone && bone.getTransformNode ? bone.getTransformNode() : null;
    return node ? { name, at: node.getAbsolutePosition().clone() } : null;
  }).filter(Boolean);
  const point = new Vector3();
  const ray = new Ray(new Vector3(), new Vector3(0, -1, 0), 3);
  const worst = {};
  for (let index = 0; index < data.length; index += 9) {
    Vector3.TransformCoordinatesFromFloatsToRef(data[index], data[index + 1], data[index + 2], world, point);
    let near = null;
    for (const bone of bones) {
      const distance = Vector3.DistanceSquared(bone.at, point);
      if (!near || distance < near.distance) near = { name: bone.name, distance };
    }
    if (!near) continue;
    ray.origin.set(point.x, point.y + 1.5, point.z);
    let top = null;
    for (const part of bed) {
      const hit = part.intersects(ray, false);
      if (hit.hit && (top === null || hit.pickedPoint.y > top)) top = hit.pickedPoint.y;
    }
    if (top === null) continue;
    const depth = top - point.y;
    if (depth > 0.005 && depth < 0.4 && !(worst[near.name] > depth)) worst[near.name] = depth;
  }
  return Object.entries(worst).map(([name, depth]) => `${name} ${Math.round(depth * 100)}`).join(' ');
}

function aimCamera(model, options) {
  const view = VIEWS[options.view] || VIEWS.side;
  camera.alpha = view.alpha + ((options.turn || 0) * Math.PI) / 180;
  camera.beta = view.beta;
  camera.radius = 20;
  camera.target.set(0, model.height * 0.5, 0);
  const zoom = options.zoom || Math.max(model.length, model.height) * 1.5;
  const aspect = engine.getRenderWidth() / Math.max(1, engine.getRenderHeight());
  camera.orthoTop = zoom / 2;
  camera.orthoBottom = -zoom / 2;
  camera.orthoLeft = (-zoom / 2) * aspect;
  camera.orthoRight = (zoom / 2) * aspect;
}

function groundLine() {
  const width = engine.getRenderWidth();
  const height = engine.getRenderHeight();
  const point = Vector3.Project(
    new Vector3(0, 0, 0),
    Matrix.Identity(),
    scene.getTransformMatrix(),
    camera.viewport.toGlobal(width, height),
  );
  return point.y / height;
}

async function run(options) {
  const playerStage = { scene, canvas, camera, aimCamera, sand: () => { groundMaterial.diffuseColor = SAND; } };
  const player = options.kind === 'player';
  if (player && !options.target) return runPlayer(options, playerStage);
  const kind = player ? options.target : options.kind;
  const type = getCreatureType(kind);
  if (!type) return { error: `neznámý tvor: ${kind}` };
  const tier = getCreatureTier(type, options.tier);
  const container = await loadContainer(scene, type.model);
  if (!container) return { error: `model se nenačetl: ${type.model}` };
  if (options.portrait) {
    ground.setEnabled(false);
    scene.clearColor = PORTRAIT_CLEAR;
    options.view = 'portrait';
    options.scene = 'idle';
  }
  const held = {};
  for (const [name, url] of Object.entries(type.held || {})) {
    const heldContainer = await loadContainer(scene, url);
    if (heldContainer) held[name] = heldContainer;
  }
  const model = placeModel(type, tier, container, held);
  const { rig } = model;
  if (player) {
    const distance = Number(options.distance || 1.8);
    model.holder.position.set(0, 0, distance);
    model.holder.rotation.y += Math.PI;
    const idle = timeline(type, rig, { scene: 'idle' });
    if (rig) playerStage.poseTarget = (dt, time) => type.rig.pose(rig, dt, idle.info(time));
    playerStage.target = { type, tier, x: 0, z: distance, bodyHeight: model.height };
    return runPlayer(options, playerStage);
  }
  if (!rig) return { error: 'tvor nemá rig' };
  let bed = null;
  if (options.scene === 'bed') {
    bed = await placeBed(options.bed || 'furniture_cot');
    options.top = getDecoration(options.bed || 'furniture_cot').bedding.top;
    if (typeof bed === 'string') return { error: bed };
  }
  aimCamera(model, options);
  await scene.whenReadyAsync();
  scene.render();
  if (options.scene === 'peck') {
    const problem = waitForPeck(type, rig);
    if (problem) return { error: problem };
  }
  const plan = timeline(type, rig, options);
  const tracks = options.scene === 'tracks' ? makeTracks(type, tier, model) : null;
  const shots = options.portrait ? [{ time: options.from || 1, label: '' }] : shotTimes(rig, options, plan.seconds);
  const frames = [];
  const hands = options.scene === 'sit' ? handTrace(rig, options.from || 0) : null;
  const spear = options.scene === 'hunt' ? spearTrace(rig) : null;
  let clock = 0;
  const stepTo = (time) => {
    while (clock + TICK <= time + 1e-9) {
      const posed = type.rig.pose(rig, TICK, plan.info(clock));
      if (plan.after) plan.after(clock);
      clock += TICK;
      model.holder.position.y = posed && Number.isFinite(posed.bob) ? posed.bob : 0;
      if (tracks) tracks.step(plan.speed);
      if (hands) hands.step(clock);
      if (spear) spear.step(clock);
    }
  };
  for (const shot of shots) {
    if (options.scene === 'peck') {
      while (rig.idleAction.time + TICK <= shot.time + 1e-9) {
        const posed = type.rig.pose(rig, TICK, { mode: 'idle', moving: false, engaged: false });
        model.holder.position.y = posed && Number.isFinite(posed.bob) ? posed.bob : 0;
      }
    } else {
      stepTo(shot.time);
    }
    if (tracks) await scene.whenReadyAsync();
    scene.render();
    const low = lowestPoints(model.body, model.length * FRONT_SHARE);
    frames.push({
      time: Number(shot.time.toFixed(2)),
      label: tracks ? `${shot.label}stopy ${tracks.count} (nohy ${tracks.feet})` : bed ? bedSink(model.body, bed, model.skeleton) || '' : shot.label,
      lowest: rounded(low.all && low.all.y, 3),
      lowestAt: rounded(low.all && low.all.z, 2),
      front: rounded(low.front && low.front.y, 3),
      image: canvas.toDataURL('image/png'),
    });
  }
  return {
    creature: `${options.kind}-${options.tier || type.defaultTier}`,
    length: Number(model.length.toFixed(2)),
    height: Number(model.height.toFixed(2)),
    groundLine: options.view === 'side' || options.view === 'front' ? groundLine() : null,
    trace: hands ? [...hands.report(), ...hands.zigReport()] : spear ? spear.report(shots.map((shot) => shot.time)) : null,
    frames,
  };
}

function spearTrace(rig) {
  const spear = rig.weapon && rig.weapon.hand;
  const hand = spear ? spear.parent : null;
  const rows = [];
  let before = null;
  return {
    step(time) {
      if (!spear || !rig.weapon.inHand) {
        before = null;
        return;
      }
      freshPosition(spear);
      const tip = Vector3.TransformCoordinates(new Vector3(0, 1, 0), spear.getWorldMatrix());
      const base = spear.getAbsolutePosition().clone();
      const grip = freshPosition(hand).clone();
      const dir = tip.subtract(base).normalize();
      if (before) {
        const turn = Math.acos(Math.min(1, Vector3.Dot(dir, before.dir))) * 180 / Math.PI / TICK;
        rows.push({ time, tip: Vector3.Distance(tip, before.tip) / TICK, grip: Vector3.Distance(grip, before.grip) / TICK, turn, dir, tipAt: tip, gripAt: grip });
      }
      before = { tip, grip, dir };
    },
    report(marks) {
      const out = [];
      for (const mark of marks) {
        const row = rows.reduce((best, item) => (!best || Math.abs(item.time - mark) < Math.abs(best.time - mark) ? item : best), null);
        if (row) out.push(`${row.time.toFixed(2)} s: hrot ${row.tipAt.x.toFixed(2)},${row.tipAt.y.toFixed(2)},${row.tipAt.z.toFixed(2)} ruka ${row.gripAt.x.toFixed(2)},${row.gripAt.y.toFixed(2)},${row.gripAt.z.toFixed(2)} směr ${row.dir.x.toFixed(2)},${row.dir.y.toFixed(2)},${row.dir.z.toFixed(2)} | hrot ${row.tip.toFixed(1)} m/s, ruka ${row.grip.toFixed(1)} m/s, otáčení ${row.turn.toFixed(0)}°/s`);
      }
      const jumps = [...rows].sort((a, b) => b.turn - a.turn).slice(0, 6);
      out.push(`nejprudší otočení kopí: ${jumps.map((item) => `${item.time.toFixed(2)} s ${item.turn.toFixed(0)}°/s`).join(', ')}`);
      const fast = [...rows].sort((a, b) => b.grip - a.grip).slice(0, 6);
      out.push(`nejrychlejší ruka: ${fast.map((item) => `${item.time.toFixed(2)} s ${item.grip.toFixed(1)} m/s`).join(', ')}`);
      return out;
    },
  };
}

function handTrace(rig, from) {
  const arms = [['ruka ve hře vlevo', rig.near], ['ruka ve hře vpravo', rig.far]].filter(([, arm]) => arm);
  const last = new Map();
  const jumps = arms.map(() => []);
  const angle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w))) * 180 / Math.PI;
  const zigBones = arms.flatMap(([label, arm]) => [['rameno', arm.upper.parent], ['paže', arm.upper], ['předloktí', arm.lower], ['dlaň', arm.hand]].map(([part, node]) => ({ label: `${label} ${part}`, node, anim: [], final: [], zigAnim: 0, zigFinal: 0, count: 0 })));
  const zigStep = (time) => {
    for (const bone of zigBones) {
      const posed = rig.pose.get(bone.node);
      if (!posed || !bone.node.rotationQuaternion) continue;
      bone.anim.push(posed.rotation.clone());
      bone.final.push(bone.node.rotationQuaternion.clone());
      if (bone.anim.length > 3) { bone.anim.shift(); bone.final.shift(); }
      if (bone.anim.length < 3 || time < from) continue;
      bone.count += 1;
      const zig = (list) => { const near = angle(list[2], list[1]); return near > 0.02 && angle(list[2], list[0]) < near * 0.5; };
      if (zig(bone.anim)) bone.zigAnim += 1;
      if (zig(bone.final)) bone.zigFinal += 1;
    }
  };
  return {
    zigReport() {
      return zigBones.map((bone) => `${bone.label}: kmitá z animace ${Math.round((100 * bone.zigAnim) / Math.max(1, bone.count))} %, po úpravách kódem ${Math.round((100 * bone.zigFinal) / Math.max(1, bone.count))} %`);
    },
    step(time) {
      zigStep(time);
      arms.forEach(([, arm], index) => {
        for (const [part, node] of [['dlaň', arm.hand], ['loket', arm.lower]]) {
          const at = freshPosition(node).clone();
          const key = `${index}${part}`;
          const before = last.get(key);
          last.set(key, at);
          if (!before) continue;
          const turn = node.rotationQuaternion ? node.rotationQuaternion.clone() : null;
          const turnBefore = last.get(`${key}r`);
          last.set(`${key}r`, turn);
          const spin = turn && turnBefore ? 2 * Math.acos(Math.min(1, Math.abs(turn.x * turnBefore.x + turn.y * turnBefore.y + turn.z * turnBefore.z + turn.w * turnBefore.w))) * 180 / Math.PI : 0;
          const delta = at.subtract(before);
          const lastDelta = last.get(`${key}d`);
          last.set(`${key}d`, delta);
          const back = Boolean(lastDelta) && Vector3.Dot(delta, lastDelta) < 0;
          jumps[index].push({ time, part, move: delta.length() / TICK, spin: spin / TICK, back });
        }
      });
    },
    report() {
      return arms.map(([label], index) => {
        const list = jumps[index];
        const median = (key) => [...list].map((item) => item[key]).sort((a, b) => a - b)[Math.floor(list.length / 2)] || 0;
        const top = [...list].filter((item) => item.time >= from).sort((a, b) => b.spin - a.spin).slice(0, 8);
        const settled = list.filter((item) => item.time >= from && item.part === 'dlaň');
        const backs = settled.filter((item) => item.back).length;
        return `${label}: obvykle ${median('move').toFixed(2)} m/s a ${median('spin').toFixed(0)}°/s; dlaň obrací směr v ${Math.round((100 * backs) / Math.max(1, settled.length))} % snímků; největší skoky: ${top.map((item) => `${item.time.toFixed(2)} s ${item.part} ${item.move.toFixed(2)} m/s ${item.spin.toFixed(0)}°/s`).join(', ')}`;
      });
    },
  };
}

window.stage = { ready: true, run };
