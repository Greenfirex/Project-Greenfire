// Část herní scény: při prvním otevření editoru ve WebGL připraví pro grafickou kartu vzhled celého ostrova,
// aby se jízda mapou nezasekávala na místech, která ještě nebyla vidět. Hra samotná na to nečeká.
import { LEAF_BEND_KIND } from '../utils/foliageMotion.js';

const SKIP_WINDOW_MS = 2000;
const SLICE_MS = 8;
const MAX_PENDING_LOOKS = 12;
const RETRY_MS = 16;

function appearanceKey(mesh) {
  const repeated = mesh.instances?.length > 0 || mesh.hasThinInstances;
  return [mesh.material.uniqueId, repeated, Boolean(mesh.skeleton), mesh.receiveShadows].join();
}

function bends(mesh) {
  return !mesh.isAnInstance && Boolean(mesh.material) && mesh.isVerticesDataPresent(LEAF_BEND_KIND);
}

export default {
  async warmEditorIsland() {
    if (this.engine.isWebGPU || this.editorWarmed || this.editorWarming) return;
    this.editorWarming = true;
    const skip = () => {
      this.editorWarmed = true;
      this.editorWarming = false;
      this.hideRebuildBusy();
    };
    try {
      if (!this.rebuildRunning) this.editor.hud.setBusy('Připravuji ostrov… 0 %', skip);
      await new Promise(resolve => setTimeout(resolve, SKIP_WINDOW_MS));
      if (!this.editor.active || !this.editorWarming) return;
      const looks = this.islandLooks();
      const total = looks.length * 2;
      let direct = looks;
      let mirrored = looks;
      while (this.editor.active && this.editorWarming && (direct.length || mirrored.length)) {
        if (!this.rebuildRunning) {
          const share = Math.floor((1 - (direct.length + mirrored.length) / total) * 100);
          this.editor.hud.setBusy(`Připravuji ostrov… ${share} %`, skip);
        }
        if (direct.length) direct = this.pendingLooks(direct, mesh => this.lookReady(mesh));
        else mirrored = this.waterSystem.pendingReflections(mirrored, list => this.pendingLooks(list, mesh => mesh.isReady(true)));
        if (direct.length || mirrored.length) await new Promise(resolve => setTimeout(resolve, RETRY_MS));
      }
      if (!direct.length && !mirrored.length) this.editorWarmed = true;
    } catch (error) {
      this.editorWarmed = true;
      console.error('[editor] Příprava ostrova selhala:', error);
    } finally {
      this.editorWarming = false;
      this.hideRebuildBusy();
    }
  },

  islandLooks() {
    const looks = new Map();
    const bending = new Set(this.s.meshes.filter(bends).map(mesh => mesh.material));
    for (const mesh of this.s.meshes) {
      if (mesh.isAnInstance || !mesh.material || !mesh.subMeshes?.length) continue;
      if (bending.has(mesh.material) && !bends(mesh)) continue;
      const key = appearanceKey(mesh);
      if (!looks.has(key)) looks.set(key, mesh);
    }
    return [...looks.values()];
  },

  lookReady(mesh) {
    const pass = this.engine.currentRenderPassId;
    this.engine.currentRenderPassId = this.camera.renderPassId;
    try {
      return mesh.isReady(true);
    } finally {
      this.engine.currentRenderPassId = pass;
    }
  },

  pendingLooks(list, ready, maxPending = MAX_PENDING_LOOKS, sliceMs = SLICE_MS) {
    const until = performance.now() + sliceMs;
    const waiting = [];
    let at = 0;
    while (at < list.length && waiting.length < maxPending && performance.now() < until) {
      const mesh = list[at];
      at += 1;
      if (!mesh.isDisposed() && mesh.material && !ready(mesh)) waiting.push(mesh);
    }
    return waiting.concat(list.slice(at));
  },
};
