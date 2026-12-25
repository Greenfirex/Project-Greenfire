// Část vodního systému: pěna kolem balvanů, které stojí v moři u paty útesů.
// Balvany samotné staví skalní obklad; voda si jen pamatuje, kde jsou a jak jsou na hladině široké.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { WATER_MAX_DEPTH, waveAmpFor } from '../../utils/waterWaves.js';
import { createBoulderFoamMaterial } from './boulderFoamShader.js';

const FOAM_LIFT = 0.03;
const FOAM_MARGIN = 1.5;

export default {
  setBoulders(boulders) {
    this.clearBoulders();
    if (!boulders.length || !Number.isFinite(this.level)) return;
    this.boulders = boulders;
    const positions = [];
    const uvs = [];
    const axes = [];
    const traits = [];
    const dists = [];
    const amps = [];
    const cliffs = [];
    const indices = [];
    for (const { x, z, yaw, halfX, halfZ, seaX, seaZ, foam } of boulders) {
      const start = positions.length / 3;
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const dist = this.waveDistAt(x, z);
      const amp = waveAmpFor(this.depthAt(x, z), WATER_MAX_DEPTH);
      const cliff = this.cliffAt(x, z);
      for (const [sideX, sideZ] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const u = sideX * (halfX + FOAM_MARGIN);
        const v = sideZ * (halfZ + FOAM_MARGIN);
        positions.push(x + u * cos + v * sin, this.surfaceY + FOAM_LIFT, z - u * sin + v * cos);
        uvs.push(u, v);
        axes.push(halfX, halfZ);
        traits.push(seaX * cos - seaZ * sin, seaX * sin + seaZ * cos, foam);
        dists.push(dist);
        amps.push(amp);
        cliffs.push(cliff);
      }
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
    const mesh = new Mesh('boulderFoam', this.s);
    const data = new VertexData();
    data.positions = positions;
    data.uvs = uvs;
    data.indices = indices;
    data.applyToMesh(mesh);
    mesh.setVerticesData('foamAxes', axes, false, 2);
    mesh.setVerticesData('foamTraits', traits, false, 3);
    mesh.setVerticesData('waveDist', dists, false, 1);
    mesh.setVerticesData('waveAmp', amps, false, 1);
    mesh.setVerticesData('waveCliff', cliffs, false, 1);
    mesh.isPickable = false;
    mesh.alphaIndex = 3;
    mesh.metadata = { noReflection: true };
    mesh.material = createBoulderFoamMaterial(this.s, this.foamColor);
    mesh.setEnabled(!this.hidden);
    this.boulderFoam = mesh;
  },

  clearBoulders() {
    this.boulders = [];
    if (this.boulderFoam) this.boulderFoam.dispose(false, false);
    if (this.boulderFoam) this.boulderFoam.material.dispose(false, false);
    this.boulderFoam = null;
  },
};
