// Výchozí režim WebGPU používá pro herní materiály místní překladače přibalené k Babylonu.
import '@babylonjs/core/Engines/WebGPU/Extensions/engine.dynamicTexture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { PBRBaseMaterial } from '@babylonjs/core/Materials/PBR/pbrBaseMaterial';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import glslangJs from '@babylonjs/core/assets/glslang/glslang.js?url';
import glslangWasm from '@babylonjs/core/assets/glslang/glslang.wasm?url';
import twgslJs from '@babylonjs/core/assets/twgsl/twgsl.js?url';
import twgslWasm from '@babylonjs/core/assets/twgsl/twgsl.wasm?url';
import GameWebGPUEngine from './webgpuEngine.js';

const address = (url) => new URL(url, location.href).href;
const SCRIPTS = {
  glslang: { js: address(glslangJs), wasm: address(glslangWasm) },
  twgsl: { js: address(twgslJs), wasm: address(twgslWasm) },
};

export async function createWebGPU(canvas, options) {
  if (!navigator.gpu) throw new Error('Prohlížeč nebo ovladač grafické karty WebGPU nepodporuje.');
  const engine = new GameWebGPUEngine(canvas, { ...options, antialias: false, setMaximumLimits: true }, SCRIPTS);
  try {
    await engine.initAsync();
  } catch (error) {
    engine.dispose();
    throw error;
  }
  StandardMaterial.ForceGLSL = true;
  PBRBaseMaterial.ForceGLSL = true;
  ShadowGenerator.ForceGLSL = true;
  return engine;
}
