// Část herní scény: během hraní postupně na pozadí připravuje pro grafickou kartu vzhled celého ostrova.
// Začíná u hráče, aby se hra nezasekla, když poprvé přijde na nové místo nebo do boje.
const SLICE_MS = 3;
const MAX_PENDING = 3;
const STEP_MS = 40;
const WAIT_MS = 500;
const SORT_MS = 1000;

const rest = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default {
  async warmIslandWhilePlaying() {
    if (this.editorWarmed || this.islandWarming) return;
    this.islandWarming = true;
    try {
      let direct = this.islandLooks();
      let mirrored = direct;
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
        direct = this.pendingLooks(direct, (mesh) => this.lookReady(mesh), MAX_PENDING, SLICE_MS);
        await rest(STEP_MS);
        if (this.editor.active || this.rebuildRunning) continue;
        mirrored = this.waterSystem.pendingReflections(mirrored, (list) => this.pendingLooks(list, (mesh) => mesh.isReady(true), MAX_PENDING, SLICE_MS));
        await rest(STEP_MS);
      }
      this.editorWarmed = true;
    } catch (error) {
      console.error('[start] Příprava ostrova na pozadí selhala:', error);
    } finally {
      this.islandWarming = false;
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
