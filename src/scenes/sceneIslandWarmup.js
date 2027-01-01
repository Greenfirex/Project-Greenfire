// Část herní scény: během hraní postupně na pozadí připravuje pro grafickou kartu vzhled celého ostrova.
// Začíná tím, co se objeví náhle (varování před útokem, obrysy tvorů), a pak pokračuje od hráče dál,
// aby se hra nezasekla, když si hráče všimne tvor nebo když poprvé přijde na nové místo.
import BiteMarks from '../effects/biteMarks.js';
import { createCreatureMarker } from '../utils/creatureMarker.js';
import { outlineReady } from '../utils/outlineStyle.js';

const SLICE_MS = 3;
const MAX_PENDING = 3;
const STEP_MS = 40;
const WAIT_MS = 500;
const SORT_MS = 1000;

const rest = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default {
  async warmIslandWhilePlaying() {
    if (this.engine.isWebGPU || this.editorWarmed || this.islandWarming) return;
    this.islandWarming = true;
    const marks = new BiteMarks(this.s);
    const openingEye = createCreatureMarker(this.s);
    const ready = (mesh) => this.lookReady(mesh);
    const readyMirrored = (mesh) => mesh.isReady(true);
    try {
      openingEye.scaling.y = 0.5;
      openingEye.computeWorldMatrix(true);
      marks.prepare();
      this.sunShafts.prepare();
      this.groundMist.prepare();
      await this.warmLooks([openingEye, ...marks.meshes(), this.sunShafts.mesh, this.groundMist.mesh], ready, readyMirrored);
      const outlined = this.s.meshes.filter((mesh) => mesh.renderOutline && mesh.material && mesh.subMeshes?.length);
      await this.warmLooks([...this.creatureSystem.outlinedMeshes(), ...outlined], outlineReady, outlineReady);
      await this.warmLooks(this.islandLooks(), ready, readyMirrored);
      this.editorWarmed = true;
    } catch (error) {
      console.error('[start] Příprava ostrova na pozadí selhala:', error);
    } finally {
      marks.dispose();
      openingEye.material.dispose();
      openingEye.dispose();
      this.islandWarming = false;
    }
  },

  async warmLooks(looks, ready, readyMirrored) {
    let direct = looks;
    let mirrored = looks;
    let sortedAt = -Infinity;
    while (!this.editorWarmed && (direct.length || mirrored.length)) {
      if (this.editor.active || this.rebuildRunning || document.hidden) {
        await rest(WAIT_MS);
        continue;
      }
      if (performance.now() - sortedAt > SORT_MS) {
        direct = this.nearestLooks(direct);
        mirrored = this.nearestLooks(mirrored);
        sortedAt = performance.now();
      }
      direct = this.pendingLooks(direct, ready, MAX_PENDING, SLICE_MS);
      await rest(STEP_MS);
      if (this.editor.active || this.rebuildRunning) continue;
      mirrored = this.waterSystem.pendingReflections(mirrored, (list) => this.pendingLooks(list, readyMirrored, MAX_PENDING, SLICE_MS));
      await rest(STEP_MS);
    }
  },

  nearestLooks(looks) {
    const { x, z } = this.listener();
    const distance = new Map(looks.map((mesh) => {
      const { centerWorld, radiusWorld } = mesh.getBoundingInfo().boundingSphere;
      return [mesh, Math.hypot(centerWorld.x - x, centerWorld.z - z) - radiusWorld];
    }));
    return [...looks].sort((a, b) => distance.get(a) - distance.get(b));
  },
};
