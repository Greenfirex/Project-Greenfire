// Stavební díly zarostlých ruin (zdi, oblouky, sloupy, dlaždice) z jednoho modelu.
// Vybrané díly postaví na místa a slije do jednoho kusu; používají to stavby i dekorace.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';

export function ruinParts(template) {
  return new Map(template.getChildMeshes().map((mesh) => [mesh.name, { mesh, data: VertexData.ExtractFromMesh(mesh) }]));
}

export function mergeRuinParts(scene, name, panels, kit, home = Vector3.Zero()) {
  const total = panels.reduce((sum, { key }) => sum + kit.get(key).data.positions.length / 3, 0);
  const merged = new VertexData();
  merged.positions = new Float32Array(total * 3);
  merged.normals = new Float32Array(total * 3);
  merged.uvs = new Float32Array(total * 2);
  merged.colors = new Float32Array(total * 4);
  merged.indices = [];
  const point = new Vector3();
  let start = 0;
  for (const { key, size, turn, at, shade } of panels) {
    const { data } = kit.get(key);
    const count = data.positions.length / 3;
    for (let i = 0; i < count; i += 1) {
      point.set(data.positions[i * 3] * size.x, data.positions[i * 3 + 1] * size.y, data.positions[i * 3 + 2] * size.z);
      Vector3.TransformNormalToRef(point, turn, point);
      point.addInPlace(at).subtractInPlace(home).toArray(merged.positions, (start + i) * 3);
      point.set(data.normals[i * 3] / size.x, data.normals[i * 3 + 1] / size.y, data.normals[i * 3 + 2] / size.z);
      Vector3.TransformNormalToRef(point, turn, point);
      point.normalize().toArray(merged.normals, (start + i) * 3);
      merged.colors.set([shade, shade, shade, 1], (start + i) * 4);
    }
    merged.uvs.set(data.uvs, start * 2);
    for (const index of data.indices) merged.indices.push(start + index);
    start += count;
  }
  const mesh = new Mesh(name, scene);
  merged.applyToMesh(mesh);
  const source = kit.get(panels[0].key).mesh;
  mesh.material = source.material;
  mesh.sideOrientation = source.sideOrientation;
  return mesh;
}
