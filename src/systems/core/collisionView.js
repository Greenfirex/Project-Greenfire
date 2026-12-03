// Zobrazení kolizí pro ladění (F7): stěny staveb červeně, místo „uvnitř“ (zmizí střecha, postava se přikrčí) žlutě
// a dosah těla postavy modrým kruhem, který jde s ní. Kreslí se přes všechno, aby bylo vidět i skrz listí a zdi.
import '@babylonjs/core/Meshes/Builders/linesBuilder';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

const LIFT = 0.05;
const RING_SIDES = 40;
const ON_TOP = 1;
const COLORS = {
  wall: new Color4(1, 0.2, 0.15, 1),
  inside: new Color4(1, 0.85, 0.1, 1),
  body: new Color4(0.2, 0.75, 1, 1),
};

export default class CollisionView {
  constructor(scene) {
    this.s = scene;
    this.lines = null;
    this.ring = null;
    this.observer = null;
  }

  get active() {
    return Boolean(this.ring);
  }

  show(shapes, bodyRadius, bodyAt) {
    this.hide();
    const lines = shapes.map((shape) => shape.points.map(([x, y, z]) => new Vector3(x, y + LIFT, z)));
    const colors = shapes.map((shape) => shape.points.map(() => COLORS[shape.kind]));
    if (lines.length) this.lines = this.overlay(MeshBuilder.CreateLineSystem('collisionView', { lines, colors }, this.s));
    const points = Array.from({ length: RING_SIDES + 1 }, (_, i) => {
      const turn = (i / RING_SIDES) * Math.PI * 2;
      return new Vector3(Math.cos(turn) * bodyRadius, LIFT, Math.sin(turn) * bodyRadius);
    });
    this.ring = this.overlay(MeshBuilder.CreateLines('collisionViewBody', { points, colors: points.map(() => COLORS.body) }, this.s));
    this.observer = this.s.onBeforeRenderObservable.add(() => {
      const at = bodyAt();
      if (at) this.ring.position.copyFrom(at);
    });
  }

  overlay(mesh) {
    mesh.renderingGroupId = ON_TOP;
    mesh.isPickable = false;
    return mesh;
  }

  hide() {
    if (this.observer) this.s.onBeforeRenderObservable.remove(this.observer);
    if (this.lines) this.lines.dispose();
    if (this.ring) this.ring.dispose();
    this.observer = null;
    this.lines = null;
    this.ring = null;
  }
}
