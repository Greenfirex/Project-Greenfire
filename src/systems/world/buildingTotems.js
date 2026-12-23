// Část staveb: goblinské totemy z modelu z Meshy (u šamanovy chýše a v kruhu totemů). Každý stojí na zemi pod sebou,
// nejde jím projít a tráva kolem jeho paty neroste. Patří k BuildingSystem (sdílí jeho this).
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { loadModel, instantiateModel, MODEL_SCALE } from '../../utils/assetLoader.js';

const BLOCK_BOTTOM = -5;
const BLOCK_TOP = 6;
const CLEAR_HALF = 0.7;

export default {
  buildTotem(plan, totem, index) {
    const [x, z] = totem.at;
    const scale = totem.scale || 1;
    const foot = plan.groundAt(x, z) - totem.sink * scale;
    const half = totem.block * scale;
    const clear = CLEAR_HALF * scale;
    plan.keepClear.push({ x0: x - clear, z0: z - clear, x1: x + clear, z1: z + clear });
    plan.blocks.push({ alongX: true, at: z, from: x - half, to: x + half, bottom: BLOCK_BOTTOM, top: BLOCK_TOP, half });
    loadModel(this.s, totem.model).then((template) => {
      if (!template || plan.root.isDisposed()) return;
      const node = instantiateModel(this.s, template, `${plan.name}_totem${index}`);
      if (!node) return;
      const stand = new TransformNode(`${plan.name}_totemStand${index}`, this.s);
      stand.parent = plan.root;
      stand.position.set(x, foot, z);
      stand.rotation.y = totem.yaw || 0;
      node.parent = stand;
      node.scaling.scaleInPlace(scale / MODEL_SCALE);
      for (const mesh of node.getChildMeshes()) this.addPartMesh(plan, mesh, 'lower');
    });
  },
};
