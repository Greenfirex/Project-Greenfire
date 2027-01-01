// Obrys, který drží stejnou pózu jako zvíře — Babylon kreslí obrys vlastním programem bez našeho pohybu,
// takže by obkreslil klidový model (u papouška sedící i letící tvar najednou).
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { outlineVertexShader } from '@babylonjs/core/Shaders/outline.vertex';
import '@babylonjs/core/Shaders/outline.fragment';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';

const POSE_FROM = 'vec3 offsetPosition=';
const BODY_FROM = 'void main(void)';
const poses = new WeakMap();
const prepared = new WeakSet();

export function poseOutline(scene, mesh, pose) {
  const shader = `${pose.attribute}Outline`;
  ShaderStore.ShadersStore[`${shader}VertexShader`] = outlineVertexShader.shader
    .replace(BODY_FROM, `#ifndef UV1\nattribute vec2 uv;\n#endif\n${pose.definitions}\n${pose.time ? `uniform float ${pose.time};` : ''}\n${BODY_FROM}`)
    .replace(POSE_FROM, `${pose.code}\n${POSE_FROM}`);
  poses.set(mesh, { ...pose, shader });
  prepareRenderer(scene.getOutlineRenderer());
}

function prepareRenderer(renderer) {
  if (prepared.has(renderer)) return;
  prepared.add(renderer);
  const usual = renderer.isReady.bind(renderer);
  renderer.isReady = (subMesh, useInstances, renderPassId) => {
    const pose = poses.get(subMesh.getMesh());
    if (!pose) return usual(subMesh, useInstances, renderPassId);
    return Object.getPrototypeOf(renderer).isReady.call(posedRenderer(renderer, pose), subMesh, useInstances, renderPassId);
  };
}

function posedRenderer(renderer, pose) {
  const engine = renderer.scene.getEngine();
  const createEffect = (name, options) => {
    const effect = engine.createEffect({ vertex: pose.shader, fragment: name }, {
      ...options,
      shaderLanguage: ShaderLanguage.GLSL,
      attributes: [...new Set([...options.attributes, VertexBuffer.UVKind, pose.attribute])],
      uniformsNames: pose.time ? [...options.uniformsNames, pose.time] : options.uniformsNames,
    }, engine);
    if (pose.time) effect.onBindObservable.add(() => effect.setFloat(pose.time, performance.now() / 1000));
    return effect;
  };
  return Object.create(renderer, { scene: { value: { getEngine: () => ({ createEffect }) } } });
}
