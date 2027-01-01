// Překládá grafické programy pro WebGPU mimo hlavní vlákno, aby se při tom obraz nezastavil.
// Oba překladače dostane jako adresy souborů přibalených k Babylonu.
let tools = null;

async function loadTools({ glslang, twgsl }) {
  importScripts(glslang.js);
  const toSpirv = await self.glslang(glslang.wasm);
  importScripts(twgsl.js);
  const toWgsl = await self.twgsl(twgsl.wasm);
  return { toSpirv, toWgsl };
}

self.onmessage = async ({ data }) => {
  if (data.scripts) {
    tools = loadTools(data.scripts);
    return;
  }
  const { id, source, stage } = data;
  try {
    const { toSpirv, toWgsl } = await tools;
    const loose = source.includes('#define DISABLE_UNIFORMITY_ANALYSIS');
    const code = toWgsl.convertSpirV2WGSL(toSpirv.compileGLSL(source, stage), loose);
    self.postMessage({ id, code: loose ? `diagnostic(off, derivative_uniformity);\n${code}` : code });
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};
