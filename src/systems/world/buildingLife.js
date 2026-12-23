// Část staveb: co se na stavbě hýbe — amulety a sušené byliny visící na provázku, které se pohupují ve větru, a seznam míst,
// kde má něco žít (bublající kotel, světlušky). Samotné efekty kreslí PlaceLifeSystem. Patří k BuildingSystem.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

const SWING_RANGE = 24;
const SWING_CALM = 0.045;
const SWING_WIND = 0.14;

export default {
  addLife(plan, kind, points, options = {}) {
    this.life.push({ ...options, kind, points: points.map((point) => Vector3.TransformCoordinates(Vector3.FromArray(point), plan.world)) });
  },

  finishSwings(plan, material) {
    plan.swings.forEach(({ buffer, at, part }, index) => {
      const mesh = this.addMesh(plan, `swing_${index}`, buffer, material, part);
      mesh.position.fromArray(at);
      mesh.freezeWorldMatrix();
      this.swings.push({ mesh, phase: index * 1.9, x: plan.world.m[12] + at[0], z: plan.world.m[14] + at[2] });
    });
  },

  updateSwings(focus, time, wind) {
    if (!focus || focus.level) return;
    const reach = SWING_CALM + SWING_WIND * wind;
    for (const { mesh, phase, x, z } of this.swings) {
      if (!mesh.isEnabled() || Math.hypot(x - focus.x, z - focus.z) > SWING_RANGE) continue;
      mesh.rotation.x = Math.sin(time * 1.7 + phase) * reach;
      mesh.rotation.z = Math.sin(time * 1.3 + phase * 1.7) * reach;
      mesh.freezeWorldMatrix();
    }
  },
};
