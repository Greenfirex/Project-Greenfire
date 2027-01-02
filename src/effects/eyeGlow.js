// Rozžhavené oči — dvě měkké zářivé skvrny před očními důlky, které zesílí, když se tvor napřahuje k ráně.
// V klidu nehoří vůbec; barvy pošle tvor a obě záře zmizí spolu s jeho očima.
import '@babylonjs/core/Particles/webgl2ParticleSystem';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { fireParticleTexture, fireLayer } from './fireParticles.js';

const AHEAD = 0.06;
const GLOW = { boxHeight: 0, capacity: 60, rate: 0, size: [0.1, 0.14], life: [0.06, 0.1], rise: [0, 0.02], spread: 0.002, drift: 0 };
const WISP = { boxHeight: 0.01, capacity: 60, rate: 0, size: [0.04, 0.08], life: [0.15, 0.35], rise: [0.3, 0.7], spread: 0.008, drift: 0.15 };
const FULL = { glow: 130, wisp: 60, size: 1.7 };

const textureByScene = new WeakMap();

function textureFor(scene) {
  if (!textureByScene.has(scene)) textureByScene.set(scene, fireParticleTexture(scene, 'eyeGlowTexture'));
  return textureByScene.get(scene);
}

function eyeCenters(eyes) {
  const positions = eyes.getVerticesData(VertexBuffer.PositionKind);
  const half = positions.length / 2;
  return [0, half].map((from) => {
    const center = Vector3.Zero();
    for (let index = from; index < from + half; index += 3) center.addInPlaceFromFloats(positions[index], positions[index + 1], positions[index + 2]);
    return center.scale(3 / half);
  });
}

export function createEyeGlow(eyes, forward, { colors, halo }) {
  const scene = eyes.getScene();
  const texture = textureFor(scene);
  const world = eyes.computeWorldMatrix(true);
  const inverse = Matrix.Invert(world);
  const layers = eyeCenters(eyes).map((center) => {
    const spot = new TransformNode('eyeGlow', scene);
    spot.parent = eyes;
    spot.position.copyFrom(Vector3.TransformCoordinates(Vector3.TransformCoordinates(center, world).add(forward.scale(AHEAD)), inverse));
    const glow = fireLayer(scene, 'eyeGlowHalo', spot, texture, { ...GLOW, colors: halo }, Vector3.Zero());
    const wisp = fireLayer(scene, 'eyeGlowWisp', spot, texture, { ...WISP, colors }, Vector3.Zero());
    glow.start();
    wisp.start();
    spot.onDisposeObservable.add(() => {
      glow.dispose(false);
      wisp.dispose(false);
    });
    return { glow, wisp };
  });
  return {
    set(charge) {
      for (const { glow, wisp } of layers) {
        glow.emitRate = FULL.glow * Math.min(1, charge * 4);
        glow.minSize = GLOW.size[0] * charge * FULL.size;
        glow.maxSize = GLOW.size[1] * charge * FULL.size;
        wisp.emitRate = FULL.wisp * charge;
      }
    },
  };
}
