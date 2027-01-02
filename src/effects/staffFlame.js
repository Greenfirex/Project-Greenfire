// Plamínky na krystalu šamanovy hole a v rukou licha (s barvami z `colors` a `halo`) — v klidu slabě hoří, při vyvolávání kouzla se rozhoří a kolem krystalu
// září velká měkká záře. Plamen se zruší sám, když zmizí hůl nebo ruka.
import '@babylonjs/core/Particles/webgl2ParticleSystem';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { fireParticleTexture, fireLayer } from './fireParticles.js';

const FLAME_GRAVITY = new Vector3(0, 0.5, 0);
const FLAME = {
  boxHeight: 0.01,
  capacity: 260,
  rate: 28,
  size: [0.03, 0.06],
  life: [0.25, 0.45],
  rise: [0.12, 0.3],
  spread: 0.015,
  drift: 0.12,
  colors: [[1, 0.9, 0.55], [1, 0.5, 0.1], [0.45, 0.1, 0.02]],
};
const HALO = {
  boxHeight: 0,
  capacity: 60,
  rate: 0,
  size: [0.22, 0.38],
  life: [0.08, 0.14],
  rise: [0, 0.02],
  spread: 0.005,
  drift: 0,
  colors: [[1, 0.7, 0.3], [1, 0.45, 0.1], [0.6, 0.15, 0.02]],
};
const CHARGE = { rate: 6, size: 2.2, rise: 2.5, haloRate: 70 };

const textureByScene = new WeakMap();

function textureFor(scene) {
  if (!textureByScene.has(scene)) textureByScene.set(scene, fireParticleTexture(scene, 'staffFlameTexture'));
  return textureByScene.get(scene);
}

export function createStaffFlame(staff, along, look = {}) {
  const scene = staff.getScene();
  const spot = new TransformNode('staffFlame', scene);
  spot.parent = staff;
  spot.position.set(0, along, 0);
  const texture = textureFor(scene);
  const flame = fireLayer(scene, 'staffFlameFire', spot, texture, { ...FLAME, colors: look.colors || FLAME.colors }, FLAME_GRAVITY);
  const halo = fireLayer(scene, 'staffFlameHalo', spot, texture, { ...HALO, colors: look.halo || HALO.colors }, Vector3.Zero());
  flame.start();
  halo.start();
  spot.onDisposeObservable.add(() => {
    flame.dispose(false);
    halo.dispose(false);
  });
  let lit = true;
  return {
    set(charge, burning) {
      if (burning !== lit) {
        lit = burning;
        if (lit) flame.start();
        else flame.stop();
      }
      const boost = lit ? charge : 0;
      flame.emitRate = FLAME.rate * (1 + (CHARGE.rate - 1) * boost);
      flame.minSize = FLAME.size[0] * (1 + (CHARGE.size - 1) * boost);
      flame.maxSize = FLAME.size[1] * (1 + (CHARGE.size - 1) * boost);
      flame.minEmitPower = FLAME.rise[0] * (1 + (CHARGE.rise - 1) * boost);
      flame.maxEmitPower = FLAME.rise[1] * (1 + (CHARGE.rise - 1) * boost);
      halo.emitRate = CHARGE.haloRate * boost;
    },
  };
}
