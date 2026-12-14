// Značky míření na zemi. Nablízko: tenký srpek na konci dosahu, který při úderu zesvětlí. Luk: přerušovaná čára
// k místu, kam šíp doletí (ohnivá koule má stejnou v oranžové). Kroužek leží pod každým tvorem, kterého rána nebo šíp zasáhne.
import { Color3 } from '@babylonjs/core/Maths/math.color';
import GroundStrip, { makeMarkMaterial } from './groundMarks.js';

const AIM_COLOR = new Color3(1, 0.88, 0.62);
const EDGE_ALPHA = 0.5;
const FLASH_ALPHA = 0.95;
const FLASH_FADE = 0.3;
const RING_ALPHA = 0.75;
const SEGMENTS = 48;
const RING_SEGMENTS = 32;
const EDGE_DEPTH = 0.34;
const EDGE_CORE = 0.07;
const END_FADE = 0.7;
const LINE_ALPHA = 0.55;
const LINE_START = 0.8;
const LINE_WIDTH = 0.05;
const DASH = 0.35;
const DASH_GAP = 0.25;

export default class AimMarks {

  constructor(scene, color = AIM_COLOR) {
    this.s = scene;
    this.edgeMaterial = makeMarkMaterial(scene, 'aimEdgeMaterial', color, EDGE_ALPHA);
    this.ringMaterial = makeMarkMaterial(scene, 'aimRingMaterial', color, RING_ALPHA);
    const fade = (share) => Math.pow(Math.max(0, Math.sin(Math.PI * share)), END_FADE);
    this.edge = new GroundStrip(scene, 'aimEdge', [0, 1, 0], SEGMENTS, fade, this.edgeMaterial);
    this.lineMaterial = makeMarkMaterial(scene, 'aimLineMaterial', color, LINE_ALPHA);
    this.dashes = [];
    this.rings = [];
    this.flash = 0;
  }

  ring(index) {
    if (!this.rings[index]) this.rings[index] = new GroundStrip(this.s, 'aimRing', [0, 1, 0], RING_SEGMENTS, null, this.ringMaterial);
    return this.rings[index];
  }

  dash(index) {
    if (!this.dashes[index]) this.dashes[index] = new GroundStrip(this.s, 'aimDash', [0, 1, 0], 3, null, this.lineMaterial);
    return this.dashes[index];
  }

  layLine(view) {
    const dx = view.end.x - view.x;
    const dz = view.end.z - view.z;
    const length = Math.hypot(dx, dz) - view.end.radius;
    const facing = Math.atan2(dx, dz);
    const sin = Math.sin(facing);
    const cos = Math.cos(facing);
    let count = 0;
    for (let start = LINE_START; start + DASH <= length; start += DASH + DASH_GAP) {
      const middle = start + DASH / 2;
      const origin = { x: view.x, y: view.groundAt(view.x + sin * middle, view.z + cos * middle), z: view.z };
      this.dash(count).lay(origin, view.groundAt, (row, share) => {
        const along = start + DASH * share;
        const side = (row - 1) * LINE_WIDTH;
        return [sin * along + cos * side, cos * along - sin * side];
      });
      count += 1;
    }
    this.hideDashes(count);
  }

  hideDashes(from = 0) {
    for (let index = from; index < this.dashes.length; index += 1) this.dashes[index].hide();
  }

  meshes() {
    return [this.edge, ...this.dashes, ...this.rings].map((strip) => strip.mesh);
  }

  pulse() {
    this.flash = 1;
  }

  update(dt, view) {
    if (!view) {
      this.edge.hide();
      this.hideDashes();
      for (const ring of this.rings) ring.hide();
      this.flash = 0;
      return;
    }
    if (view.end) {
      this.edge.hide();
      this.flash = 0;
      this.layLine(view);
    } else {
      const { reach, groundAt } = view;
      this.hideDashes();
      this.edge.layArc(view, groundAt, [Math.max(0, reach - EDGE_DEPTH), reach - EDGE_CORE, reach], view.facing, view.arc);
      this.flash = Math.max(0, this.flash - dt / FLASH_FADE);
      this.edgeMaterial.alpha = EDGE_ALPHA + (FLASH_ALPHA - EDGE_ALPHA) * this.flash;
    }
    view.targets.forEach((target, index) => {
      const radii = [target.radius * 0.7, target.radius * 0.92, target.radius * 1.08];
      this.ring(index).layArc(target, target.groundAt, radii, 0, Math.PI * 2);
    });
    for (let index = view.targets.length; index < this.rings.length; index += 1) this.rings[index].hide();
  }
}
