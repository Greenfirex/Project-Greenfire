// Část scény: drobná zvířata na ozdobu (krabi, ještěrky, papoušci, rackové, motýli) — kde žijí, kdy se schovají a co ukáže myš.
// Patří ke GameScene (sdílí její this); chování každého druhu řeší jeho vlastní systém.
import { Ray } from '@babylonjs/core/Culling/ray';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import CrabSystem from '../systems/creatures/crabSystem.js';
import LizardSystem from '../systems/creatures/lizardSystem.js';
import ParrotSystem from '../systems/creatures/parrotSystem.js';
import GullSystem from '../systems/creatures/gullSystem.js';
import ButterflySystem from '../systems/creatures/butterflySystem.js';
import FeatherBurst from '../effects/featherBurst.js';
import { getDecoration } from '../data/catalogs/decorations.js';
import { lookOf } from '../utils/animalLooks.js';
import { CRAB } from '../data/catalogs/crabs.js';
import { LIZARD } from '../data/catalogs/lizards.js';
import { PARROT } from '../data/catalogs/parrots.js';
import { GULL } from '../data/catalogs/gulls.js';
import { BUTTERFLY } from '../data/catalogs/butterflies.js';

const COVER_MATCH = 0.3;
const PERCH_RAYS = 9;
const PERCH_DROP = 14;
const PERCH_TURN = 2.4;
const TREE_PERCH_MIN = 2.6;
const ROCK_PERCH_MIN = 0.25;

export default {
  setupSmallAnimals(scene) {
    this.crabSystem = new CrabSystem(scene);
    this.crabSystem.onBurst = (x, y, z, scale, seconds) => this.sandBursts.burst(x, y, z, scale, seconds);
    this.lizardSystem = new LizardSystem(scene);
    this.parrotSystem = new ParrotSystem(scene);
    this.parrotSystem.onCall = (x, z, alarm) => this.hearBird(x, z, (distance, lateral) => this.audioSystem.playParrot(distance, lateral, alarm));
    this.gullSystem = new GullSystem(scene);
    this.gullSystem.onCall = (x, z, alarm) => this.hearBird(x, z, (distance, lateral) => this.audioSystem.playGull(distance, lateral, alarm));
    for (const birds of [this.parrotSystem, this.gullSystem]) {
      birds.onWings = (x, z, strength) => this.hearBird(x, z, (distance, lateral) => this.audioSystem.playParrotWings(distance, lateral, strength));
    }
    this.featherBurst = new FeatherBurst(scene);
    this.parrotSystem.onScatter = ({ x, ground, z, seed }) => this.featherBurst.burst(x, ground, z, this.waterDayness(), lookOf(PARROT.colors, seed).paints);
    this.gullSystem.onScatter = ({ x, ground, z }) => this.featherBurst.burst(x, ground, z, this.waterDayness(), GULL.feathers);
    this.bloomPoint = new Vector3();
    this.butterflySystem = new ButterflySystem(scene);
    this.smallAnimals = [
      { system: this.crabSystem, def: CRAB },
      { system: this.lizardSystem, def: LIZARD },
      { system: this.parrotSystem, def: PARROT },
      { system: this.gullSystem, def: GULL },
      { system: this.butterflySystem, def: BUTTERFLY, ignoresPointer: true },
    ];
    for (const { system } of this.smallAnimals) system.onReady = () => this.refreshReflectionExclusions();
  },

  refreshSmallAnimals() {
    const level = this.mapLayout && Number.isFinite(this.mapLayout.waterLevel) ? this.mapLayout.waterLevel : null;
    const groundAt = (x, z) => this.terrainSystem.heightAt(x, z);
    const playerAt = () => (this.playerSystem.root ? this.playerSystem.root.position : null);
    this.crabSystem.create(
      this.mapLayout,
      level,
      groundAt,
      (cx, cz) => this.terrainSystem.floorKeyAt(cx, cz) === CRAB.sandFloor,
      playerAt,
    );
    this.lizardSystem.create(this.mapLayout, {
      groundAt,
      playerAt,
      floorAt: (cx, cz) => this.terrainSystem.floorKeyAt(cx, cz),
      isFree: (x, z, radius) => this.smallAnimalFits(x, z, radius),
      coverStands: (cover) => this.coverStands(cover),
    });
    const birdTools = {
      groundAt,
      playerAt: () => (this.playerSystem.level < 0 || this.editor.active ? null : playerAt()),
      isFree: (x, z, radius) => this.smallAnimalFits(x, z, radius),
      perchPoints: (site) => this.perchPoints(site),
    };
    this.parrotSystem.create(this.mapLayout, birdTools);
    this.gullSystem.create(this.mapLayout, {
      ...birdTools,
      pierSpot: (x, z, radius) => this.pierSpot(x, z, radius),
      seaRocks: () => this.waterSystem.boulders,
      rockPerches: (rock) => this.boulderDressSystem.perchesOn(rock, this.waterSystem.level),
    });
    this.butterflySystem.create(this.mapLayout, {
      groundAt,
      playerAt,
      isFree: (x, z, radius) => this.smallAnimalFits(x, z, radius),
      bloomTop: (bloom, pick) => this.bloomTop(bloom, pick),
    });
  },

  smallAnimalFits(x, z, radius) {
    if (this.waterDepthAt(x, z) > 0 || this.onBuildingDeck(x, z, 0)) return false;
    const ground = this.terrainSystem.heightAt(x, z);
    if (this.buildingSystem.wallGapAt(x, z, ground) < radius) return false;
    return !this.decoSystem.overlaps(x, z, radius, 0, ground);
  },

  pierSpot(x, z, radius) {
    const deck = this.buildingSystem.deckAt(x, z);
    if (!deck || this.buildingSystem.wallGapAt(x, z, deck.y) < radius || this.decoSystem.overlaps(x, z, radius, 0, deck.y)) return null;
    return { x, y: deck.y, z };
  },

  coverStands(place) {
    return Boolean(this.standingAnchor(place));
  },

  standingAnchor({ x, z, key }) {
    return this.decoSystem.nodes.find((node) => node && !node.isDisposed() && node.isEnabled(false)
      && node.metadata?.entry?.key === key
      && Math.abs(node.position.x - x) < COVER_MATCH && Math.abs(node.position.z - z) < COVER_MATCH) || null;
  },

  perchPoints(site) {
    const isTree = site.kind === 'tree';
    if (isTree && !this.decoSystem.isTreeCell(site.cx, site.cz)) return [];
    const anchor = this.standingAnchor(site);
    if (!anchor || !anchor.metadata.model) return [];
    if (site.anchor === anchor) return site.points;
    const { min, max } = anchor.getHierarchyBoundingVectors(true);
    const meshes = anchor.getChildMeshes().filter((mesh) => mesh.getTotalIndices() > 0);
    const least = anchor.position.y + (isTree ? TREE_PERCH_MIN : ROCK_PERCH_MIN);
    const down = new Vector3(0, -1, 0);
    const points = [];
    for (let index = 0; index < PERCH_RAYS; index += 1) {
      const reach = 0.32 * Math.sqrt((index + 0.5) / PERCH_RAYS);
      const x = (min.x + max.x) / 2 + Math.cos(index * PERCH_TURN) * reach * (max.x - min.x);
      const z = (min.z + max.z) / 2 + Math.sin(index * PERCH_TURN) * reach * (max.z - min.z);
      const ray = new Ray(new Vector3(x, max.y + 1, z), down, PERCH_DROP);
      const heights = meshes.map((mesh) => ray.intersectsMesh(mesh)).filter((hit) => hit.hit).map((hit) => hit.pickedPoint.y);
      const y = Math.max(...heights, -Infinity);
      if (y > least) points.push({ x, y, z });
    }
    site.anchor = anchor;
    site.points = points;
    return points;
  },

  bloomTop(bloom, pick) {
    if (!getDecoration(bloom.key).flower) {
      const points = this.perchPoints(bloom);
      return points[Math.floor(pick * points.length)] || null;
    }
    const anchor = this.standingAnchor(bloom);
    if (!anchor || !anchor.metadata.model) return null;
    let top = null;
    for (const mesh of anchor.getChildMeshes()) {
      const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
      if (!positions) continue;
      const world = mesh.computeWorldMatrix(true);
      for (let index = 0; index < positions.length; index += 3) {
        const point = Vector3.TransformCoordinatesFromFloatsToRef(positions[index], positions[index + 1], positions[index + 2], world, this.bloomPoint);
        if (!top || point.y > top.y) top = { x: point.x, y: point.y, z: point.z };
      }
    }
    return top;
  },

  hearBird(x, z, play) {
    const ear = this.listener();
    if (ear.level < 0) return;
    const dx = x - ear.x;
    const dz = z - ear.z;
    const view = this.camera.getViewMatrix().m;
    play(Math.hypot(dx, dz), dx * view[0] + dz * view[8]);
  },

  updateSmallAnimals(dt) {
    this.crabSystem.update(dt);
    const { target } = this.cameraSystem;
    const badTimeFor = ({ dayFrom, rainLimit }) => !this.editor.active
      && (this.waterDayness() < dayFrom || this.weatherSystem.mix().rain > rainLimit);
    const badTime = badTimeFor(LIZARD);
    this.lizardSystem.update(dt, target, badTime);
    this.butterflySystem.update(dt, target, badTimeFor(BUTTERFLY));
    const mood = { quiet: badTime, fight: Boolean(this.playerSystem.inCombat?.()) };
    this.parrotSystem.update(dt, target, mood);
    this.gullSystem.update(dt, target, mood);
    this.audioSystem.nearbyParrots = this.parrotSystem.nearby;
  },

  smallAnimalAt(x, y) {
    let found = null;
    for (const { system, def, ignoresPointer } of this.smallAnimals) {
      if (ignoresPointer) continue;
      if (found) system.clearHover();
      else if (system.hoverAt(x, y)) found = def;
    }
    return found;
  },

  clearSmallAnimalHover() {
    for (const { system } of this.smallAnimals) system.clearHover();
  },

  setSmallAnimalOutlines(visible) {
    for (const { system } of this.smallAnimals) system.setOutlineVisible(visible);
  },

  smallAnimalMeshes() {
    return this.smallAnimals.flatMap(({ system }) => [system.mesh, system.outline]);
  },
};
