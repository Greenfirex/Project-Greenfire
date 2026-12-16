// Uzlíky na zemi — věci, které hráč zahodil z batohu. Pamatuje si, kde leží, co v nich je a jak opotřebené to bylo.
// Zahození blízko jiného uzlíku přidá věc do něj; prázdný uzlík zmizí. Kde stojí hráč a kam věci putují, řeší scéna.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { ITEM_TYPES } from '../../data/catalogs/items.js';

const MERGE_RADIUS = 0.9;
const PICK_RADIUS = 0.6;
const SAME_FLOOR = 0.6;
const CLOTH_COLOR = [0.55, 0.43, 0.29];
const TIE_COLOR = [0.36, 0.27, 0.16];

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
    this.material = null;
    this.tieMaterial = null;
    this.onMesh = null;
    this.onMeshGone = null;
  }

  drop(spot, itemKey, amount, wear = null) {
    if (!itemKey || !(amount >= 1)) return null;
    const bundle = this.near(spot, spot.level, MERGE_RADIUS) || this.create(spot);
    bundle.items[itemKey] = (bundle.items[itemKey] || 0) + amount;
    if (wear) this.addWear(bundle, itemKey, wear);
    return bundle;
  }

  addWear(bundle, itemKey, wear) {
    const mine = bundle.wear[itemKey] || { broken: 0, left: null };
    const left = mine.left === null ? wear.left : wear.left === null ? mine.left : Math.min(mine.left, wear.left);
    bundle.wear[itemKey] = { broken: mine.broken + (wear.broken || 0), left: left ?? null };
  }

  create(spot) {
    const bundle = { id: this.nextId++, x: spot.x, y: spot.y, z: spot.z, level: spot.level || 0, items: {}, wear: {}, node: null };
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
    return taken;
  }

  remove(bundle) {
    this.bundles = this.bundles.filter((other) => other !== bundle);
    this.disposeNode(bundle);
  }

  disposeNode(bundle) {
    if (!bundle.node) return;
    if (this.onMeshGone) for (const mesh of bundle.node.getChildMeshes()) this.onMeshGone(mesh);
    bundle.node.dispose();
    bundle.node = null;
  }

  clothMaterial() {
    if (!this.material) {
      this.material = new StandardMaterial('bundleCloth', this.s);
      this.material.diffuseColor = Color3.FromArray(CLOTH_COLOR);
      this.material.specularColor = Color3.Black();
      this.tieMaterial = new StandardMaterial('bundleTie', this.s);
      this.tieMaterial.diffuseColor = Color3.FromArray(TIE_COLOR);
      this.tieMaterial.specularColor = Color3.Black();
    }
    return this.material;
  }

  buildNode(bundle) {
    const cloth = this.clothMaterial();
    const node = new TransformNode(`bundle_${bundle.id}`, this.s);
    node.position.set(bundle.x, bundle.y, bundle.z);
    node.rotation.y = (bundle.id * 2.39996) % (Math.PI * 2);
    const sack = CreateSphere(`bundle_${bundle.id}_sack`, { diameter: 1, segments: 8 }, this.s);
    sack.scaling.set(0.34, 0.24, 0.3);
    sack.position.y = 0.1;
    const neck = CreateCylinder(`bundle_${bundle.id}_neck`, { height: 0.08, diameterTop: 0.07, diameterBottom: 0.1, tessellation: 8 }, this.s);
    neck.position.y = 0.24;
    const tuft = CreateSphere(`bundle_${bundle.id}_tuft`, { diameter: 1, segments: 6 }, this.s);
    tuft.scaling.set(0.13, 0.07, 0.11);
    tuft.position.y = 0.3;
    for (const mesh of [sack, neck, tuft]) {
      mesh.parent = node;
      mesh.isPickable = false;
      mesh.material = mesh === neck ? this.tieMaterial : cloth;
      mesh.receiveShadows = true;
      if (this.onMesh) this.onMesh(mesh);
    }
    return node;
  }

  clear() {
    for (const bundle of this.bundles) this.disposeNode(bundle);
    this.bundles = [];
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
    }
  }

  defaultState() {
    return [];
  }
}
