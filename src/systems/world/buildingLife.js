// Část staveb: co se na stavbě hýbe — vlajky, amulety a sušené byliny ve větru, a seznam míst,
// kde má něco žít (bublající kotel, světlušky). Samotné efekty kreslí PlaceLifeSystem. Patří k BuildingSystem.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';

const SWING_RANGE = 24;
const SWING_CALM = 0.045;
const SWING_WIND = 0.14;

function waveFlag(cloth, time, wind) {
  const { mesh, positions, indices, normals, flag, cols, rows, phase } = cloth;
  const step = flag.size[0] / cols;
  const gust = 0.76 + 0.28 * Math.sin(time * 1.37 + phase) + 0.16 * Math.sin(time * 2.31 - phase);
  const pressure = wind * gust;
  const tension = pressure / (0.65 + pressure);
  const dt = Math.min(0.1, Math.max(0, time - cloth.lastTime));
  cloth.lastTime = time;
  cloth.travel += dt * (2.4 + 4.6 * Math.sqrt(pressure));
  const amplitude = flag.wave / flag.size[0] * (2 + 6 * tension);
  const sag = flag.droop / flag.size[0] * 5 * (1 - tension);
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    let i = r * (cols + 1) * 3;
    for (let c = 1; c <= cols; c++) {
      const u = (c - 0.5) / cols;
      const wave = 8.3 * u - cloth.travel + 1.3 * v + 0.45 * Math.sin(4 * v + time * 1.6);
      const ripple = Math.sin(2.26 * wave - 4.2 * v + phase);
      const yaw = amplitude * ((0.32 + u) * Math.sin(wave) + 0.33 * u * ripple
        + 0.25 * Math.sin(10 * v + 3 * u + time) + 0.45 * Math.sin(time * 1.9 + phase - 2 * u));
      const pitch = -sag * (1.3 - u) + tension * u * (0.28 * Math.cos(wave) + 0.25 * u * ripple);
      const span = step * Math.cos(pitch);
      positions[i + 3] = positions[i] + flag.dir * span * Math.cos(yaw);
      positions[i + 4] = positions[i + 1] + step * Math.sin(pitch);
      positions[i + 5] = positions[i + 2] + span * Math.sin(yaw);
      i += 3;
    }
  }
  VertexData.ComputeNormals(positions, indices, normals);
  mesh.updateVerticesData(VertexBuffer.PositionKind, positions, true);
  mesh.getBoundingInfo().update(mesh.getWorldMatrix());
  mesh.updateVerticesData(VertexBuffer.NormalKind, normals);
}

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

  attachFlag(plan, sheet, mesh) {
    const positions = new Float32Array(sheet.buffer.positions);
    const normals = new Float32Array(positions.length);
    const { x, z } = Vector3.TransformCoordinates(Vector3.FromArray(positions), plan.world);
    const phase = x * 0.7 + z * 0.3;
    const cloth = { ...sheet.cloth, mesh, positions, normals, indices: sheet.buffer.indices, x, z, phase, travel: phase, lastTime: 0 };
    mesh.setVerticesData(VertexBuffer.PositionKind, positions, true);
    mesh.setVerticesData(VertexBuffer.NormalKind, normals, true);
    waveFlag(cloth, 0, 1);
    this.flags.push(cloth);
  },

  updateSwings(focus, time, wind) {
    if (!focus || focus.level) return;
    for (const cloth of this.flags) {
      if (!cloth.mesh.isEnabled() || Math.hypot(cloth.x - focus.x, cloth.z - focus.z) > SWING_RANGE) continue;
      waveFlag(cloth, time, wind);
    }
    const reach = SWING_CALM + SWING_WIND * wind;
    for (const { mesh, phase, x, z } of this.swings) {
      if (!mesh.isEnabled() || Math.hypot(x - focus.x, z - focus.z) > SWING_RANGE) continue;
      mesh.rotation.x = Math.sin(time * 1.7 + phase) * reach;
      mesh.rotation.z = Math.sin(time * 1.3 + phase * 1.7) * reach;
      mesh.freezeWorldMatrix();
    }
  },
};
