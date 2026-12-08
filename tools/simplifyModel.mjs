// Zjednoduší model bez Blenderu (meshoptimizer) a nechá textury i materiály, jak jsou.
// Smí zjednodušovat i přes švy textury, takže zabere i u modelů z Meshy, kde se Blender zastaví.
// node tools/simplifyModel.mjs <vstup.glb> <výstup.glb> [podíl trojúhelníků 0.25] [povolená odchylka 0.02]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, compactPrimitive, prune } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';

await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const [src, out, ratio = '0.25', error = '0.02'] = process.argv.slice(2);
const doc = await io.read(src);
await doc.transform(weld());
let before = 0;
let after = 0;
for (const mesh of doc.getRoot().listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    const indices = new Uint32Array(prim.getIndices().getArray());
    const positions = new Float32Array(prim.getAttribute('POSITION').getArray());
    const target = Math.floor((indices.length * Number(ratio)) / 3) * 3;
    const [result] = MeshoptSimplifier.simplify(indices, positions, 3, target, Number(error), ['Permissive']);
    prim.getIndices().setArray(result);
    compactPrimitive(prim);
    before += indices.length / 3;
    after += result.length / 3;
  }
}
await doc.transform(prune({ keepSolidTextures: true }));
await io.write(out, doc);
console.log(`${src} -> ${out}: ${before} -> ${after} trojúhelníků`);
