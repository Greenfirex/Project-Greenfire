// Část hratelné postavy: svitek v levé ruce při čtení kouzla — postava svírá spodní roli v pěsti napříč dlaní,
// pergamen stojí nahoru a míří k obličeji, horní okraj je odkloněný, aby se na něj dalo shora dívat.
// Kresbu kouzla přidá effects/scrollInk.js. Model bere z hotových modelů jídla v ruce (prefetchMeal), takže zahřátý svitek je v ruce hned.
// Patří k PlayerSystem (sdílí jeho this); kdy se čte, řídí scéna.
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { instantiateModel } from '../../utils/assetLoader.js';
import { inkScroll, turnScrollInk, lightScrollInk } from '../../effects/scrollInk.js';

const ROLL = { y: 0.02, radius: 0.02, half: 0.09 };
const SCROLL_GRIP_AT = 0.75;
const SCROLL_PALM_DEPTH = 0.012;
const SCROLL_UPRIGHT = 0.5;
const SCROLL_LEAN = 0.65;
const SCROLL_FINGER_PAD = 0.008;

export default {
  holdScroll(hold, spellKey) {
    this.dropScroll();
    if (!hold || !hold.model) return;
    const token = {};
    this.scrollToken = token;
    const build = (template) => {
      if (this.scrollToken !== token) return;
      const node = instantiateModel(this.s, template, 'playerScroll');
      if (!node) return;
      node.scaling.scaleInPlace(hold.scale || 1);
      if (!node.rotationQuaternion) node.rotationQuaternion = new Quaternion();
      this.scrollInk = inkScroll(node, spellKey);
      this.scrollNode = node;
      this.placeScroll();
    };
    const ready = this.mealTemplates ? this.mealTemplates.get(hold.model) : undefined;
    if (ready !== undefined) build(ready);
    else this.prefetchMeal(hold).then(build);
  },

  dropScroll() {
    this.scrollToken = null;
    if (!this.scrollNode) return;
    this.scrollNode.dispose(false, false);
    this.scrollNode = null;
    this.scrollInk = [];
  },

  lightScroll(progress) {
    lightScrollInk(this.scrollInk, progress);
  },

  placeScroll() {
    const node = this.scrollNode;
    if (!node) return;
    const hand = this.craftPose && this.leftArm && this.headSlot ? this.palmFrame() : null;
    node.setEnabled(Boolean(hand));
    if (!hand) return;
    const scale = node.absoluteScaling.x || 1;
    const radius = ROLL.radius * scale;
    const channel = Vector3.Lerp(hand.wrist, hand.knuckle, SCROLL_GRIP_AT).add(hand.palm.scale(radius + SCROLL_PALM_DEPTH));
    let across = hand.thumbward.clone();
    const up = hand.palm.scale(1 - SCROLL_UPRIGHT).add(Vector3.Up().scale(SCROLL_UPRIGHT));
    up.subtractInPlace(across.scale(Vector3.Dot(up, across)));
    if (up.lengthSquared() < 1e-8) return;
    up.normalize();
    let front = Vector3.Cross(across, up);
    this.refreshNode(this.headSlot);
    if (Vector3.Dot(front, this.headSlot.getAbsolutePosition().subtract(channel)) < 0) {
      across = across.scale(-1);
      front = front.scale(-1);
    }
    const top = up.scale(Math.cos(SCROLL_LEAN)).subtract(front.scale(Math.sin(SCROLL_LEAN)));
    const facing = front.scale(Math.cos(SCROLL_LEAN)).add(up.scale(Math.sin(SCROLL_LEAN)));
    Quaternion.RotationQuaternionFromAxisToRef(across, top, facing, node.rotationQuaternion);
    turnScrollInk(this.scrollInk, across.y >= 0);
    node.setAbsolutePosition(channel.subtract(top.scale(ROLL.y * scale)));
    const reach = radius + SCROLL_FINGER_PAD;
    this.wrapFingers(hand, (point) => {
      const offset = point.subtract(channel);
      const along = Vector3.Dot(offset, across);
      if (Math.abs(along) > ROLL.half * scale) return false;
      return offset.subtract(across.scale(along)).length() < reach;
    }, true);
  },
};
