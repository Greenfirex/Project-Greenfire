// Stavba dekoraci krajiny z dat mapy - dlazdice pudy, cesty, stromy, skaly.
// Drzi jen postavene meshe a blokovane bunky; rozvrzeni si bere z data mapy.
import '@babylonjs/core/Meshes/transformNode';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Meshes/mesh';
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { cellToWorldCoords, worldToCellCoords, cellKey, indexToCellCoords, CELL_SIZE } from '../../utils/gridMath.js';
import { getDecoration, decoHeight } from '../../data/catalogs/decorations.js';
import { deriveBlocked } from '../../data/maps/layoutStore.js';
import { levelOfEntry } from '../../data/maps/areaShape.js';
import { instantiateModel, whenModelsIdle } from '../../utils/assetLoader.js';
import { treeStumpTemplate, treeLogTemplate, treeFrondTemplate } from '../../utils/treeFactory.js';
import { decorationTemplate } from '../../utils/decoTemplate.js';
import { tintTemplate, forgetTints } from '../../utils/decoTint.js';
import { cellNoise, decoJitter, decoPlacement } from '../../utils/decoPlacement.js';
import { warnMissingWiring } from '../../utils/missingWiring.js';
import { missesBody } from '../../utils/bodyClearance.js';
import PathSystem from './pathSystem.js';
import ContactShadow from '../../utils/contactShadow.js';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { closestStep, plantSpring } from '../flora/plantMotion.js';
import { smoothstep } from '../../utils/noise.js';
import { flowerGust, windFlow } from '../../utils/plantWind.js';

const PATH_SURFACE = 0.02;
const FLAT_SINK = 0.015;
const AREA_WORLD = CELL_SIZE * 8;
const AREA_VIEW_MARGIN = 26;
const AREA_VIEW_HYSTERESIS = 4;
const AREA_VIEW_STEP = 0.5;
const UNDER_DECK_SLACK = 0.05;
const TREE_DETAIL_TRIANGLES = 12000;
const TREE_DISTANT_TRIANGLES = 5000;
const treeVariants = new WeakMap();

function inReach(area, view, reach) {
  const dx = Math.max(area.minX - view.x, 0, view.x - area.minX - AREA_WORLD);
  const dz = Math.max(area.minZ - view.z, 0, view.z - area.minZ - AREA_WORLD);
  return dx * dx + dz * dz <= reach * reach;
}

function lighterTree(source, triangles) {
  let variants = treeVariants.get(source);
  if (!variants) {
    variants = new Map();
    treeVariants.set(source, variants);
  }
  const cached = variants.get(triangles);
  if (cached && !cached.isDisposed()) return cached;
  let geometry = source;
  try {
    const positions = Float32Array.from(source.getVerticesData('position'));
    const uv = source.getVerticesData('uv');
    const original = Uint32Array.from(source.getIndices());
    const error = triangles === TREE_DISTANT_TRIANGLES ? 0.012 : 0.004;
    const [indices] = uv
      ? MeshoptSimplifier.simplifyWithAttributes(original, positions, 3, Float32Array.from(uv), 2, [0.1, 0.1], null, triangles * 3, error, ['Permissive'])
      : MeshoptSimplifier.simplify(original, positions, 3, triangles * 3, error);
    if (indices.length && indices.length < original.length) {
      geometry = source.copy(`${source.id}_${triangles}`);
      geometry.setIndices(indices);
    }
  } catch (error) {
    console.warn('[deco] Strom zůstává v plném detailu.', source.id, error);
    geometry = source;
  }
  variants.set(triangles, geometry);
  return geometry;
}

function entryMatchKey(entry) {
  return `${levelOfEntry(entry)}|${entry.key}|${entry.cx}|${entry.cz}|${entry.offsetX || 0}|${entry.offsetZ || 0}|${entry.scale || 1}|${entry.rotation || 0}`;
}


function pieceSignature(entry, section) {
  return `${section}|${JSON.stringify(entry)}`;
}

function liesFlat(def) {
  return Boolean(def && (def.shell || def.flat));
}

function freezeStaticDecoration(model, def) {
  if (!model || model.isDisposed() || def.flower || def.tree) return;
  if (def.kind !== 'rock' && def.kind !== 'ground' && def.kind !== 'bush') return;
  for (const mesh of model.getChildMeshes()) mesh.freezeWorldMatrix();
}

function hasModelDef(def) {
  if (!def) return false;
  return Boolean(def.model || def.tree
    || def.rock || def.shell || def.coral || def.flower || def.bush || def.moss || def.reed || def.furniture || def.web);
}

function boxContact(shape, x, z) {
  const c = Math.cos(shape.yaw || 0);
  const s = Math.sin(shape.yaw || 0);
  const lx = x * c - z * s;
  const lz = x * s + z * c;
  const qx = Math.abs(lx) - shape.box[0];
  const qz = Math.abs(lz) - shape.box[1];
  const gap = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
  let nlx = Math.sign(lx) * Math.max(qx, 0);
  let nlz = Math.sign(lz) * Math.max(qz, 0);
  if (gap <= 0) {
    nlx = qx > qz ? Math.sign(lx) || 1 : 0;
    nlz = qx > qz ? 0 : Math.sign(lz) || 1;
  }
  const length = Math.hypot(nlx, nlz) || 1;
  return { gap, nx: (nlx * c + nlz * s) / length, nz: (-nlx * s + nlz * c) / length };
}


function cellGap(shape, x, z) {
  if (shape.box) return boxContact(shape, x, z).gap;
  if (shape.footprint) {
    const t = shape.turn || 0;
    const edge = CELL_SIZE / 2;
    const along = t % 2 === 0 ? Math.abs(x) : Math.abs(z);
    const across = t % 2 === 0 ? Math.abs(z) : Math.abs(x);
    if (shape.footprint.kind === 'corner') return Math.max(along, across) - edge;
    const depth = edge * shape.footprint.depth;
    return Math.max(Math.max(along, across) - edge, across - (edge - depth));
  }
  const limit = shape.radius || CELL_SIZE / 2;
  return Math.hypot(x, z) - limit;
}

export default class DecoSystem {

  constructor(scene) {
    this.s = scene;
    this.blocked = new Map();
    this.caveBlocked = new Map();
    this.treeCells = new Set();
    this.columnTop = new Map();
    this.blockedVersion = 0;
    this.surfaceKeys = new Map();
    this.onDecoReady = null;
    this.treeReductionReady = false;
    if (MeshoptSimplifier.supported) MeshoptSimplifier.ready.then(() => {
      this.treeReductionReady = true;
    }).catch(error => console.warn('[deco] Zjednodušení stromů není dostupné.', error));
    this.colors = null;
    this.groundHeightAt = null;
    this.deckAt = null;
    this.nodes = [];
    this.anchors = [];
    this.caveAnchors = new Set();
    this.wallAnchors = new Set();
    this.pathNodes = [];
    this.pendingPieces = [];
    this.areas = new Map();
    this.activeAreas = new Set();
    this.movingBushes = new Map();
    this.areaByAnchor = new WeakMap();
    this.areaView = null;
    this.hidden = false;
    this.brokenCount = 0;
    this.pathSystem = new PathSystem(scene);
    this.contactShadow = new ContactShadow(scene);
  }

  create(layout, colors) {
    this.dispose();
    forgetTints();
    this.blocked.clear();
    this.columnTop.clear();
    this.surfaceKeys.clear();
    this.brokenCount = 0;
    this.colors = colors || null;
    this.applyLayout(layout);
  }

  applyLayout(layout) {
    this.layout = layout;
    this.createAll(layout);
    this.refreshBlocked(layout);
  }

  createAll(layout) {
    for (const entry of layout.floor || []) this.place(entry);
    this.buildPath();
    for (const entry of layout.clearing || []) this.place(entry);
    for (const entry of layout.decorations || []) this.place(entry);
  }

  beginStages(layout, colors) {
    this.dispose();
    forgetTints();
    this.blocked.clear();
    this.columnTop.clear();
    this.surfaceKeys.clear();
    this.brokenCount = 0;
    this.colors = colors || null;
    this.layout = layout;
  }

  hasModel(key) {
    return hasModelDef(getDecoration(key));
  }

  blockCount(entry) {
    const def = getDecoration(entry.key);
    if (!def) return 0;
    return 1;
  }

  placePiece(entry, section) {
    const bucket = section === 'path' ? this.pathNodes : this.nodes;
    return this.place(entry, bucket, section);
  }

  async settle() {
    await whenModelsIdle().catch(() => null);
    for (;;) {
      const rest = this.pendingPieces.filter(Boolean);
      this.pendingPieces.length = 0;
      if (!rest.length) return;
      await Promise.all(rest.map((work) => work.catch(() => null)));
    }
  }

  finishStages() {
    this.refreshBlocked(this.layout || {});
  }

  beginSync(layout, colors) {
    if (!this.anchors.length || (colors || null) !== this.colors) {
      this.beginStages(layout, colors);
      return null;
    }
    this.contactShadow.clear();
    this.blocked.clear();
    this.columnTop.clear();
    this.surfaceKeys.clear();
    this.brokenCount = 0;
    this.pendingPieces.length = 0;
    this.layout = layout;
    const old = new Map();
    for (const anchor of this.anchors) {
      const meta = anchor.metadata;
      if (!meta || !meta.signature || anchor.isDisposed()) continue;
      const list = old.get(meta.signature);
      if (list) list.push(anchor);
      else old.set(meta.signature, [anchor]);
    }
    return old;
  }

  keepPiece(entry, section, old, rebuildDecks) {
    if (!old || (entry.deck && rebuildDecks)) return false;
    const def = getDecoration(entry.key);
    if (!def) return false;
    if (!hasModelDef(def)) {
      this.applyEntry(entry, section);
      return true;
    }
    const list = old.get(pieceSignature(entry, section));
    if (!list || !list.length) return false;
    const anchor = list[list.length - 1];
    if (anchor.metadata.broken || anchor.metadata.seat !== this.seatOf(entry, def)) return false;
    list.pop();
    anchor.metadata.entry = entry;
    this.applyEntry(entry, section);
    return true;
  }

  leftovers(old) {
    const out = [];
    if (!old) return out;
    for (const list of old.values()) out.push(...list);
    return out;
  }

  finishSync(old) {
    if (!old) return;
    for (const anchor of this.leftovers(old)) this.disposeAnchor(anchor);
    this.refreshContactShadows();
  }

  seatOf(entry, def) {
    const place = decoPlacement(def, entry);
    const values = [this.entryHeight(entry, place.jitterX, place.jitterZ) - place.sink];
    if (liesFlat(def) && this.groundHeightAt) {
      const { x, z } = cellToWorldCoords(entry.cx, entry.cz);
      const spotX = x + place.offsetX;
      const spotZ = z + place.offsetZ;
      const reach = Math.max(0.12, def.radius || 0.2);
      values.push(
        this.groundHeightAt(spotX + reach, spotZ),
        this.groundHeightAt(spotX - reach, spotZ),
        this.groundHeightAt(spotX, spotZ + reach),
        this.groundHeightAt(spotX, spotZ - reach),
      );
    }
    return values.map((value) => (Number.isFinite(value) ? value.toFixed(3) : '-')).join('|');
  }

  beginHeights(layout, colors) {
    this.blocked.clear();
    this.columnTop.clear();
    this.surfaceKeys.clear();
    this.colors = colors || this.colors;
    this.layout = layout;
    for (const entry of layout.floor || []) this.applyEntry(entry);
    this.buildPath();
    for (const entry of layout.clearing || []) this.applyEntry(entry);
    for (const entry of layout.decorations || []) this.applyEntry(entry);
    this.relinkEntries(layout);
    this.refreshBlocked(layout);
  }

  relinkEntries(layout) {
    const fresh = new Map();
    for (const entry of layout.decorations || []) {
      if (!entry) continue;
      fresh.set(entryMatchKey(entry), entry);
    }
    for (const anchor of this.anchors) {
      const meta = anchor && anchor.metadata;
      if (!meta || !meta.entry) continue;
      const next = fresh.get(entryMatchKey(meta.entry));
      if (next) meta.entry = next;
    }
  }

  reseatHeights() {
    if (!this.groundHeightAt) return;
    for (const anchor of this.anchors) {
      if (!anchor || anchor.isDisposed()) continue;
      const meta = anchor.metadata;
      if (!meta || !meta.entry) continue;
      const jitter = decoJitter(meta.def, meta.entry);
      const shiftX = jitter ? jitter.x : 0;
      const shiftZ = jitter ? jitter.z : 0;
      const y = this.entryHeight(meta.entry, shiftX, shiftZ);
      anchor.position.y = y;
      if (liesFlat(meta.def)) this.leanFlat(anchor, meta.def, anchor.position.x, y, anchor.position.z);
      freezeStaticDecoration(meta.model, meta.def);
    }
    this.refreshContactShadows();
  }

  buildPath() {
    this.pathSystem.buildFromLayout(this.layout, this.groundHeightAt);
    this.claimPathCells();
  }

  claimPathCells() {
    for (const [key, cell] of this.pathSystem.shapes) {
      this.surfaceKeys.set(key, 'path');
      const current = this.columnTop.get(key);
      const surface = cell.y + PATH_SURFACE;
      if (!current) this.columnTop.set(key, { block: 0, surface });
      else current.surface = Math.max(current.surface, surface);
    }
  }

  refreshBlocked(layout) {
    this.cellBounds = null;
    this.boundsLayout = null;
    this.blockedVersion += 1;
    this.blocked.clear();
    this.caveBlocked.clear();
    this.treeCells.clear();
    const housed = new Set((layout.decorations || []).filter((entry) => entry && levelOfEntry(entry) === 0 && (entry.deck || this.underDeck(entry))));
    const entries = [].concat(
      layout.floor || [],
      layout.path || [],
      layout.clearing || [],
      (layout.decorations || []).filter((entry) => entry && levelOfEntry(entry) === 0 && !housed.has(entry)),
    );
    for (const entry of layout.decorations || []) {
      if (!entry || levelOfEntry(entry) !== 0) continue;
      const def = getDecoration(entry.key);
      if (def && def.kind === 'tree') this.treeCells.add(cellKey(entry.cx, entry.cz));
    }
    for (const shape of deriveBlocked(entries)) this.addBlockedShape(shape);
    for (const cell of layout.blocked || []) this.addBlockedShape(cell);
    for (const entry of housed) {
      const bottom = this.entryHeight(entry);
      const top = bottom + decoHeight(getDecoration(entry.key) || {});
      for (const shape of deriveBlocked([entry])) this.addBlockedShape({ ...shape, bottom, top });
    }
    for (const entry of layout.decorations || []) {
      const level = levelOfEntry(entry);
      if (!entry || level === 0) continue;
      for (const shape of deriveBlocked([entry])) this.addBlockedShape(shape, level);
    }
  }

  underDeck(entry) {
    if (!this.deckAt) return false;
    const { x, z } = cellToWorldCoords(entry.cx, entry.cz);
    const deck = this.deckAt(x + (entry.offsetX || 0), z + (entry.offsetZ || 0));
    return Boolean(deck) && deck.y >= this.entryHeight(entry) - UNDER_DECK_SLACK;
  }

  blockedOn(level) {
    if (level === 0) return this.blocked;
    if (!this.caveBlocked.has(level)) this.caveBlocked.set(level, new Map());
    return this.caveBlocked.get(level);
  }

  addBlockedShape(cell, level = 0) {
    if (cell.entry && this.doorOpen && getDecoration(cell.entry.key)?.use?.kind === 'barredDoor' && this.doorOpen(cell.entry)) return;
    const blocked = this.blockedOn(level);
    const key = cellKey(cell.cx, cell.cz);
    const list = blocked.get(key);
    const shape = {
      entry: cell.entry,
      cx: cell.cx,
      cz: cell.cz,
      radius: cell.radius || 0,
      footprint: cell.footprint || null,
      turn: cell.turn || 0,
      box: cell.box || null,
      yaw: cell.yaw || 0,
      bottom: Number.isFinite(cell.bottom) ? cell.bottom : -Infinity,
      top: Number.isFinite(cell.top) ? cell.top : Infinity,
      offsetX: cell.offsetX || 0,
      offsetZ: cell.offsetZ || 0,
    };
    if (list) list.push(shape);
    else blocked.set(key, [shape]);
  }

  applyEntry(entry, section = 'deco') {
    const def = getDecoration(entry.key);
    if (!def || levelOfEntry(entry) !== 0 || entry.deck) return;

    const top = this.entryHeight(entry) + decoHeight(def);
    const key = cellKey(entry.cx, entry.cz);
    const solid = def.blocks !== false;
    if (section === 'path') this.surfaceKeys.set(key, entry.key);
    const current = this.columnTop.get(key);
    if (!current) {
      this.columnTop.set(key, solid ? { block: top, surface: 0 } : { block: 0, surface: top });
      return;
    }
    if (solid) current.block = Math.max(current.block, top);
    else current.surface = Math.max(current.surface, top);
  }

  entryHeight(entry, extraX = 0, extraZ = 0) {
    return this.standHeight(entry, extraX, extraZ) + (entry.raise || 0);
  }

  surfaceOnRay(origin, direction, skip = null) {
    const length = direction.length();
    if (!length || direction.y >= 0) return null;
    let best = null;
    for (const anchor of this.activeAnchors('surfaces')) {
      const meta = anchor && anchor.metadata;
      if (anchor.isDisposed() || !anchor.isEnabled()) continue;
      if (skip && skip.has(meta.entry)) continue;
      if (levelOfEntry(meta.entry) !== 0) continue;
      const scale = decoPlacement(meta.def, meta.entry).scale / (meta.def.scale || 1);
      const y = anchor.position.y + meta.def.surface * scale;
      const t = ((y - origin.y) / direction.y) * length;
      if (t <= 0 || (best && t >= best.t)) continue;
      const x = origin.x + (direction.x / length) * t;
      const z = origin.z + (direction.z / length) * t;
      const shape = { box: meta.def.box.map((half) => half * scale), yaw: meta.yaw };
      if (boxContact(shape, x - anchor.position.x, z - anchor.position.z).gap > 0) continue;
      best = { x, y, z, t, deck: meta.entry.deck || null };
    }
    return best;
  }

  wallPieceOnRay(ray, level, reach) {
    let best = null;
    let nearest = reach;
    for (const anchor of this.wallAnchors) {
      if (anchor.isDisposed() || !anchor.isEnabled() || levelOfEntry(anchor.metadata.entry) !== level) continue;
      for (const mesh of anchor.getChildMeshes()) {
        const hit = ray.intersectsMesh(mesh);
        if (!hit.hit || hit.distance > nearest) continue;
        nearest = hit.distance;
        best = anchor;
      }
    }
    return best ? best.position.clone() : null;
  }

  standHeight(entry, extraX = 0, extraZ = 0) {
    if (entry.deck && this.deckAt) {
      const spot = cellToWorldCoords(entry.cx, entry.cz);
      const deck = this.deckAt(spot.x + (entry.offsetX || 0) + extraX, spot.z + (entry.offsetZ || 0) + extraZ, entry.deck);
      if (deck) return deck.y;
    }
    const base = entry.liftY || 0;
    if (!this.groundHeightAt) {
      warnMissingWiring('dekorace: výška země');
      return base;
    }
    const { x, z } = cellToWorldCoords(entry.cx, entry.cz);
    const level = levelOfEntry(entry);
    const local = this.groundAt(x + (entry.offsetX || 0) + extraX, z + (entry.offsetZ || 0) + extraZ, level);
    const center = this.groundAt(x, z, level);
    return base + (local - center);
  }

  place(entry, bucket = this.nodes, section = 'deco') {
    const def = getDecoration(entry.key);
    if (!def) return null;

    this.applyEntry(entry, section);
    if (!hasModelDef(def)) return null;
    const { x, z } = cellToWorldCoords(entry.cx, entry.cz);
    const anchor = this.createAnchor(entry, def, x, z, bucket, section);
    const work = this.attachModel(anchor, def, entry, section);
    this.pendingPieces.push(work);
    return work;
  }

  caveDecoMeshes(level) {
    if (level === 0) return [];
    const meshes = [];
    for (const anchor of this.caveAnchors) {
      const entry = anchor && anchor.metadata && anchor.metadata.entry;
      if (!entry || levelOfEntry(entry) !== level || anchor.isDisposed()) continue;
      meshes.push(...anchor.getChildMeshes(false));
    }
    return meshes;
  }

  caveDecoInSight(seen) {
    const meshes = [];
    for (const anchor of this.caveAnchors) {
      const entry = anchor && anchor.metadata && anchor.metadata.entry;
      const floor = levelOfEntry(entry);
      if (!entry || floor === 0 || anchor.isDisposed() || !seen(anchor.position, floor)) continue;
      meshes.push(...anchor.getChildMeshes(false));
    }
    return meshes;
  }

  topAt(cx, cz) {
    const cell = this.columnTop.get(cellKey(cx, cz));
    if (cell) return Math.max(cell.block, cell.surface);
    return this.surfaceAt(cx, cz);
  }

  surfaceAt(cx, cz) {
    const key = cellKey(cx, cz);
    const { x, z } = cellToWorldCoords(cx, cz);
    const ground = this.groundAt(x, z);
    const cell = this.columnTop.get(key);
    if (cell) return Math.max(cell.surface, ground);
    return ground;
  }

  groundAt(x, z, level = 0) {
    if (!this.groundHeightAt) {
      warnMissingWiring('dekorace: výška země');
      return 0;
    }
    const height = this.groundHeightAt(x, z, level);
    return Number.isFinite(height) ? height : 0;
  }

  surfaceKeyAt(cx, cz) {
    return this.surfaceKeys.get(cellKey(cx, cz)) || null;
  }

  boundsOfCells() {
    if (!this.layout) return null;
    if (this.cellBounds && this.boundsLayout === this.layout) return this.cellBounds;
    const box = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
    for (const entries of [this.layout.floor, this.layout.path, this.layout.clearing, this.layout.decorations]) {
      for (const entry of entries || []) {
        box.minX = Math.min(box.minX, entry.cx);
        box.maxX = Math.max(box.maxX, entry.cx);
        box.minZ = Math.min(box.minZ, entry.cz);
        box.maxZ = Math.max(box.maxZ, entry.cz);
      }
    }
    if (!Number.isFinite(box.minX)) return null;
    this.boundsLayout = this.layout;
    this.cellBounds = box;
    return box;
  }

  createAnchor(entry, def, x, z, bucket = this.nodes, section = 'deco') {
    const place = decoPlacement(def, entry);
    const spotX = x + place.offsetX;
    const spotZ = z + place.offsetZ;
    const spotY = this.entryHeight(entry, place.jitterX, place.jitterZ) - place.sink;
    const yaw = place.yaw;
    if (def.bush) this.addContactShadow(def, spotX, spotY, spotZ);
    const anchor = new TransformNode(`deco_${entry.key}_${entry.cx}_${entry.cz}`, this.s);
    const area = this.areaFor(spotX, spotZ);
    anchor.parent = area.node;
    this.areaByAnchor.set(anchor, area);
    anchor.position = new Vector3(spotX, spotY, spotZ);
    const signature = pieceSignature(entry, section);
    const seat = this.seatOf(entry, def);
    anchor.metadata = { key: entry.key, def, bucket, entry, yaw, signature, seat };
    if (liesFlat(def)) {
      if (def.flat) anchor.rotation.y = yaw;
      this.leanFlat(anchor, def, spotX, spotY, spotZ, levelOfEntry(entry));
    }
    else if (!def.flower) anchor.rotation.y = yaw;
    if (entry.deck && this.deckAt) this.leanOnDeck(anchor, entry, spotX, spotZ, yaw);
    if (def.flower) area.flowers.add(anchor);
    if ((def.bush || def.kind === 'bush') && def.blocks === false && (!def.byHand || def.gather?.berries)
      && !entry.deck && levelOfEntry(entry) === 0 && !anchor.rotationQuaternion) {
      const radius = def.radius * place.scale;
      area.bushes.set(anchor, radius);
      area.bushReach = Math.max(area.bushReach, radius);
    }
    if (def.light) area.lights.add(anchor);
    if (def.surface && def.box) area.surfaces.add(anchor);
    if (def.onWall) this.wallAnchors.add(anchor);
    bucket.push(anchor);
    this.anchors.push(anchor);
    if (levelOfEntry(entry) !== 0) this.caveAnchors.add(anchor);
    return anchor;
  }

  leanOnDeck(anchor, entry, x, z, yaw) {
    const found = this.deckAt(x, z, entry.deck);
    if (found?.deck.furnitureModels) anchor.metadata.deckModel = found.deck.furnitureModels[entry.key];
    if (!found || !found.up) return;
    const tilt = Quaternion.Identity();
    Quaternion.FromUnitVectorsToRef(Vector3.Up(), found.up, tilt);
    anchor.rotationQuaternion = tilt.multiply(Quaternion.RotationAxis(Vector3.Up(), yaw));
  }

  leanFlat(anchor, def, x, y, z, level) {
    if (!this.groundHeightAt) return;
    const reach = Math.max(0.12, def.radius || 0.2);
    const slopeX = (this.groundHeightAt(x + reach, z, level) - this.groundHeightAt(x - reach, z, level)) / (2 * reach);
    const slopeZ = (this.groundHeightAt(x, z + reach, level) - this.groundHeightAt(x, z - reach, level)) / (2 * reach);
    const normal = new Vector3(-slopeX, 1, -slopeZ).normalize();
    const tilt = Quaternion.Identity();
    Quaternion.FromUnitVectorsToRef(Vector3.Up(), normal, tilt);
    if (def.flat) {
      const yaw = anchor.rotation.y;
      const turn = Quaternion.RotationAxis(Vector3.Up(), yaw);
      anchor.rotationQuaternion = tilt.multiply(turn);
    } else {
      anchor.rotationQuaternion = tilt;
    }
    anchor.position.y = y - FLAT_SINK;
  }

  addContactShadow(def, x, y, z) {
    const radius = Number.isFinite(def.radius) ? def.radius : 1;
    this.contactShadow.add(x, y, z, Math.max(0.4, radius), this.groundTiltAt(x, z, Math.max(0.4, radius)));
  }

  groundTiltAt(x, z, reach) {
    if (!this.groundHeightAt) return null;
    const slopeX = (this.groundHeightAt(x + reach, z) - this.groundHeightAt(x - reach, z)) / (2 * reach);
    const slopeZ = (this.groundHeightAt(x, z + reach) - this.groundHeightAt(x, z - reach)) / (2 * reach);
    const normal = new Vector3(-slopeX, 1, -slopeZ).normalize();
    const tilt = Quaternion.Identity();
    Quaternion.FromUnitVectorsToRef(Vector3.Up(), normal, tilt);
    return tilt;
  }

  refreshContactShadows() {
    this.contactShadow.clear();
    for (const anchor of this.anchors) {
      if (!anchor || anchor.isDisposed()) continue;
      const meta = anchor.metadata;
      if (!meta || !meta.def || !meta.def.bush) continue;
      this.addContactShadow(meta.def, anchor.position.x, anchor.position.y, anchor.position.z);
    }
  }

  blocksPlaced() {
    let total = this.surfaceKeys.size;
    for (const node of this.nodes) total += 1;
    return total;
  }

  placedCount() {
    let total = 0;
    for (const node of this.anchors) {
      if (node && !node.isDisposed() && node.metadata?.model) total += 1;
    }
    return total;
  }

  dispose() {
    this.contactShadow.clear();
    for (const anchor of this.anchors.slice()) this.disposeAnchor(anchor);
    this.anchors.length = 0;
    this.nodes.length = 0;
    this.pathNodes.length = 0;
    this.pendingPieces.length = 0;
    for (const area of this.areas.values()) area.node.dispose();
    this.areas.clear();
    this.activeAreas.clear();
    this.areaView = null;
    this.cellBounds = null;
    this.boundsLayout = null;
  }

  areaFor(x, z) {
    const areaX = Math.floor(x / AREA_WORLD);
    const areaZ = Math.floor(z / AREA_WORLD);
    const key = `${areaX}|${areaZ}`;
    if (!this.areas.has(key)) {
      const node = new TransformNode(`decoArea_${key}`, this.s);
      const area = {
        key,
        node,
        minX: areaX * AREA_WORLD,
        minZ: areaZ * AREA_WORLD,
        flowers: new Set(),
        bushes: new Map(),
        bushReach: 0,
        lights: new Set(),
        surfaces: new Set(),
        trees: new Map(),
      };
      this.areas.set(key, area);
      if (!this.areaView || inReach(area, this.areaView, this.areaView.radius + AREA_VIEW_MARGIN)) this.activeAreas.add(area);
      node.setEnabled(!this.hidden && this.activeAreas.has(area));
    }
    return this.areas.get(key);
  }

  *activeAnchors(kind) {
    if (this.hidden) return;
    for (const area of this.activeAreas) yield* area[kind];
  }

  showDeckDecorations(shownAt) {
    for (const anchor of this.anchors) {
      const entry = anchor.metadata && anchor.metadata.entry;
      if (!entry || !entry.deck || anchor.isDisposed()) continue;
      anchor.setEnabled(shownAt(anchor.position.x, anchor.position.z, entry.deck));
    }
  }

  setHidden(hidden) {
    this.hidden = hidden === true;
    for (const area of this.activeAreas) area.node.setEnabled(!this.hidden);
    for (const mesh of this.pathSystem.meshes) {
      if (mesh && !mesh.isDisposed()) mesh.setEnabled(!this.hidden);
    }
    const shadows = this.contactShadow.master;
    if (shadows) shadows.setEnabled(!this.hidden && this.contactShadow.items.length > 0);
  }

  updateTreeDetail(editor) {
    if (!this.treeReductionReady) return;
    if (this.hidden) return;
    const camera = this.s.activeCamera;
    const height = camera.orthoTop - camera.orthoBottom;
    for (const area of this.activeAreas) {
      if (editor && area.fullTreeDetail) continue;
      area.fullTreeDetail = editor;
      this.updateAreaTrees(area, editor, height);
    }
  }

  updateAreaTrees(area, editor, height) {
    for (const [mesh, source] of area.trees) {
      if (!editor && !mesh.isEnabled()) continue;
      if (editor && mesh.geometry === source) continue;
      const sphere = mesh.getBoundingInfo().boundingSphere;
      const reach = sphere.radiusWorld + 2;
      const outside = this.s.frustumPlanes?.some(plane => plane.dotCoordinate(sphere.centerWorld) < -reach);
      let geometry = source;
      if (!editor && (outside || height >= 32)) geometry = lighterTree(source, TREE_DISTANT_TRIANGLES);
      else if (!editor && height >= 15) geometry = lighterTree(source, TREE_DETAIL_TRIANGLES);
      if (mesh.geometry === geometry) continue;
      mesh.releaseSubMeshes();
      geometry.applyToMesh(mesh);
    }
  }

  updateView(view) {
    if (!view) return;
    const previous = this.areaView;
    if (previous && Math.abs(view.x - previous.x) + Math.abs(view.z - previous.z)
      + Math.abs(view.radius - previous.radius) < AREA_VIEW_STEP) return;
    this.areaView = view;
    const inner = view.radius + AREA_VIEW_MARGIN;
    const outer = inner + AREA_VIEW_HYSTERESIS;
    for (const area of this.activeAreas) {
      if (inReach(area, view, outer)) continue;
      area.node.setEnabled(false);
      this.activeAreas.delete(area);
    }
    const minX = Math.floor((view.x - inner) / AREA_WORLD);
    const maxX = Math.floor((view.x + inner) / AREA_WORLD);
    const minZ = Math.floor((view.z - inner) / AREA_WORLD);
    const maxZ = Math.floor((view.z + inner) / AREA_WORLD);
    for (let z = minZ; z <= maxZ; z++) {
      for (let x = minX; x <= maxX; x++) {
        const area = this.areas.get(`${x}|${z}`);
        if (!area || this.activeAreas.has(area) || !inReach(area, view, inner)) continue;
        this.activeAreas.add(area);
        area.node.setEnabled(!this.hidden);
      }
    }
  }

  disposeAnchor(node) {
    this.caveAnchors.delete(node);
    if (!node || node.isDisposed()) return;
    const bucket = node.metadata?.bucket;
    const index = bucket ? bucket.indexOf(node) : -1;
    if (index >= 0) bucket.splice(index, 1);
    const own = this.anchors.indexOf(node);
    if (own >= 0) this.anchors.splice(own, 1);
    this.wallAnchors.delete(node);
    const area = this.areaByAnchor.get(node);
    area.flowers.delete(node);
    area.bushes.delete(node);
    this.movingBushes.delete(node);
    area.lights.delete(node);
    area.surfaces.delete(node);
    this.areaByAnchor.delete(node);
    node.dispose(false, false);
    if (!area.node.getChildren().length) {
      this.areas.delete(area.key);
      this.activeAreas.delete(area);
      area.node.dispose();
    }
  }

  async attachModel(anchor, def, entry, section) {
    try {
      await this.attachModelNow(anchor, def, entry, section);
    } catch (error) {
      console.warn('[deco] Model se nepodařilo připojit:', def.model || def.tree, error);
      if (!anchor.isDisposed() && !anchor.metadata?.broken) this.markBroken(anchor, def);
    }
  }

  async attachModelNow(anchor, def, entry, section) {
    const model = anchor.metadata.deckModel;
    const template = await decorationTemplate(this.s, model ? { ...def, furniture: null, model } : def);
    if (anchor.isDisposed()) return;
    if (!template) return this.markBroken(anchor, def);

    const node = instantiateModel(this.s, template, `decoModel_${entry.key}_${entry.cx}_${entry.cz}`);
    if (!node) return this.markBroken(anchor, def);
    node.parent = anchor;
    node.position = new Vector3(0, 0, -(def.wallInset || 0));
    const { scale } = decoPlacement(def, entry);
    node.scaling = new Vector3(scale, scale, scale);
    if (((liesFlat(def) && !def.flat) || def.flower) && anchor.metadata) node.rotation.y = anchor.metadata.yaw || 0;
    tintTemplate(node, def, this.colors, section);
    anchor.metadata.model = node;
    freezeStaticDecoration(node, def);
    if (this.onDecoReady) this.onDecoReady(anchor, node, def, entry);
    if (def.tree) {
      const trees = this.areaByAnchor.get(anchor).trees;
      for (const mesh of node.getChildMeshes()) {
        if (mesh.subMeshes?.length !== 1 || mesh.skeleton || mesh.morphTargetManager || mesh.getTotalIndices() <= TREE_DETAIL_TRIANGLES * 3) continue;
        trees.set(mesh, mesh.geometry);
        if (this.treeReductionReady) {
          lighterTree(mesh.geometry, TREE_DETAIL_TRIANGLES);
          lighterTree(mesh.geometry, TREE_DISTANT_TRIANGLES);
        }
        mesh.onDisposeObservable.addOnce(() => trees.delete(mesh));
      }
    }
  }

  updateBushes(dt, contacts) {
    for (const state of this.movingBushes.values()) state.pressure = 0;
    if (!this.hidden) {
      for (const c of contacts) {
        for (const area of this.activeAreas) {
          if (!area.bushes.size || !inReach(area, c, c.reach + area.bushReach)) continue;
          for (const [anchor, radius] of area.bushes) {
            const pos = anchor.position;
            const t = closestStep(c, pos.x, pos.z);
            const dx = pos.x - c.x + t * c.dx;
            const dz = pos.z - c.z + t * c.dz;
            const d2 = dx * dx + dz * dz;
            const range = radius + c.radius * 0.62;
            if (d2 >= range * range) continue;
            const height = Math.abs(pos.y - c.y + t * c.dy);
            const pressure = (1 - smoothstep(0, range * range, d2)) * (1 - smoothstep(0.28, 0.65, height));
            const model = anchor.metadata.model;
            if (pressure < 0.005 || !model?.isEnabled()) continue;
            let state = this.movingBushes.get(anchor);
            if (!state) {
              const meshes = model.getChildMeshes().filter(mesh => mesh.isWorldMatrixFrozen);
              for (const mesh of meshes) mesh.unfreezeWorldMatrix();
              state = { meshes, x: 0, z: 0, vx: 0, vz: 0, pressure: 0, radius };
              this.movingBushes.set(anchor, state);
            }
            if (pressure <= state.pressure) continue;
            const side = 0.75 / Math.sqrt(d2 + 0.08);
            state.pressure = pressure;
            state.targetX = (dx * side + c.dragX) * (0.28 + 0.13 * c.rush);
            state.targetZ = (dz * side + c.dragZ) * (0.28 + 0.13 * c.rush);
          }
        }
      }
    }
    for (const [anchor, state] of this.movingBushes) {
      const spring = plantSpring(dt, 16 / (0.7 + state.radius * 0.55));
      const x = state.targetX * state.pressure;
      const z = state.targetZ * state.pressure;
      const dx = state.x - x;
      const dz = state.z - z;
      state.x = x + dx * spring.position + state.vx * spring.drift;
      state.z = z + dz * spring.position + state.vz * spring.drift;
      state.vx = dx * spring.pull + state.vx * spring.velocity;
      state.vz = dz * spring.pull + state.vz * spring.velocity;
      if (!state.pressure && Math.hypot(state.x, state.z) < 0.001 && Math.hypot(state.vx, state.vz) < 0.015) {
        anchor.rotation.x = anchor.rotation.z = 0;
        for (const mesh of state.meshes) if (!mesh.isDisposed()) mesh.freezeWorldMatrix();
        this.movingBushes.delete(anchor);
        continue;
      }
      const sin = Math.sin(anchor.rotation.y);
      const cos = Math.cos(anchor.rotation.y);
      anchor.rotation.x = state.z * cos + state.x * sin;
      anchor.rotation.z = state.z * sin - state.x * cos;
    }
  }

  updateWind() {
    if (this.contactShadow) this.contactShadow.flush();
    for (const anchor of this.activeAnchors('flowers')) {
      if (!anchor || anchor.isDisposed()) continue;
      const { x, z } = anchor.position;
      const amount = 0.025 + 0.18 * flowerGust(x, z);
      const flutter = Math.sin(windFlow.w + x * 1.7 - z * 1.3) * 0.22;
      anchor.rotation.x = (windFlow.y + windFlow.x * flutter) * amount;
      anchor.rotation.z = -(windFlow.x - windFlow.y * flutter) * amount;
    }
  }

  readyEntries() {
    const out = [];
    for (const node of this.nodes) {
      if (!node || node.isDisposed() || !node.metadata?.model) continue;
      out.push(node);
    }
    return out;
  }

  entryAt(cx, cz, match) {
    const anchor = this.nodes.find((node) => {
      if (!node || node.isDisposed() || !node.metadata?.def?.gather) return false;
      if (!match(node.metadata.def, node.metadata.entry)) return false;
      return worldToCellCoords(node.position.x, node.position.z).cx === cx
        && worldToCellCoords(node.position.x, node.position.z).cz === cz;
    });
    return anchor ? { anchor, def: anchor.metadata.def, entry: anchor.metadata.entry } : null;
  }

  showPickedPart(anchor, def, visible) {
    if (!def.pickedPart || !anchor || anchor.isDisposed()) return;
    for (const mesh of anchor.getChildMeshes()) {
      if (mesh.material?.name === def.pickedPart || mesh.name.split('.').pop() === def.pickedPart) mesh.setEnabled(visible);
    }
  }

  showStump(anchor, def) {
    if (!anchor || anchor.isDisposed() || !def || !def.tree) return [];
    const model = anchor.metadata?.model;
    if (model && !model.isDisposed()) model.setEnabled(false);
    anchor.rotation.x = 0;
    anchor.rotation.z = 0;
    const old = anchor.metadata?.stump;
    if (old && !old.isDisposed()) return [];
    const template = treeStumpTemplate(this.s, def.tree);
    if (!template) return [];
    const stump = instantiateModel(this.s, template, `stump_${anchor.name}`);
    if (!stump) return [];
    stump.parent = anchor;
    stump.position = new Vector3(0, 0, 0);
    stump.scaling = new Vector3(1, 1, 1);
    anchor.metadata = { ...(anchor.metadata || {}), stump };
    return [stump];
  }

  showLogs(anchor, def, dirX, dirZ) {
    if (!anchor || anchor.isDisposed() || !def || !def.tree) return [];
    const template = treeLogTemplate(this.s, def.tree);
    if (!template) return [];
    const yaw = anchor.rotation.y;
    const cos = Math.cos(-yaw);
    const sin = Math.sin(-yaw);
    const localX = dirX * cos - dirZ * sin;
    const localZ = dirX * sin + dirZ * cos;
    const heading = Math.atan2(localZ, localX);
    const nodes = [];
    for (let i = 0; i < 2; i += 1) {
      const node = instantiateModel(this.s, template, `log_${anchor.name}_${i}`);
      if (!node) continue;
      node.parent = anchor;
      node.scaling = new Vector3(1, 1, 1);
      const spread = i === 0 ? 0.4 : -0.45;
      const reach = 0.95 + i * 0.5;
      node.position = new Vector3(
        localX * reach - localZ * spread,
        0.02,
        localZ * reach + localX * spread,
      );
      node.rotation.y = heading + (i === 0 ? 0.16 : -0.22);
      nodes.push(node);
    }
    return nodes;
  }

  showFronds(anchor, def, dirX, dirZ) {
    if (!anchor || anchor.isDisposed() || !def || !def.tree) return [];
    const template = treeFrondTemplate(this.s, def.tree);
    if (!template) return [];
    const entry = anchor.metadata ? anchor.metadata.entry : null;
    const cx = entry ? entry.cx : 0;
    const cz = entry ? entry.cz : 0;
    const yaw = anchor.rotation.y;
    const cos = Math.cos(-yaw);
    const sin = Math.sin(-yaw);
    const localX = dirX * cos - dirZ * sin;
    const localZ = dirX * sin + dirZ * cos;
    const baseAngle = Math.atan2(localZ, localX);
    const count = 3 + Math.floor(cellNoise(cx, cz, 23) * 3);
    const nodes = [];
    for (let i = 0; i < count; i += 1) {
      const node = instantiateModel(this.s, template, `frond_${anchor.name}_${i}`);
      if (!node) continue;
      node.parent = anchor;
      const phi = baseAngle + (cellNoise(cx, cz, 31 + i) - 0.5) * 2.2;
      const reach = 0.45 + cellNoise(cx, cz, 41 + i) * 1.25;
      node.position = new Vector3(Math.cos(phi) * reach, 0.03, Math.sin(phi) * reach);
      node.rotation.y = -phi + (cellNoise(cx, cz, 51 + i) - 0.5) * 0.7;
      const scale = 1.6 + cellNoise(cx, cz, 61 + i) * 0.8;
      node.scaling = new Vector3(scale, scale, scale);
      nodes.push(node);
    }
    return nodes;
  }
  felledParts(anchor) {
    if (!anchor || anchor.isDisposed()) return [];
    const prefixes = [`stump_${anchor.name}`, `log_${anchor.name}_`, `frond_${anchor.name}_`];
    return anchor.getChildren().filter((node) => prefixes.some((prefix) => node.name.startsWith(prefix)));
  }

  restoreFelled(anchor) {
    if (!anchor || anchor.isDisposed()) return;
    for (const node of this.felledParts(anchor)) node.dispose(false, false);
    if (anchor.metadata) anchor.metadata.stump = null;
    const model = anchor.metadata ? anchor.metadata.model : null;
    if (model && !model.isDisposed()) model.setEnabled(true);
  }

  markBroken(anchor, def) {
    if (anchor) anchor.metadata = { ...(anchor.metadata || {}), broken: true };
    this.brokenCount += 1;
    console.warn(`[deco] Model se nepodařilo postavit: ${def.displayName || def.model || def.tree}`);
  }

  isBlocked(cx, cz) {
    return this.blocked.has(cellKey(cx, cz));
  }

  isTreeCell(cx, cz) {
    return this.treeCells.has(cellKey(cx, cz));
  }

  releaseCell(cx, cz, anchor = null) {
    const def = anchor && anchor.metadata ? anchor.metadata.def : null;
    if (def && def.blocks === false && def.kind !== 'tree') return;
    const key = cellKey(cx, cz);
    this.blockedVersion += 1;
    const level = levelOfEntry(anchor && anchor.metadata ? anchor.metadata.entry : null);
    if (level !== 0) {
      this.blockedOn(level).delete(key);
      return;
    }
    this.blocked.delete(key);
    this.treeCells.delete(key);
    this.columnTop.delete(key);
  }

  overlaps(x, z, bodyRadius, level = 0, feetY = -Infinity, ignore = null) {
    const blocked = this.blockedOn(level);
    const ignoreKey = ignore ? entryMatchKey(ignore) : null;
    const { cx, cz } = indexToCellCoords(x, z);
    for (let ix = cx - 2; ix <= cx + 2; ix++) {
      for (let iz = cz - 2; iz <= cz + 2; iz++) {
        const shapes = blocked.get(cellKey(ix, iz));
        if (!shapes) continue;
        for (const shape of shapes) {
          if (ignore && shape.entry && (shape.entry === ignore || entryMatchKey(shape.entry) === ignoreKey)) continue;
          if (missesBody(shape.bottom, shape.top, feetY)) continue;
          const dx = x - shape.cx * CELL_SIZE - shape.offsetX;
          const dz = z - shape.cz * CELL_SIZE - shape.offsetZ;
          if (cellGap(shape, dx, dz) < bodyRadius) return true;
        }
      }
    }
    return false;
  }

  nearestContact(x, z, bodyRadius, reachOut, level = 0, feetY = -Infinity, barriersOnly = false) {
    const blocked = this.blockedOn(level);
    const { cx, cz } = indexToCellCoords(x, z);
    let best = null;
    for (let ix = cx - 2; ix <= cx + 2; ix++) {
      for (let iz = cz - 2; iz <= cz + 2; iz++) {
        const shapes = blocked.get(cellKey(ix, iz));
        if (!shapes) continue;
        for (const shape of shapes) {
          if (barriersOnly && !getDecoration(shape.entry?.key)?.furniture?.barrier) continue;
          if (missesBody(shape.bottom, shape.top, feetY)) continue;
          const dx = x - shape.cx * CELL_SIZE - shape.offsetX;
          const dz = z - shape.cz * CELL_SIZE - shape.offsetZ;
          if (shape.box) {
            const contact = boxContact(shape, dx, dz);
            const gap = contact.gap - bodyRadius;
            if (gap > reachOut || (best && gap >= best.gap)) continue;
            best = { nx: contact.nx, nz: contact.nz, gap };
            continue;
          }
          const gap = cellGap(shape, dx, dz) - bodyRadius;
          if (gap > reachOut) continue;
          if (best && gap >= best.gap) continue;
          const dist = Math.hypot(dx, dz);
          best = { nx: dx / (dist || 1), nz: dz / (dist || 1), gap };
        }
      }
    }
    return best;
  }
}

