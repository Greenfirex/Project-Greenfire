// Volitelný režim WebGPU používá pro herní materiály místní překladače přibalené k Babylonu.
import { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine';
import '@babylonjs/core/Engines/WebGPU/Extensions/engine.dynamicTexture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { PBRBaseMaterial } from '@babylonjs/core/Materials/PBR/pbrBaseMaterial';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import glslangJs from '@babylonjs/core/assets/glslang/glslang.js?url';
import glslangWasm from '@babylonjs/core/assets/glslang/glslang.wasm?url';
import twgslJs from '@babylonjs/core/assets/twgsl/twgsl.js?url';
import twgslWasm from '@babylonjs/core/assets/twgsl/twgsl.wasm?url';

export async function createWebGPU(canvas, options) {
  const engine = new WebGPUEngine(canvas, { ...options, antialias: false, setMaximumLimits: true });
  try {
    await engine.initAsync(
      { jsPath: glslangJs, wasmPath: glslangWasm },
      { jsPath: twgslJs, wasmPath: twgslWasm },
    );
  } catch (error) {
    engine.dispose();
    throw error;
  }
  StandardMaterial.ForceGLSL = true;
  PBRBaseMaterial.ForceGLSL = true;
  ShadowGenerator.ForceGLSL = true;
  return engine;
}
