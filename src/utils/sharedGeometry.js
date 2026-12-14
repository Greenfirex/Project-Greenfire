// Sdílený tvar modelu: víc kopií (kameny a liany v různých oblastech útesu) kreslí z jedněch dat
// v grafické kartě, ale každá má vlastní seznam míst, kde stojí, a vlastní velikost pro ořez mimo záběr.
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { Geometry } from '@babylonjs/core/Meshes/geometry';

export function shareGeometry(source, target, scene) {
  const geometry = new Geometry(Geometry.RandomId(), scene);
  const count = source.getTotalVertices();
  for (const [kind, buffer] of Object.entries(source.geometry.getVertexBuffers())) {
    geometry.setVerticesBuffer(new VertexBuffer(scene.getEngine(), buffer.getWrapperBuffer(), kind, {
      useBytes: true,
      offset: buffer.byteOffset,
      stride: buffer.byteStride,
      size: buffer.getSize(),
      type: buffer.type,
      normalized: buffer.normalized,
    }), count);
  }
  geometry.setIndices(source.getIndices());
  geometry.applyToMesh(target);
  const box = source.getBoundingInfo().boundingBox;
  target.buildBoundingInfo(box.minimum, box.maximum);
  target.rawBoundingInfo = new BoundingInfo(box.minimum, box.maximum);
}
