// Vyvolávání kouzla — během čtení svitku se kolem rukou třpytí modrofialové jiskry a od nohou stoupají světélka;
// čím blíž konec čtení, tím jich je víc. Po skončení jiskry dohasnou a efekt se sám uklidí.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { fireParticleTexture, fireLayer } from './fireParticles.js';

const COLORS = [[0.8, 0.74, 1], [0.5, 0.38, 1], [0.12, 0.05, 0.4]];
const HAND = {
  boxHeight: 0.04,
  capacity: 220,
  rate: 120,
  size: [0.035, 0.085],
  life: [0.35, 0.75],
  rise: [0.05, 0.15],
  spread: 0.05,
  drift: 0.6,
  colors: COLORS,
};
const GROUND = {
  boxHeight: 0,
  capacity: 360,
  rate: 200,
  size: [0.045, 0.1],
  life: [0.9, 1.4],
  rise: [0.5, 0.9],
  spread: 0.45,
  drift: 0.08,
  colors: COLORS,
};
const START_SHARE = 0.5;
const FADE_SECONDS = 1.4;

const textureByScene = new WeakMap();

function textureFor(scene) {
  if (!textureByScene.has(scene)) textureByScene.set(scene, fireParticleTexture(scene, 'spellCastingTexture'));
  return textureByScene.get(scene);
}

export function createSpellCasting(holder, hands) {
  const scene = holder.getScene();
  const texture = textureFor(scene);
  const layer = (name, follow, cfg, gravity) => {
    const point = new TransformNode(name, scene);
    return { cfg, follow, point, system: fireLayer(scene, name, point, texture, cfg, gravity) };
  };
  const layers = [
    ...hands.filter(Boolean).map((hand, index) => layer(`spellCastingHand${index}`, hand, HAND, new Vector3(0, 0.3, 0))),
    layer('spellCastingGround', holder, GROUND, Vector3.Zero()),
  ];
  const place = () => {
    for (const { follow, point } of layers) {
      if (!follow.isDisposed()) point.position.copyFrom(follow.getAbsolutePosition());
    }
  };
  place();
  let stopped = false;
  let fadeLeft = 0;
  for (const layer of layers) {
    layer.system.emitRate = layer.cfg.rate * START_SHARE;
    layer.system.start();
  }
  return {
    update(seconds, progress) {
      place();
      if (stopped) {
        fadeLeft -= seconds;
        return;
      }
      const share = START_SHARE + (1 - START_SHARE) * Math.max(0, Math.min(1, progress));
      for (const layer of layers) layer.system.emitRate = layer.cfg.rate * share;
    },
    stop() {
      if (stopped) return;
      stopped = true;
      fadeLeft = FADE_SECONDS;
      for (const layer of layers) layer.system.stop();
    },
    done() {
      return stopped && fadeLeft <= 0;
    },
    dispose() {
      for (const { system, point } of layers) {
        system.dispose(false);
        point.dispose();
      }
    },
  };
}
