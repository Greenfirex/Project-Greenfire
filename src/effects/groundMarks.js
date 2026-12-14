// Společný základ značek na zemi (míření hráče, útoky tvorů): měkký průhledný pás,
// jehož každý bod si bere výšku terénu pod sebou.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';

const LIFT = 0.07;
const MAX_STEP = 1.5;

export function makeMarkMaterial(scene, name, color, alpha) {
  const material = new StandardMaterial(name, scene);
  material.disableLighting = true;
  material.emissiveColor = color.clone();
  material.diffuseColor = Color3.Black();
  material.specularColor = Color3.Black();
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  material.zOffset = -2;
  material.alpha = alpha;
  return material;
}

export default class GroundStrip {

  constructor(scene, name, across, steps, fade, material) {
    this.rows = across.length;
    this.steps = steps;
    this.positions = new Float32Array((steps + 1) * this.rows * 3);
    const colors = [];
    const indices = [];
    for (let step = 0; step <= steps; step += 1) {
      const strength = fade ? fade(step / steps) : 1;
      for (const alpha of across) colors.push(1, 1, 1, alpha * strength);
    }
    for (let step = 0; step < steps; step += 1) {
      for (let row = 0; row < this.rows - 1; row += 1) {
        const a = step * this.rows + row;
        const b = a + this.rows;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    this.mesh = new Mesh(name, scene);
    const data = new VertexData();
    data.positions = this.positions;
    data.colors = colors;
    data.indices = indices;
    data.applyToMesh(this.mesh, true);
    this.mesh.hasVertexAlpha = true;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.material = material;
    this.mesh.isPickable = false;
    this.mesh.setEnabled(false);
  }

  lay(origin, groundAt, place) {
    let index = 0;
    for (let step = 0; step <= this.steps; step += 1) {
      for (let row = 0; row < this.rows; row += 1) {
        const [dx, dz] = place(row, step / this.steps);
        const height = groundAt(origin.x + dx, origin.z + dz) - origin.y;
        this.positions[index] = dx;
        this.positions[index + 1] = (Math.abs(height) <= MAX_STEP ? height : 0) + LIFT;
        this.positions[index + 2] = dz;
        index += 3;
      }
    }
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, this.positions);
    this.mesh.position.set(origin.x, origin.y, origin.z);
    this.mesh.setEnabled(true);
  }

  layArc(origin, groundAt, radii, facing, arc) {
    this.lay(origin, groundAt, (row, share) => {
      const angle = facing + (share - 0.5) * arc;
      return [Math.sin(angle) * radii[row], Math.cos(angle) * radii[row]];
    });
  }

  hide() {
    this.mesh.setEnabled(false);
  }

  dispose() {
    this.mesh.dispose();
  }
}
