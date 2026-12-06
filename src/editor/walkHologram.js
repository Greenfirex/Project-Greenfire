// Průsvitný náhled dřevěných lávek v editoru — obrysy plošin, šikmé obdélníky schodů, čtverečky kůlů a rozkreslený návrh.
// Svítí i přes terén a stavby, aby byl vidět i okraj schovaný pod prkny.
import '@babylonjs/core/Meshes/Builders/linesBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

const LIFT = 0.04;
const GLOW = 0.25;
const KINDS = {
  deck: { rgb: [1, 0.85, 0.45], fill: 0 },
  part: { rgb: [1, 0.6, 0.25], fill: 0.2 },
  picked: { rgb: [0.2, 0.95, 1], fill: 0.35 },
  draft: { rgb: [0.35, 1, 0.55], fill: 0.4 },
  erase: { rgb: [1, 0.3, 0.25], fill: 0.4 },
};

export default class WalkHologram {

  constructor(scene) {
    this.s = scene;
    this.mesh = null;
    this.edges = null;
    this.material = new StandardMaterial('walkHologram', scene);
    this.material.disableLighting = true;
    this.material.diffuseColor = Color3.White();
    this.material.emissiveColor = new Color3(GLOW, GLOW, GLOW);
    this.material.specularColor = Color3.Black();
    this.material.alpha = 0.999;
    this.material.disableDepthWrite = true;
    this.material.backFaceCulling = false;
    this.material.fogEnabled = false;
  }

  show(rects) {
    this.clear();
    const positions = [];
    const colors = [];
    const indices = [];
    const lines = [];
    const lineColors = [];
    for (const rect of rects || []) {
      const kind = KINDS[rect.kind] || KINDS.deck;
      const ys = (rect.ys || [rect.y, rect.y, rect.y, rect.y]).map((y) => y + LIFT);
      const corners = [[rect.x0, rect.z0], [rect.x1, rect.z0], [rect.x1, rect.z1], [rect.x0, rect.z1]];
      const edge = new Color4(kind.rgb[0], kind.rgb[1], kind.rgb[2], 1);
      corners.forEach(([x, z], i) => {
        const next = (i + 1) % 4;
        const [nx, nz] = corners[next];
        lines.push([new Vector3(x, ys[i], z), new Vector3(nx, ys[next], nz)]);
        lineColors.push([edge, edge]);
      });
      if (!kind.fill) continue;
      const start = positions.length / 3;
      for (const [i, [x, z]] of corners.entries()) {
        const y = ys[i];
        positions.push(x, y, z);
        colors.push(kind.rgb[0], kind.rgb[1], kind.rgb[2], kind.fill);
      }
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
    if (positions.length) {
      const mesh = new Mesh('walkHologram', this.s);
      const data = new VertexData();
      data.positions = positions;
      data.colors = colors;
      data.indices = indices;
      data.applyToMesh(mesh);
      mesh.hasVertexAlpha = true;
      mesh.material = this.material;
      mesh.isPickable = false;
      mesh.renderingGroupId = 1;
      this.mesh = mesh;
    }
    if (!lines.length) return;
    const edges = MeshBuilder.CreateLineSystem('walkHologramEdges', { lines, colors: lineColors }, this.s);
    edges.isPickable = false;
    edges.renderingGroupId = 1;
    this.edges = edges;
  }

  clear() {
    if (this.mesh && !this.mesh.isDisposed()) this.mesh.dispose(false, false);
    if (this.edges && !this.edges.isDisposed()) this.edges.dispose(false, false);
    this.mesh = null;
    this.edges = null;
  }
}
