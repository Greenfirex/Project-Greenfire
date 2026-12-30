// Barevný přehled oblastí v editoru — při štětci Oblast obarví celý ostrov podle toho, co kam patří.
// Buňky na hranici jsou sytější, aby byla čára mezi kraji vidět; mapu nemění.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { REGIONS } from '../data/catalogs/regions.js';
import { regionGrid } from '../data/maps/regionCells.js';
import { CELL_SIZE } from '../utils/gridMath.js';

const LIFT = 0.12;
const FILL = 0.3;
const BORDER = 0.75;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const CORNERS = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];

export default class RegionOverlay {

  constructor(scene) {
    this.s = scene;
    this.mesh = null;
    this.shown = null;
    this.material = new StandardMaterial('regionOverlay', scene);
    this.material.disableLighting = true;
    this.material.diffuseColor = Color3.White();
    this.material.emissiveColor = Color3.White();
    this.material.specularColor = Color3.Black();
    this.material.alpha = 0.999;
    this.material.disableDepthWrite = true;
    this.material.backFaceCulling = false;
    this.material.fogEnabled = false;
  }

  show(regions, surfaceAt) {
    if (this.mesh && this.shown === regions) return;
    this.clear();
    const grid = regionGrid(regions);
    if (!grid.size) return;
    const positions = [];
    const colors = [];
    const indices = [];
    for (const [cell, key] of grid) {
      const [cx, cz] = cell.split(',').map(Number);
      const ground = surfaceAt(cx, cz);
      if (!Number.isFinite(ground)) continue;
      const border = SIDES.some(([dx, dz]) => {
        const next = grid.get(`${cx + dx},${cz + dz}`);
        return next !== undefined && next !== key;
      });
      const start = positions.length / 3;
      for (const [dx, dz] of CORNERS) {
        positions.push((cx + dx) * CELL_SIZE, ground + LIFT, (cz + dz) * CELL_SIZE);
        colors.push(...REGIONS[key].color, border ? BORDER : FILL);
      }
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
    const data = new VertexData();
    data.positions = positions;
    data.colors = colors;
    data.indices = indices;
    const mesh = new Mesh('regionOverlay', this.s);
    data.applyToMesh(mesh);
    mesh.hasVertexAlpha = true;
    mesh.material = this.material;
    mesh.isPickable = false;
    mesh.renderingGroupId = 1;
    this.mesh = mesh;
    this.shown = regions;
  }

  clear() {
    if (this.mesh && !this.mesh.isDisposed()) this.mesh.dispose(false, false);
    this.mesh = null;
    this.shown = null;
  }
}
