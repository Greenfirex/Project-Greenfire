// Překlad dekorace na šablonu — procedura z kódu, nebo model z disku.
// Model stromu se srovná na patu a na výšku z receptu, aby sedl na terén.
// Patou se myslí místo, kde se model dotýká země, takže prohnutá palma stojí na své buňce.
// Strom z modelu bez listí dostane korunu z karet na koncích větví (recept s `crown`) a liány z okraje koruny (`lianas`).
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { mulberry32 } from './meshBuilder.js';
import { treeTemplate, modelCrownMesh, hangingMossMesh } from './treeFactory.js';
import { prepareLeaves, preparePalmFronds, preparePandanLeaves } from './foliageMotion.js';
import { rockTemplate } from './rockFactory.js';
import { dressAsCliff } from './looseRockMaterial.js';
import { coralTemplate } from './coralFactory.js';
import { bushTemplate } from './bushFactory.js';
import { mossTemplate } from './mossFactory.js';
import { reedTemplate } from './reedFactory.js';
import { webTemplate } from './webFactory.js';
import { furnitureTemplate } from './furnitureFactory.js';
import { ruinPieceTemplate } from './ruinPieces.js';
import { resolveModel } from './assetLoader.js';
import { getTreeRecipe } from '../data/catalogs/trees.js';
import { ASSET_DIRS } from '../data/catalogs/assetPaths.js';
import TreeWindPlugin from '../systems/flora/treeWindPlugin.js';
import FloraColorPlugin from '../systems/materials/floraColorPlugin.js';
import { modelColorsFor } from '../data/catalogs/floraColor.js';
import ModelRimPlugin from '../systems/materials/modelRimPlugin.js';
import BarkColorPlugin from '../systems/materials/barkColorPlugin.js';
import GlowPlugin from '../systems/materials/glowPlugin.js';
import { markCanopy } from '../systems/materials/revealPlugin.js';

const treeModels = new WeakMap();
const fittedModels = new WeakSet();
const windMaterials = new WeakSet();
const rimMaterials = new WeakSet();
const tintedMaterials = new WeakSet();
const barkMaterials = new WeakSet();
const glowMaterials = new WeakSet();
const ownLooks = new WeakMap();
const WIND_STRENGTH = 0.05;
const LIANA_URL = `${ASSET_DIRS.plants}tree_liana.glb`;
const LIANA_TOP = 0.95;
const LIANA_LEAN = 0.25;

function treeModelUrl(recipe) {
  return recipe && recipe.file ? `${ASSET_DIRS.plants}${recipe.file}` : null;
}

function fitModelBase(template) {
  if (!template || fittedModels.has(template)) return;
  fittedModels.add(template);
  const meshes = template.getChildMeshes().filter((mesh) => mesh.getTotalVertices && mesh.getTotalVertices() > 0);
  if (!meshes.length) return;
  let bottom = Infinity;
  let top = -Infinity;
  for (const mesh of meshes) {
    mesh.computeWorldMatrix(true);
    const box = mesh.getBoundingInfo().boundingBox;
    bottom = Math.min(bottom, box.minimumWorld.y);
    top = Math.max(top, box.maximumWorld.y);
  }
  if (!Number.isFinite(bottom) || !Number.isFinite(top)) return;
  const shift = Matrix.Compose(
    Vector3.One(),
    Quaternion.Identity(),
    new Vector3(0, -bottom, 0),
  );
  for (const mesh of meshes) {
    mesh.makeGeometryUnique();
    mesh.bakeCurrentTransformIntoVertices();
    mesh.bakeTransformIntoVertices(shift);
  }
  template.metadata = { ...(template.metadata || {}), modelHeight: Math.max(0.001, top - bottom) };
}

function addFloraColor(material, colors) {
  if (!material || !colors || tintedMaterials.has(material)) return;
  tintedMaterials.add(material);
  new FloraColorPlugin(material, colors);
}

function addModelRim(template, amount, power) {
  for (const mesh of template.getChildMeshes()) {
    const material = mesh.material;
    if (!material || rimMaterials.has(material)) continue;
    if (material.getClassName && material.getClassName() !== 'PBRMaterial') continue;
    rimMaterials.add(material);
    new ModelRimPlugin(material, { amount, power });
  }
}

export function addModelGlow(template, glow) {
  for (const mesh of template.getChildMeshes()) {
    const material = mesh.material;
    if (!material || glowMaterials.has(material) || material.getClassName() !== 'PBRMaterial') continue;
    glowMaterials.add(material);
    new GlowPlugin(material, glow);
  }
}

function ownLook(template, def) {
  const known = ownLooks.get(def);
  if (known && !known.isDisposed()) return known;
  const own = template.clone(`${template.name}_own`, null, false);
  for (const mesh of own.getChildMeshes()) {
    const { name, albedoTexture, emissiveTexture, emissiveColor, metallic, roughness, backFaceCulling } = mesh.material;
    mesh.material = new PBRMaterial(`${name}_own`, mesh.getScene());
    Object.assign(mesh.material, { albedoTexture, emissiveTexture, emissiveColor, metallic, roughness, backFaceCulling });
  }
  own.setEnabled(false);
  ownLooks.set(def, own);
  return own;
}

function addModelWind(template, strength) {
  const height = (template.metadata && template.metadata.modelHeight) || 2;
  for (const mesh of template.getChildMeshes()) {
    prepareLeaves(mesh, height);
    const material = mesh.material;
    if (!material || windMaterials.has(material)) continue;
    windMaterials.add(material);
    new TreeWindPlugin(material, { height, strength });
  }
}

function contactPoint(meshes, bottom, height) {
  const band = bottom + Math.max(0.05, height * 0.02);
  let sumX = 0;
  let sumZ = 0;
  let count = 0;
  for (const mesh of meshes) {
    const data = mesh.getVerticesData('position');
    if (!data) continue;
    const world = mesh.getWorldMatrix();
    for (let i = 0; i < data.length; i += 3) {
      const point = Vector3.TransformCoordinates(new Vector3(data[i], data[i + 1], data[i + 2]), world);
      if (point.y > band) continue;
      sumX += point.x;
      sumZ += point.z;
      count += 1;
    }
  }
  if (!count) return { x: 0, z: 0 };
  return { x: sumX / count, z: sumZ / count };
}

function proceduralTemplate(scene, def) {
  if (!def) return null;
  if (def.tree) return treeTemplate(scene, def.tree);
  if (def.rock) return rockTemplate(scene, def.rock);
  if (def.coral) return coralTemplate(scene, def.coral);
  if (def.bush) return bushTemplate(scene, def.bush);
  if (def.moss) return mossTemplate(scene, def.moss);
  if (def.reed) return reedTemplate(scene, def.reed);
  if (def.furniture) return furnitureTemplate(scene, def.furniture);
  return null;
}

export function decorationModelUrl(def) {
  if (!def) return null;
  if (def.model) return def.model;
  return def.tree ? treeModelUrl(getTreeRecipe(def.tree)) : null;
}

export function treeModelTemplate(scene, key) {
  const recipe = getTreeRecipe(key);
  const url = treeModelUrl(recipe);
  if (!url) return Promise.resolve(null);
  let byKey = treeModels.get(scene);
  if (!byKey) {
    byKey = new Map();
    treeModels.set(scene, byKey);
  }
  const cached = byKey.get(key);
  if (cached) {
    return cached.then((root) => {
      if (root && !root.isDisposed()) return root;
      byKey.delete(key);
      return treeModelTemplate(scene, key);
    });
  }
  const colors = modelColorsFor(url);
  const promise = resolveModel(scene, url).then((template) => {
    if (!template) return null;
    const root = template.clone(`tplTreeModel_${key}`, null, false);
    if (!root) return null;
    const meshes = root.getChildMeshes().filter((mesh) => mesh.getTotalVertices && mesh.getTotalVertices() > 0);
    if (!meshes.length) return null;
    let bottom = Infinity;
    let top = -Infinity;
    for (const mesh of meshes) {
      mesh.computeWorldMatrix(true);
      const box = mesh.getBoundingInfo().boundingBox;
      bottom = Math.min(bottom, box.minimumWorld.y);
      top = Math.max(top, box.maximumWorld.y);
    }
    const height = Math.max(0.001, top - bottom);
    const scale = recipe.height / height;
    const contact = contactPoint(meshes, bottom, height);
    const fit = Matrix.Compose(
      new Vector3(scale, scale, scale),
      Quaternion.Identity(),
      new Vector3(-contact.x * scale, -bottom * scale, -contact.z * scale),
    );
    for (const mesh of meshes) {
      mesh.makeGeometryUnique();
      const rosettes = recipe.rosettes?.map(point =>
        Vector3.TransformCoordinates(Vector3.FromArray(point), mesh.getWorldMatrix().multiply(fit)));
      mesh.bakeCurrentTransformIntoVertices();
      mesh.bakeTransformIntoVertices(fit);
      if (rosettes) preparePandanLeaves(mesh, recipe.height, rosettes);
      else if (recipe.file.startsWith('palm_')) preparePalmFronds(mesh, recipe.height);
      else if (recipe.shape === 'palm' || recipe.file.startsWith('araucaria')) prepareLeaves(mesh, recipe.height, true);
      mesh.isPickable = false;
      mesh.receiveShadows = true;
      const material = mesh.material;
      if (material) {
        addFloraColor(material, colors);
        markCanopy(material);
        if (!windMaterials.has(material)) {
          windMaterials.add(material);
          new TreeWindPlugin(material, {
            height: recipe.height, strength: WIND_STRENGTH, canopy: true,
            palm: recipe.shape === 'palm', pandan: Boolean(rosettes),
          });
        }
        if (recipe.bark && !barkMaterials.has(material) && material.getClassName() === 'PBRMaterial') {
          barkMaterials.add(material);
          new BarkColorPlugin(material, recipe.bark);
        }
      }
    }
    const points = recipe.crown || recipe.lianas || recipe.hangingMoss ? modelPoints(root, meshes) : null;
    if (recipe.crown) modelCrownMesh(scene, key, recipe, points, WIND_STRENGTH).parent = root;
    if (recipe.hangingMoss) {
      const rng = mulberry32(recipe.seed + 139);
      const anchors = lianaAnchors(points, recipe, recipe.hangingMoss.count, rng, 0.21, recipe.crown ? 0.77 : 0.9);
      if (anchors.length) hangingMossMesh(scene, key, recipe, anchors, rng, WIND_STRENGTH).parent = root;
    }
    return (recipe.lianas ? addModelLianas(scene, key, recipe, root, points) : Promise.resolve()).then(() => {
      root.setEnabled(false);
      return root;
    });
  });
  byKey.set(key, promise);
  return promise;
}

function modelPoints(root, meshes) {
  const toRoot = root.computeWorldMatrix(true).clone().invert();
  const points = [];
  for (const mesh of meshes) {
    const data = mesh.getVerticesData('position');
    if (!data) continue;
    const local = mesh.computeWorldMatrix(true).multiply(toRoot);
    for (let i = 0; i < data.length; i += 3) points.push(Vector3.TransformCoordinates(new Vector3(data[i], data[i + 1], data[i + 2]), local));
  }
  return points;
}

async function addModelLianas(scene, key, recipe, root, points) {
  const template = await resolveModel(scene, LIANA_URL);
  if (!template) return;
  const sources = template.getChildMeshes().filter((mesh) => mesh.getTotalVertices && mesh.getTotalVertices() > 0 && mesh.material);
  if (!sources.length) return;
  const lianas = recipe.lianas;
  const rng = mulberry32(recipe.seed + 71);
  const parts = [];
  for (const anchor of lianaAnchors(points, recipe, lianas.count, rng)) {
    const length = anchor.y * (lianas.length[0] + rng() * (lianas.length[1] - lianas.length[0]));
    const place = Matrix.Compose(
      new Vector3(lianas.width, length, lianas.width),
      Quaternion.RotationYawPitchRoll(rng() * Math.PI * 2, (rng() - 0.5) * LIANA_LEAN, (rng() - 0.5) * LIANA_LEAN),
      new Vector3(anchor.x, anchor.y - length * LIANA_TOP, anchor.z),
    );
    for (const source of sources) {
      const part = source.clone(`tree_${key}_liana`, null, true);
      part.position.setAll(0);
      part.rotationQuaternion = null;
      part.rotation.setAll(0);
      part.scaling.setAll(1);
      part.makeGeometryUnique();
      part.bakeTransformIntoVertices(source.computeWorldMatrix(true).multiply(place));
      parts.push(part);
    }
  }
  if (!parts.length) return;
  const material = sources[0].material.clone(`tree_${key}_liana`);
  if (lianas.bark) new BarkColorPlugin(material, { ...lianas.bark, skipLeaves: true });
  addFloraColor(material, modelColorsFor(LIANA_URL));
  markCanopy(material);
  new TreeWindPlugin(material, { height: recipe.height, strength: WIND_STRENGTH, canopy: true });
  const mesh = Mesh.MergeMeshes(parts, true, true);
  if (!mesh) return;
  mesh.name = `tree_${key}_liana`;
  mesh.material = material;
  mesh.isPickable = false;
  mesh.receiveShadows = true;
  mesh.parent = root;
}

function lianaAnchors(points, recipe, count, rng, separation = 0.6, ceiling = 0.9) {
  const from = recipe.height * (recipe.crown ? recipe.crown.from : 0.5);
  const high = points.filter((point) => point.y > from && point.y < recipe.height * ceiling);
  let widest = 0.001;
  for (const point of high) widest = Math.max(widest, Math.hypot(point.x, point.z));
  const outer = high.filter((point) => Math.hypot(point.x, point.z) > widest * 0.45);
  const picks = [];
  for (let tries = 0; tries < 200 && outer.length && picks.length < count; tries += 1) {
    const point = outer[Math.floor(rng() * outer.length)];
    if (picks.every((pick) => Math.hypot(pick.x - point.x, pick.z - point.z) > widest * separation)) picks.push(point);
  }
  return picks;
}

export function decorationTemplate(scene, def) {
  if (!def) return Promise.resolve(null);
  if (def.tree && decorationModelUrl(def)) {
    return treeModelTemplate(scene, def.tree).then((template) => template || proceduralTemplate(scene, def));
  }
  if (def.furniture?.kind === 'ruin') return ruinPieceTemplate(scene, def.furniture);
  if (def.web) return webTemplate(scene, def.web);
  const quick = proceduralTemplate(scene, def);
  if (quick) return Promise.resolve(quick);
  if (!def.model) return Promise.resolve(null);
  return resolveModel(scene, def.model).then((loaded) => {
    if (!loaded) return null;
    fitModelBase(loaded);
    const template = def.ownLook ? ownLook(loaded, def) : loaded;
    if (def.model.startsWith(ASSET_DIRS.rocks)) dressAsCliff(template);
    const colors = modelColorsFor(def.model);
    if (colors) for (const mesh of template.getChildMeshes()) addFloraColor(mesh.material, colors);
    if (def.modelRim) addModelRim(template, def.modelRim, def.modelRimPower);
    if (def.wind) addModelWind(template, def.wind);
    if (def.glow) addModelGlow(template, def.glow);
    return template;
  });
}
