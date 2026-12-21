// Varování před střelou tvora na zemi. Když míří, pod hráčem slabě pulzuje kroužek; po výstřelu se
// jasný kroužek usadí tam, kam střela doletí, a vnější kruh se k němu stahuje do chvíle dopadu.
import { Color3 } from '@babylonjs/core/Maths/math.color';
import GroundStrip, { makeMarkMaterial } from './groundMarks.js';

const MARK_COLOR = new Color3(0.45, 1, 0.15);
const RADIUS = 0.5;
const RIM = 0.1;
const SEGMENTS = 36;
const ALPHA = { aim: 0.35, fly: 0.75 };
const PULSE = { rate: 7, depth: 0.35 };
const CLOSE_FROM = 2.4;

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
    ring.layArc(mark, mark.groundAt, [Math.max(0, radius - RIM), radius - RIM * 0.4, radius], 0, Math.PI * 2);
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
