// Část herní scény: práce v táboře u vraku (`camp.work` v katalogu tvorů). Tříska po splněném úkolu ve dne buší kladivem do trupu lodi,
// Drobek nosí bedny od vraku a v táboře z nich roste hromada; kolik jich tam je, se ukládá a za každou noc jich pár ubude.
// Nosič v přístavu nosí bedny z mola do skladu bez hromady (práce bez `pile`) a na žádný úkol nečeká (bez `after`). Patří ke GameScene (sdílí její this).
// Kladivo je dočasné, složené z válce a kvádru. Kde má předmět v rukou být, počítá rig postavy (`rig.hammer`, `rig.load`).
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { getDecoration } from '../data/catalogs/decorations.js';
import { FURNITURE_PIECES } from '../data/catalogs/furniture.js';
import { instantiateModel } from '../utils/assetLoader.js';
import { decorationTemplate } from '../utils/decoTemplate.js';
import { placeInFrame } from '../utils/workHold.js';
import { randomIn } from '../utils/rng.js';

const FACING_SLACK = 0.25;
const HAUL_CLIP = 'feed';
const HAUL_FALLBACK = 2;
const HAUL_HIT = 0.47;
const HAUL_SECONDS = [30, 30];
const CRATE_KEY = 'furniture_crate';
const CRATE_SCALE = 0.8;
const CRATE_GAP = 1.06;
const HAMMER = { below: 0.09, above: 0.21, radius: 0.015, head: [0.05, 0.055, 0.13], wood: new Color3(0.42, 0.29, 0.17), iron: new Color3(0.4, 0.4, 0.43) };
const PILE_SPOTS = [[-0.5, 0, -0.5], [0.5, 0, -0.5], [-0.5, 0, 0.5], [0.5, 0, 0.5], [-0.45, 1, -0.45], [0.5, 1, -0.4], [-0.4, 1, 0.5], [0.45, 1, 0.5], [0, 2, 0]];
const PILE_TURNS = [0.08, -0.12, 0.05, 0.14, -0.1, 0.16, -0.06, 0.1, 0.3];

function crateSize() {
  const { box, height } = FURNITURE_PIECES[CRATE_KEY];
  return { width: box[0] * 2 * CRATE_SCALE, height: height * CRATE_SCALE };
}

function dayPart(hours, time) {
  return hours.some(([from, to]) => time >= from && time < to);
}

export default {
  registerCampLife() {
    this.campCrates = 0;
    this.campPile = [];
    this.saveSystem.register('campLife', {
      serialize: () => ({ crates: this.campCrates }),
      apply: (data) => {
        this.campCrates = Number.isInteger(data && data.crates) ? Math.min(PILE_SPOTS.length, Math.max(0, data.crates)) : 0;
      },
      defaults: () => ({ crates: 0 }),
      order: 25,
    });
  },

  campWork(npc) {
    const { work } = npc.type.camp;
    if (work.after && this.questStage(work.after) !== 'done') return null;
    if (npc.carrying) return this.haulSpot(work.to, 'to');
    if (!dayPart(work.hours, this.dayNightSystem.getTime()) || Math.random() >= work.chance) return null;
    if (work.kind === 'haul') return !work.pile || this.campCrates < work.limit ? this.haulSpot(work.from, 'from') : null;
    const index = Math.floor(Math.random() * work.places.length);
    const { at, facing } = work.places[index];
    return { key: `hull|${index}`, x: at[0], z: at[1], facing, seconds: work.seconds };
  },

  haulSpot({ at, facing }, end) {
    return { key: `haul|${end}`, end, x: at[0], z: at[1], facing, seconds: HAUL_SECONDS };
  },

  updateCampLife(dt) {
    this.campWorkers ??= new Map();
    const { npcs } = this.creatureSystem;
    for (const [npc, worker] of this.campWorkers) {
      if (npcs.includes(npc)) continue;
      worker.prop.dispose();
      this.campWorkers.delete(npc);
    }
    for (const npc of npcs) {
      const work = npc.type.camp && npc.type.camp.work;
      if (!work) continue;
      if (!this.campWorkers.has(npc)) this.campWorkers.set(npc, this.newCampWorker(work));
      const worker = this.campWorkers.get(npc);
      const settled = this.creatureSystem.standingAt(npc, 'work') && !npc.talkWith && Math.cos(npc.renderFacing - npc.spot.facing) > Math.cos(FACING_SLACK);
      if (work.kind === 'hammer') this.hammerHull(npc, worker, work, settled, dt);
      else this.haulCrates(npc, worker, work, settled, dt);
    }
    this.syncCampPile();
  },

  newCampWorker(work) {
    const prop = work.kind === 'hammer' ? this.buildHammer() : this.buildCrate('campCrateCarried');
    prop.setEnabled(false);
    return { prop, time: 0, done: false, mutterIn: work.mutter ? randomIn(work.mutter) : 0 };
  },

  hammerHull(npc, worker, work, settled, dt) {
    const onDuty = Boolean(npc.spot && npc.spot.kind === 'work');
    worker.time = settled ? worker.time + dt : 0;
    npc.hammering = onDuty ? { time: worker.time, swinging: settled } : null;
    const pose = npc.rig && npc.rig.hammer;
    worker.prop.setEnabled(Boolean(pose) && onDuty);
    if (pose && onDuty) {
      const face = pose.forward.subtract(pose.aim.scale(Vector3.Dot(pose.forward, pose.aim))).normalize();
      placeInFrame(worker.prop, npc.rig.hips.parent, pose.grip, pose.aim, face, 1);
    }
    if (!settled) return;
    worker.mutterIn -= dt;
    if (worker.mutterIn > 0) return;
    worker.mutterIn = randomIn(work.mutter);
    this.npcMutters(npc, work.lines);
  },

  haulCrates(npc, worker, work, settled, dt) {
    if (!settled) {
      worker.time = 0;
      worker.done = false;
      npc.workChore = null;
    } else if (!worker.done && Boolean(npc.carrying) !== (npc.spot.end === 'to')) {
      npc.timer = 0;
    } else {
      const length = npc.type.rig.choreLength(npc.rig, HAUL_CLIP) || HAUL_FALLBACK;
      worker.time += dt;
      npc.workChore = HAUL_CLIP;
      if (!worker.done && worker.time >= length * HAUL_HIT) {
        worker.done = true;
        this.moveCrate(npc, work);
      }
      npc.timer = worker.time >= length ? 0 : Math.max(npc.timer, 1);
      if (worker.time >= length) npc.workChore = null;
    }
    const pose = npc.rig && npc.rig.load;
    const shown = Boolean(pose && npc.carrying);
    worker.prop.setEnabled(shown);
    if (!shown) return;
    const base = pose.center.subtract(new Vector3(0, npc.carrying.height / 2, 0));
    placeInFrame(worker.prop, npc.rig.hips.parent, base, Vector3.Up(), pose.forward, 1);
  },

  moveCrate(npc, work) {
    if (npc.spot.end === 'from') {
      npc.carrying = crateSize();
      return;
    }
    npc.carrying = null;
    if (work.pile) this.campCrates = Math.min(work.limit, this.campCrates + 1);
    this.playCreatureSound('stepWood', npc);
    if (work.lines && Math.random() < work.mutterChance) this.npcMutters(npc, work.lines);
  },

  buildHammer() {
    const root = new TransformNode('carpenterHammer', this.s);
    const paint = (name, color) => {
      const material = new StandardMaterial(name, this.s);
      material.diffuseColor = color;
      material.specularColor = Color3.Black();
      return material;
    };
    const handle = CreateCylinder('carpenterHammerHandle', { height: HAMMER.below + HAMMER.above, diameter: HAMMER.radius * 2, tessellation: 10 }, this.s);
    handle.position.y = (HAMMER.above - HAMMER.below) / 2;
    handle.material = paint('carpenterHammerWood', HAMMER.wood);
    const [width, height, depth] = HAMMER.head;
    const head = CreateBox('carpenterHammerHead', { width, height, depth }, this.s);
    head.position.y = HAMMER.above - height / 2;
    head.material = paint('carpenterHammerIron', HAMMER.iron);
    for (const mesh of [handle, head]) {
      mesh.parent = root;
      mesh.isPickable = false;
      this.addShadowCaster(mesh);
    }
    root.onDisposeObservable.addOnce(() => {
      for (const mesh of [handle, head]) {
        this.removeShadowCaster(mesh);
        mesh.material.dispose();
      }
    });
    return root;
  },

  buildCrate(name) {
    const root = new TransformNode(name, this.s);
    decorationTemplate(this.s, getDecoration(CRATE_KEY)).then((template) => {
      if (!template || root.isDisposed()) return;
      const model = instantiateModel(this.s, template, `${name}Model`);
      model.parent = root;
      model.scaling.setAll(CRATE_SCALE);
      for (const mesh of model.getChildMeshes()) this.addShadowCaster(mesh);
    });
    root.onDisposeObservable.addOnce(() => {
      for (const mesh of root.getChildMeshes()) this.removeShadowCaster(mesh);
    });
    return root;
  },

  crateWork() {
    const owner = this.creatureSystem.npcs.find((npc) => npc.type.camp && npc.type.camp.work && npc.type.camp.work.pile);
    return owner ? owner.type.camp.work : null;
  },

  campPileSpot() {
    const work = this.crateWork();
    return work ? work.pile : null;
  },

  useCampCrates() {
    const work = this.crateWork();
    if (!work) return;
    const [least, most] = work.usedPerNight;
    this.campCrates = Math.max(0, this.campCrates - least - Math.floor(Math.random() * (most - least + 1)));
  },

  syncCampPile() {
    const pile = this.campPileSpot();
    const wanted = pile ? this.campCrates : 0;
    while (this.campPile.length > wanted) this.campPile.pop().dispose();
    while (this.campPile.length < wanted) this.campPile.push(this.stackCrate(pile, this.campPile.length));
  },

  stackCrate({ at, yaw }, index) {
    const { width, height } = crateSize();
    const [side, layer, ahead] = PILE_SPOTS[index];
    const x = side * width * CRATE_GAP;
    const z = ahead * width * CRATE_GAP;
    const crate = this.buildCrate(`campCrate${index}`);
    crate.position.set(
      at[0] + x * Math.cos(yaw) + z * Math.sin(yaw),
      this.terrainSystem.walkHeightAt(at[0], at[1], 0) + layer * height,
      at[1] - x * Math.sin(yaw) + z * Math.cos(yaw),
    );
    crate.rotation.y = yaw + PILE_TURNS[index];
    return crate;
  },

  campPileGap(x, z, level) {
    if (level || !this.campPile || !this.campPile.length) return Infinity;
    const half = crateSize().width / 2;
    let gap = Infinity;
    for (const { position } of this.campPile.slice(0, 4)) {
      gap = Math.min(gap, Math.hypot(Math.max(0, Math.abs(x - position.x) - half), Math.max(0, Math.abs(z - position.z) - half)));
    }
    return gap;
  },
};
