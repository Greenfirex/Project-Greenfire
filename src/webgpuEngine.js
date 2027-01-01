// WebGPU engine hry: dlouhé grafické programy překládá i sestavuje stranou a hra mezitím běží dál.
// Objekt, jehož program ještě není hotový, se na chvíli vynechá.
import { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import WebGPUTranslations from './webgpuTranslations.js';

const SHORT_PROGRAM = 8000;
const UNFINISHED = Symbol('unfinished');
const OFFSET_SHARE = 2 ** 32;

function tellLayoutsApart() {
  const layoutCode = VertexBuffer.prototype._computeHashCode;
  VertexBuffer.prototype._computeHashCode = function layoutCodeWithOffset() {
    layoutCode.call(this);
    if (this.byteOffset < this.byteStride) this.hashCode += this.byteOffset * OFFSET_SHARE;
  };
}

tellLayoutsApart();

export default class GameWebGPUEngine extends WebGPUEngine {

  constructor(canvas, options, scripts) {
    super(canvas, options);
    this.scripts = scripts;
    this.translations = new WebGPUTranslations(scripts);
    this.assembling = 0;
    this.unfinishedEffects = new WeakMap();
    this.incompleteMaps = new Set();
    this.shadowsIncomplete = false;
    this.onEndFrameObservable.add(() => this.redrawIncompleteMaps());
  }

  get programsPending() {
    return this.translations.pending + this.assembling > 0;
  }

  isUnfinished(effect) {
    return Boolean(effect && (this.unfinishedEffects.get(effect) || effect._pipelineContext?.renewing));
  }

  async initAsync() {
    const { glslang, twgsl } = this.scripts;
    await super.initAsync({ jsPath: glslang.js, wasmPath: glslang.wasm }, { jsPath: twgsl.js, wasmPath: twgsl.wasm });
    this.assembleAside(this._cacheRenderPipeline, this._device);
  }

  async _preparePipelineContextAsync(context, vertex, fragment, asRaw, rawVertex, rawFragment, rebuild, defines, varyings, key, onReady) {
    const prepareHere = () => super._preparePipelineContextAsync(context, vertex, fragment, asRaw, rawVertex, rawFragment, rebuild, defines, varyings, key, onReady);
    if (context.shaderProcessingContext.shaderLanguage !== ShaderLanguage.GLSL) return prepareHere();
    context.renewing = Boolean(context.stages);
    const head = asRaw ? '' : `#version 450\n${defines ? `${defines}\n` : ''}`;
    let codes;
    try {
      this.onBeforeShaderCompilationObservable.notifyObservers(this);
      codes = await Promise.all([
        this.translations.translate(head + vertex, 'vertex'),
        this.translations.translate(head + fragment, 'fragment'),
      ]);
    } catch (error) {
      if (this.isDisposed) return undefined;
      console.warn('[webgpu] Překlad stranou selhal, program se přeloží v hlavním vlákně.', error);
      await prepareHere();
      context.renewing = false;
      return undefined;
    }
    if (this.isDisposed) return undefined;
    context.sources = { vertex, fragment, rawVertex, rawFragment };
    context.stages = this._createPipelineStageDescriptor(...codes, ShaderLanguage.WGSL, false, false);
    context.renewing = false;
    this.onAfterShaderCompilationObservable.notifyObservers(this);
    if (context._name?.startsWith('shadowMap')) this.shadowsIncomplete = true;
    onReady();
    return undefined;
  }

  assembleAside(cache, device) {
    let program = null;
    cache._device = {
      createBindGroupLayout: (descriptor) => device.createBindGroupLayout(descriptor),
      createPipelineLayout: (descriptor) => device.createPipelineLayout(descriptor),
      createRenderPipeline: (descriptor) => {
        if (program._pipelineContext.renewing) throw UNFINISHED;
        const source = program._pipelineContext.sources?.fragment;
        if (!source || source.length < SHORT_PROGRAM) return device.createRenderPipeline(descriptor);
        return this.assemble(device, descriptor, program);
      },
    };
    const createPipeline = cache._createRenderPipeline;
    cache._createRenderPipeline = (effect, ...rest) => {
      if (effect._pipelineContext.renewing) throw UNFINISHED;
      program = effect;
      return createPipeline.call(cache, effect, ...rest);
    };
    const findPipeline = cache.getRenderPipeline;
    cache.getRenderPipeline = (...request) => {
      const found = findPipeline.apply(cache, request);
      if (!found.aside) return found;
      if (!found.pipeline) throw UNFINISHED;
      return found.pipeline;
    };
  }

  assemble(device, descriptor, effect) {
    const waiting = { aside: true, pipeline: null };
    const count = (change) => {
      this.assembling += change;
      this.unfinishedEffects.set(effect, (this.unfinishedEffects.get(effect) || 0) + change);
    };
    count(1);
    device.createRenderPipelineAsync(descriptor)
      .then((pipeline) => { waiting.pipeline = pipeline; })
      .catch((error) => {
        if (!this.isDisposed) console.error('[webgpu] Grafický program se nepodařilo sestavit:', effect.name, error);
      })
      .finally(() => count(-1));
    return waiting;
  }

  _draw(...args) {
    try {
      super._draw(...args);
    } catch (error) {
      if (error !== UNFINISHED) throw error;
      if (this._currentRenderTarget) this.incompleteMaps.add(this._currentRenderTarget);
    }
  }

  redrawIncompleteMaps() {
    if (!this.incompleteMaps.size && !this.shadowsIncomplete) return;
    for (const scene of this.scenes) {
      for (const texture of scene.textures) {
        if (!texture.isRenderTarget || texture.refreshRate !== 0) continue;
        const shadows = this.shadowsIncomplete && texture.name.endsWith('_shadowMap');
        if (shadows || this.incompleteMaps.has(texture.renderTarget)) texture.resetRefreshCounter();
      }
    }
    this.incompleteMaps.clear();
    this.shadowsIncomplete = false;
  }

  dispose() {
    this.translations.dispose();
    super.dispose();
  }
}
