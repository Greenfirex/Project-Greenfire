// Varování před střelou tvora na zemi. Když míří, pod hráčem slabě pulzuje kroužek; po výstřelu se
// jasný kroužek usadí tam, kam střela doletí, a vnější kruh se k němu stahuje do chvíle dopadu.
// Okraj kroužku se vlní, jako by bublal; každý bod si bere výšku terénu pod sebou.
import { Color3 } from '@babylonjs/core/Maths/math.color';
import GroundStrip, { makeMarkMaterial } from './groundMarks.js';

const MARK_COLOR = new Color3(0.45, 1, 0.15);
const RADIUS = 0.5;
const RIM = 0.1;
const SEGMENTS = 64;
const ALPHA = { aim: 0.35, fly: 0.75 };
const PULSE = { rate: 7, depth: 0.35 };
const CLOSE_FROM = 2.4;
const WOBBLE = [{ depth: 0.09, lobes: 5, rate: 3.1 }, { depth: 0.05, lobes: 9, rate: -4.7 }, { depth: 0.03, lobes: 13, rate: 6.3 }];

export default class ShotMarks {

  constructor(scene) {
    this.s = scene;
    this.aim = makeMarkMaterial(scene, 'shotMarkAimMaterial', MARK_COLOR, ALPHA.aim);
    this.fly = makeMarkMaterial(scene, 'shotMarkFlyMaterial', MARK_COLOR, ALPHA.fly);
    this.rings = [];
    this.time = 0;
  }

  ring(index) {
    if (!this.rings[index]) this.rings[index] = new GroundStrip(this.s, 'shotMark', [0, 1, 0], SEGMENTS, null, this.fly);
    return this.rings[index];
  }

  layRing(index, mark, radius, material) {
    const ring = this.ring(index);
    ring.mesh.material = material;
    const radii = [Math.max(0, radius - RIM), radius - RIM * 0.4, radius];
    const phase = index * 1.7;
    ring.lay(mark, mark.groundAt, (row, share) => {
      const angle = share * Math.PI * 2;
      const swell = WOBBLE.reduce((sum, wave) => sum + wave.depth * Math.sin(wave.lobes * angle + wave.rate * this.time + phase), 1);
      return [Math.sin(angle) * radii[row] * swell, Math.cos(angle) * radii[row] * swell];
    });
  }

  meshes() {
    return this.rings.map((ring) => ring.mesh);
  }

  update(dt, marks) {
    this.time += dt;
    this.aim.alpha = ALPHA.aim * (1 - PULSE.depth * (0.5 + 0.5 * Math.sin(this.time * PULSE.rate)));
    let used = 0;
    for (const mark of marks) {
      this.layRing(used, mark, RADIUS, mark.flying ? this.fly : this.aim);
      used += 1;
      if (!mark.flying) continue;
      this.layRing(used, mark, RADIUS * (1 + (CLOSE_FROM - 1) * (1 - mark.progress)), this.fly);
      used += 1;
    }
    for (let index = used; index < this.rings.length; index += 1) this.rings[index].hide();
  }

  dispose() {
    for (const ring of this.rings) ring.dispose();
    this.aim.dispose();
    this.fly.dispose();
  }
}
