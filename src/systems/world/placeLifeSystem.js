// Drobný život kolem staveb — zelená pára a bublinky nad kotlem.
// Místa dostane od scény ze staveb; efekty běží jen v blízkosti postavy a v podzemí se vypnou.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { fireLayer, fireParticleTexture } from '../../effects/fireParticles.js';

const RANGE = 30;
const STEAM = { capacity: 50, rate: 14, size: [0.25, 0.6], life: [1.1, 2], rise: [0.35, 0.6], boxHeight: 0.02, drift: 0.12, colors: [[0.1, 0.26, 0.07], [0.07, 0.2, 0.06], [0.02, 0.07, 0.02]] };
const BUBBLES = { capacity: 24, rate: 12, size: [0.05, 0.12], life: [0.25, 0.6], rise: [0.1, 0.35], boxHeight: 0.02, drift: 0.1, colors: [[0.55, 1, 0.35], [0.35, 0.9, 0.2], [0.1, 0.4, 0.05]] };

export default class PlaceLifeSystem {

  constructor(scene) {
    this.s = scene;
    this.time = 0;
    this.places = [];
    this.glow = null;
  }

  clear() {
    for (const place of this.places) for (const layer of place.layers) layer.dispose(false);
    this.places = [];
  }

  build(spots) {
    this.clear();
    for (const { kind, points: [at], radius } of spots) {
      if (kind !== 'cauldron') continue;
      const layers = [
        this.layer('cauldronSteam', at, { ...STEAM, spread: radius * 0.7 }, 0.1),
        this.layer('cauldronBubbles', at, { ...BUBBLES, spread: radius * 0.75 }, -1),
      ];
      this.places.push({ at, layers, near: false });
    }
  }

  layer(name, at, cfg, gravity) {
    if (!this.glow) this.glow = fireParticleTexture(this.s, 'placeLifeGlow');
    const layer = fireLayer(this.s, name, at.clone(), this.glow, cfg, new Vector3(0, gravity, 0));
    layer.metadata = { particleLevel: 0 };
    return layer;
  }

  update(dt, focus) {
    this.time += dt;
    for (const place of this.places) {
      const near = Boolean(focus) && !focus.level && Math.hypot(place.at.x - focus.x, place.at.z - focus.z) < RANGE;
      if (near === place.near) continue;
      place.near = near;
      for (const layer of place.layers) (near ? layer.start() : layer.stop());
    }
  }
}
