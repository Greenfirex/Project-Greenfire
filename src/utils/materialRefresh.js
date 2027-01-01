// Zrychlení Babylonu: změna materiálu obnoví jen objekty, které ho používají.
// Babylon kvůli ní jinak pokaždé projde celou scénu, a nový efekt uprostřed boje pak hru zdrží.
import { Material } from '@babylonjs/core/Materials/material';

export function refreshOnlyOwnMeshes() {
  const refreshWholeScene = Material.prototype._markAllSubMeshesAsDirty;
  Material.prototype._markAllSubMeshesAsDirty = function refreshOwnMeshes(refresh) {
    const scene = this.getScene();
    if (scene.blockMaterialDirtyMechanism || this._blockDirtyMechanism) return;
    const isDefault = scene._hasDefaultMaterial && scene.defaultMaterial === this;
    if (!this.meshMap || isDefault || scene.multiMaterials.length) {
      refreshWholeScene.call(this, refresh);
      return;
    }
    for (const mesh of this.getBindedMeshes()) {
      for (const part of mesh.subMeshes || []) {
        if (part.getMaterial() !== this) continue;
        for (const wrapper of part._drawWrappers) {
          if (wrapper?.defines?.markAllAsDirty && wrapper.materialContext === this._materialContext) refresh(wrapper.defines);
        }
      }
    }
  };
}
