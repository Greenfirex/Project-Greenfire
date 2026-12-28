// Část herní scény: při prvním otevření editoru připraví pro grafickou kartu vzhled celého ostrova,
// aby se jízda mapou nezasekávala na místech, která ještě nebyla vidět. Hra samotná na to nečeká.
import { releaseFrame } from '../utils/assetLoader.js';

const SLICE_MS = 60;

function appearanceKey(mesh) {
  const repeated = mesh.instances?.length > 0 || mesh.hasThinInstances;
  return [mesh.material.uniqueId, repeated, Boolean(mesh.skeleton), mesh.receiveShadows].join();
}

export default {
  async warmEditorIsland() {
    if (this.editorWarmed || this.editorWarming) return;
    this.editorWarming = true;
    let skipped = false;
    const skip = () => { skipped = true; };
    try {
      const looks = this.islandLooks();
      const total = looks.length * 2;
      let direct = looks;
      let mirrored = looks;
      while (this.editor.active && !skipped && (direct.length || mirrored.length)) {
        if (!this.rebuildRunning) {
          const share = Math.floor((1 - (direct.length + mirrored.length) / total) * 100);
          this.editor.hud.setBusy(`Připravuji ostrov… ${share} %`, skip);
        }
        direct = this.pendingLooks(direct, (mesh) => this.lookReady(mesh));
        await releaseFrame();
        mirrored = this.waterSystem.pendingReflections(mirrored, (list) => this.pendingLooks(list, (mesh) => mesh.isReady(true)));
        await releaseFrame();
      }
      this.editorWarmed = skipped || (!direct.length && !mirrored.length);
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
    for (const mesh of this.s.meshes) {
      if (mesh.isAnInstance || !mesh.material || !mesh.subMeshes?.length) continue;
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

  pendingLooks(list, ready) {
    const until = performance.now() + SLICE_MS;
    const waiting = [];
    let at = 0;
    while (at < list.length && performance.now() < until) {
      const mesh = list[at];
      at += 1;
      if (!mesh.isDisposed() && mesh.material && !ready(mesh)) waiting.push(mesh);
    }
    return [...list.slice(at), ...waiting];
  },
};
