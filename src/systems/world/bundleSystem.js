// Uzlíky na zemi — věci, které hráč zahodil z batohu. Pamatuje si, kde leží, co v nich je a jak opotřebené to bylo.
// Zahození blízko jiného uzlíku přidá věc do něj; prázdný uzlík zmizí a těžší obsah ho zvětší. Pod myší a šestým smyslem
// svítí zlatým obrysem a poblíž hráče hlásí místo pro třpyt. Kde stojí hráč a kam věci putují, řeší scéna.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { ITEM_TYPES, itemWeight } from '../../data/catalogs/items.js';
import { ASSET_DIRS } from '../../data/catalogs/assetPaths.js';
import { loadModel, loadedModel, instantiateModel, MODEL_SCALE } from '../../utils/assetLoader.js';
import { OUTLINE_GOLD, OUTLINE_PULSE, OUTLINE_PULSE_SPEED, OUTLINE_FADE_SPEED, PICKUP_REACH } from '../../utils/outlineStyle.js';

const MERGE_RADIUS = 0.9;
const PICK_RADIUS = 0.6;
const SAME_FLOOR = 0.6;
const BUNDLE_MODEL = `${ASSET_DIRS.props}bundle/bundle.glb`;
const SIZE_REFERENCE_KG = 3;
const SIZE_MIN = 0.65;
const SIZE_MAX = 1.5;
const OUTLINE_WIDTH = 0.035;
const SENSED_WIDTH = 0.04;

function cleanCounts(raw) {
  const counts = {};
  for (const [itemKey, amount] of Object.entries(raw && typeof raw === 'object' ? raw : {})) {
    if (ITEM_TYPES[itemKey] && Number.isFinite(amount) && amount >= 1) counts[itemKey] = Math.floor(amount);
  }
  return counts;
}

function cleanWear(raw, items) {
  const wear = {};
  for (const [itemKey, entry] of Object.entries(raw && typeof raw === 'object' ? raw : {})) {
    if (!items[itemKey] || !entry || typeof entry !== 'object') continue;
    const broken = Number.isFinite(entry.broken) && entry.broken >= 1 ? Math.floor(entry.broken) : 0;
    const left = Number.isFinite(entry.left) && entry.left > 0 ? entry.left : null;
    if (broken || left !== null) wear[itemKey] = { broken, left };
  }
  return wear;
}

export default class BundleSystem {

  constructor(scene) {
    this.s = scene;
    this.bundles = [];
    this.nextId = 1;
    this.onMesh = null;
    this.onMeshGone = null;
    this.hovered = null;
    this.sensed = new Set();
    this.cues = [];
    this.time = 0;
    loadModel(scene, BUNDLE_MODEL);
  }

  drop(spot, itemKey, amount, wear = null) {
    if (!itemKey || !(amount >= 1)) return null;
    const bundle = this.near(spot, spot.level, MERGE_RADIUS) || this.create(spot);
    bundle.items[itemKey] = (bundle.items[itemKey] || 0) + amount;
    if (wear) this.addWear(bundle, itemKey, wear);
    this.resize(bundle);
    return bundle;
  }

  addWear(bundle, itemKey, wear) {
    const mine = bundle.wear[itemKey] || { broken: 0, left: null };
    const left = mine.left === null ? wear.left : wear.left === null ? mine.left : Math.min(mine.left, wear.left);
    bundle.wear[itemKey] = { broken: mine.broken + (wear.broken || 0), left: left ?? null };
  }

  create(spot) {
    const bundle = { id: this.nextId++, x: spot.x, y: spot.y, z: spot.z, level: spot.level || 0, items: {}, wear: {}, node: null, glow: 0, cue: null };
    bundle.node = this.buildNode(bundle);
    this.bundles.push(bundle);
    return bundle;
  }

  near(point, level, radius = PICK_RADIUS) {
    if (!point) return null;
    let best = null;
    let bestDistance = radius * radius;
    for (const bundle of this.bundles) {
      if (bundle.level !== (level || 0)) continue;
      if (Number.isFinite(point.y) && Math.abs(bundle.y - point.y) > SAME_FLOOR) continue;
      const distance = (bundle.x - point.x) ** 2 + (bundle.z - point.z) ** 2;
      if (distance > bestDistance) continue;
      best = bundle;
      bestDistance = distance;
    }
    return best;
  }

  has(bundle) {
    return this.bundles.includes(bundle);
  }

  contentsOf(bundle) {
    return this.has(bundle) ? Object.entries(bundle.items).map(([itemKey, amount]) => ({ itemKey, amount })) : [];
  }

  take(bundle, itemKey) {
    if (!this.has(bundle) || !bundle.items[itemKey]) return null;
    const taken = { itemKey, amount: bundle.items[itemKey], wear: bundle.wear[itemKey] || null };
    delete bundle.items[itemKey];
    delete bundle.wear[itemKey];
    if (!Object.keys(bundle.items).length) this.remove(bundle);
    else this.resize(bundle);
    return taken;
  }

  resize(bundle) {
    if (!bundle.node) return;
    let weight = 0;
    for (const [itemKey, amount] of Object.entries(bundle.items)) weight += itemWeight(itemKey) * amount;
    const size = Math.min(SIZE_MAX, Math.max(SIZE_MIN, Math.cbrt(weight / SIZE_REFERENCE_KG)));
    bundle.node.scaling.setAll(size);
    bundle.cue = null;
  }

  setHover(bundle) {
    this.hovered = bundle || null;
  }

  cueOf(bundle) {
    if (bundle.cue) return bundle.cue;
    if (!bundle.node || !bundle.node.getChildMeshes().length) return null;
    const { min, max } = bundle.node.getHierarchyBoundingVectors(true);
    bundle.cue = {
      x: (min.x + max.x) / 2,
      y: min.y,
      z: (min.z + max.z) / 2,
      width: Math.max(max.x - min.x, max.z - min.z),
      height: max.y - min.y,
    };
    return bundle.cue;
  }

  senseAround(center, range) {
    this.sensed.clear();
    const found = [];
    for (const bundle of this.bundles) {
      if (Math.hypot(bundle.x - center.x, bundle.z - center.z) > range) continue;
      const cue = this.cueOf(bundle);
      if (!cue) continue;
      this.sensed.add(bundle);
      found.push({ kind: 'item', x: cue.x, y: cue.y, z: cue.z, height: cue.height });
    }
    return found;
  }

  clearSense() {
    this.sensed.clear();
  }

  update(dt, player, level) {
    this.cues = [];
    if (!this.bundles.length) return;
    this.time += dt;
    const step = OUTLINE_FADE_SPEED * dt;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * OUTLINE_PULSE_SPEED);
    for (const bundle of this.bundles) {
      if (!bundle.node) continue;
      const near = player && bundle.level === (level || 0) && Math.abs(bundle.y - player.y) <= SAME_FLOOR
        && Math.hypot(bundle.x - player.x, bundle.z - player.z) <= PICKUP_REACH;
      const cue = near ? this.cueOf(bundle) : null;
      if (cue) this.cues.push(cue);
      const pointed = bundle === this.hovered;
      const goal = pointed || this.sensed.has(bundle) ? 1 : 0;
      bundle.glow += Math.max(-step, Math.min(step, goal - bundle.glow));
      const on = bundle.glow > 0;
      const width = pointed ? OUTLINE_WIDTH + OUTLINE_PULSE * pulse * bundle.glow : SENSED_WIDTH * bundle.glow;
      for (const mesh of bundle.node.getChildMeshes()) {
        mesh.renderOutline = on;
        if (!on) continue;
        mesh.outlineColor = OUTLINE_GOLD;
        mesh.outlineWidth = width;
      }
    }
  }

  pickupCues() {
    return this.cues;
  }

  remove(bundle) {
    this.bundles = this.bundles.filter((other) => other !== bundle);
    this.sensed.delete(bundle);
    if (this.hovered === bundle) this.hovered = null;
    this.disposeNode(bundle);
  }

  disposeNode(bundle) {
    if (!bundle.node) return;
    if (this.onMeshGone) for (const mesh of bundle.node.getChildMeshes()) this.onMeshGone(mesh);
    bundle.node.dispose();
    bundle.node = null;
  }

  buildNode(bundle) {
    const node = new TransformNode(`bundle_${bundle.id}`, this.s);
    node.position.set(bundle.x, bundle.y, bundle.z);
    node.rotation.y = (bundle.id * 2.39996) % (Math.PI * 2);
    const template = loadedModel(BUNDLE_MODEL);
    if (template) this.dress(node, template);
    else loadModel(this.s, BUNDLE_MODEL).then((loaded) => this.dress(node, loaded));
    return node;
  }

  dress(node, template) {
    if (!template || node.isDisposed()) return;
    const model = instantiateModel(this.s, template, `${node.name}_model`);
    if (!model) return;
    model.scaling.scaleInPlace(1 / MODEL_SCALE);
    model.parent = node;
    const bundle = this.bundles.find((other) => other.node === node);
    if (bundle) bundle.cue = null;
    for (const mesh of model.getChildMeshes()) {
      mesh.receiveShadows = true;
      if (this.onMesh) this.onMesh(mesh);
    }
  }

  clear() {
    for (const bundle of this.bundles) this.disposeNode(bundle);
    this.bundles = [];
    this.sensed.clear();
    this.hovered = null;
    this.cues = [];
  }

  serialize() {
    return this.bundles.map(({ x, y, z, level, items, wear }) => ({ x, y, z, level, items: { ...items }, wear: { ...wear } }));
  }

  apply(data) {
    this.clear();
    this.nextId = 1;
    for (const saved of Array.isArray(data) ? data : []) {
      if (!saved || ![saved.x, saved.y, saved.z].every(Number.isFinite)) continue;
      const items = cleanCounts(saved.items);
      if (!Object.keys(items).length) continue;
      const level = Number.isInteger(saved.level) ? saved.level : 0;
      const bundle = this.create({ x: saved.x, y: saved.y, z: saved.z, level });
      bundle.items = items;
      bundle.wear = cleanWear(saved.wear, items);
      this.resize(bundle);
    }
  }

  defaultState() {
    return [];
  }
}
