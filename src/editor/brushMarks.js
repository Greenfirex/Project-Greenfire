// Svítivé značky v editoru u všeho, co už v mapě stojí z vybraného štětce — kroužek na zemi a sloupek světla nad ním.
// Svítí i přes terén a stromy, aby byly vidět z dálky; mapu nemění.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { MARK_COLORS } from './editorSettings.js';

const LIFT = 0.08;
const STEPS = 20;
const RIM = 0.8;
const FILL_ALPHA = 0.22;
const RIM_ALPHA = 0.95;
const BEAM_HEIGHT = 3;
const BEAM_HALF = 0.07;
const BEAM_ALPHA = 0.8;

export default class BrushMarks {

  constructor(scene) {
    this.s = scene;
    this.mesh = null;
    this.shown = null;
    this.material = new StandardMaterial('brushMarks', scene);
    this.material.disableLighting = true;
    this.material.diffuseColor = Color3.White();
    this.material.emissiveColor = Color3.White();
    this.material.specularColor = Color3.Black();
    this.material.alpha = 0.999;
    this.material.disableDepthWrite = true;
    this.material.backFaceCulling = false;
    this.material.fogEnabled = false;
  }

  show(marks, key) {
    this.clear();
    this.shown = key;
    if (!marks.length) return;
    const positions = [];
    const colors = [];
    const indices = [];
    const point = (x, y, z, alpha) => {
      positions.push(x, y, z);
      colors.push(...MARK_COLORS.brushMark, alpha);
      return positions.length / 3 - 1;
    };
    for (const { x, y, z, radius } of marks) {
      const ground = y + LIFT;
      const center = point(x, ground, z, FILL_ALPHA);
      const rings = [[RIM, FILL_ALPHA], [RIM, RIM_ALPHA], [1, RIM_ALPHA]].map(([size, alpha]) => (
        Array.from({ length: STEPS }, (_, step) => {
          const angle = (step / STEPS) * Math.PI * 2;
          return point(x + Math.cos(angle) * radius * size, ground, z + Math.sin(angle) * radius * size, alpha);
        })
      ));
      const [fill, inner, outer] = rings;
      for (let step = 0; step < STEPS; step += 1) {
        const next = (step + 1) % STEPS;
        indices.push(center, fill[step], fill[next]);
        indices.push(inner[step], outer[step], outer[next], inner[step], outer[next], inner[next]);
      }
      for (const [dx, dz] of [[BEAM_HALF, 0], [0, BEAM_HALF]]) {
        const a = point(x - dx, ground, z - dz, BEAM_ALPHA);
        const b = point(x + dx, ground, z + dz, BEAM_ALPHA);
        const c = point(x + dx, ground + BEAM_HEIGHT, z + dz, 0);
        const d = point(x - dx, ground + BEAM_HEIGHT, z - dz, 0);
        indices.push(a, b, c, a, c, d);
      }
    }
    const data = new VertexData();
    data.positions = positions;
    data.colors = colors;
    data.indices = indices;
    const mesh = new Mesh('brushMarks', this.s);
    data.applyToMesh(mesh);
    mesh.hasVertexAlpha = true;
    mesh.material = this.material;
    mesh.isPickable = false;
    mesh.renderingGroupId = 1;
    this.mesh = mesh;
  }

  clear() {
    if (this.mesh && !this.mesh.isDisposed()) this.mesh.dispose(false, false);
    this.mesh = null;
    this.shown = null;
  }
}
