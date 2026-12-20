// Malá světla u rostlin, které mají v katalogu dekorací `light` — přibývají a mizí spolu s rostlinou.
// Rostlinám se `sparkle` navíc dává místa pro barevné jiskřičky, aby byly vidět i ve dne.
// Jsou to jen levná světla bez stínu, aby nebrala světlo pochodni a táborákům.
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { levelOfEntry } from '../../data/maps/areaShape.js';

export default class PlantLightSystem {

  constructor(scene) {
    this.s = scene;
    this.sources = new Map();
    this.cues = [];
    this.onLightSource = null;
  }

  update(anchors, dayness, level) {
    if (!this.onLightSource) return;
    const lit = new Set();
    this.cues.length = 0;
    for (const anchor of anchors) {
      const light = anchor.metadata && anchor.metadata.def.light;
      if (!light || anchor.isDisposed() || !anchor.isEnabled()) continue;
      lit.add(anchor);
      const { sparkle } = anchor.metadata.def;
      const at = anchor.position;
      if (sparkle && levelOfEntry(anchor.metadata.entry) === level) {
        this.cues.push({ x: at.x, y: at.y + light.lift, z: at.z, width: 0.9, height: 0.9, color: sparkle });
      }
      let source = this.sources.get(anchor);
      if (!source) {
        source = {
          x: 0, y: 0, z: 0, intensity: 0, color: Color3.FromArray(light.color), range: light.range,
          shadow: 'none', level: levelOfEntry(anchor.metadata.entry), far: true, farOnly: true, room: null,
        };
        this.sources.set(anchor, source);
        this.onLightSource(source, true);
      }
      source.x = anchor.position.x;
      source.y = anchor.position.y + light.lift;
      source.z = anchor.position.z;
      source.intensity = light.day + (light.night - light.day) * (1 - dayness);
    }
    for (const [anchor, source] of this.sources) {
      if (lit.has(anchor)) continue;
      this.sources.delete(anchor);
      this.onLightSource(source, false);
    }
  }
}
