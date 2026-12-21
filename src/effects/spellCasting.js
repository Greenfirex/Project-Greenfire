// Vyvolávání kouzla — během čtení svitku se kolem rukou třpytí jiskry v barvě kouzla (bez barvy modrofialové) a od nohou
// stoupají světélka; čím blíž konec čtení, tím jich je víc. Jiskry umí běžet u víc postav naráz (hráč a jeho dvojník v okně postavy),
// každá s vlastní vrstvou kamery. Po skončení dohasnou a efekt se sám uklidí.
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
};
const START_SHARE = 0.5;
const FADE_SECONDS = 1.4;

const textureByScene = new WeakMap();

function textureFor(scene) {
  if (!textureByScene.has(scene)) textureByScene.set(scene, fireParticleTexture(scene, 'spellCastingTexture'));
  return textureByScene.get(scene);
}

function resolve(follow) {
  const node = typeof follow === 'function' ? follow() : follow;
  return node && !node.isDisposed() ? node : null;
}

export function createSpellCasting(scene, bodies, colors = COLORS) {
  const texture = textureFor(scene);
  const layer = (name, follow, cfg, gravity, layerMask) => {
    const point = new TransformNode(name, scene);
    const system = fireLayer(scene, name, point, texture, { ...cfg, colors }, gravity);
    if (layerMask !== undefined) system.layerMask = layerMask;
    return { cfg, follow, point, system };
  };
  const layers = bodies.flatMap(({ holder, hands, layerMask }, body) => [
    ...hands.map((hand, index) => layer(`spellCastingHand${body}_${index}`, hand, HAND, new Vector3(0, 0.3, 0), layerMask)),
    layer(`spellCastingGround${body}`, holder, GROUND, Vector3.Zero(), layerMask),
  ]);
  const place = () => {
    for (const { follow, point } of layers) {
      const node = resolve(follow);
      if (node) point.position.copyFrom(node.getAbsolutePosition());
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
