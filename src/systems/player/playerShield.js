// Část hratelné postavy: štít. V ruce leží na levém předloktí a pěst svírá poutko, jinak visí na zádech.
// Kdy je v ruce a kdy na zádech, rozhoduje scéna; tady se jen každý snímek posadí podle kostí.
// Patří k PlayerSystem (sdílí jeho this); jen ho dělí, aby hlavní soubor zůstal přehledný.
import { Vector3, Quaternion, Matrix } from '@babylonjs/core/Maths/math.vector';
import { loadModel, instantiateModel } from '../../utils/assetLoader.js';

function refresh(node) {
  const chain = [];
  for (let item = node; item; item = item.parent) chain.unshift(item);
  for (const item of chain) item.computeWorldMatrix(true);
}

export default {
  setShield(model, shield, onBack) {
    this.shieldOnBack = Boolean(onBack);
    const next = model && shield ? { model, shield } : null;
    if ((this.shieldGear?.model || null) === (next?.model || null)) {
      this.shieldGear = next;
      return;
    }
    this.shieldGear = next;
    if (this.shieldNode) this.shieldNode.dispose(false, false);
    this.shieldNode = null;
    if (!next) return;
    loadModel(this.s, model).then((template) => {
      if (!template || this.shieldGear !== next || this.shieldNode) return;
      const node = instantiateModel(this.s, template, 'playerShield');
      if (!node) return;
      node.rotationQuaternion = Quaternion.Identity();
      for (const mesh of node.getChildMeshes()) {
        mesh.isPickable = false;
        mesh.receiveShadows = true;
      }
      this.shieldNode = node;
    });
  },

  holdShield() {
    const node = this.shieldNode;
    const gear = this.shieldGear;
    if (!node || !gear) return;
    const inHand = !this.shieldOnBack && Boolean(this.leftArm && this.leftSlot);
    const parent = inHand ? this.leftSlot : this.quiverChest();
    const frame = !parent ? null : inHand ? this.shieldHandFrame(gear.shield.hold) : this.shieldBackFrame(gear.shield.back);
    const shown = Boolean(frame) && !(inHand && this.torchHidden);
    if (node.isEnabled() !== shown) node.setEnabled(shown);
    if (shown) this.placeShield(node, frame, parent);
  },

  shieldHandFrame(hold) {
    const arm = this.leftArm;
    for (const item of [arm.upper, arm.fore, arm.hand, this.leftSlot]) {
      if (item) item.computeWorldMatrix(true);
    }
    const fist = this.closeFist(hold.curl || 0, arm, hold.joints);
    const chest = this.quiverChest();
    if (!fist || !arm.fore || !chest) return null;
    refresh(chest);
    const wrist = arm.hand.getAbsolutePosition();
    const elbow = arm.fore.getAbsolutePosition();
    const along = wrist.subtract(elbow).normalize();
    const away = wrist.add(elbow).scale(0.5).subtract(chest.getAbsolutePosition());
    away.subtractInPlace(along.scale(Vector3.Dot(away, along)));
    if (away.lengthSquared() < 1e-8) return null;
    return { at: fist, anchor: hold.grip, up: along, out: away };
  },

  shieldBackFrame(back) {
    const chest = this.quiverChest();
    if (!chest || !this.sheathFrame) return null;
    const { hips, side, up, forward } = this.sheathFrame;
    refresh(hips);
    refresh(chest);
    const toWorld = (local) => Vector3.TransformNormal(local, hips.getWorldMatrix()).normalize();
    const [right, rise, ahead] = [toWorld(side), toWorld(up), toWorld(forward)];
    const at = chest.getAbsolutePosition()
      .subtract(ahead.scale(back.out || 0))
      .subtract(rise.scale(back.drop || 0))
      .add(right.scale(back.side || 0));
    const tilt = back.tilt || 0;
    const top = rise.scale(Math.cos(tilt)).add(right.scale(Math.sin(tilt)));
    return { at, anchor: back.anchor, up: top, out: ahead.scale(-1) };
  },

  placeShield(node, frame, parent) {
    const up = frame.up.normalizeToNew();
    const out = frame.out.subtract(up.scale(Vector3.Dot(frame.out, up))).normalize();
    const across = Vector3.Cross(up, out);
    const turn = Matrix.Identity();
    Matrix.FromXYZAxesToRef(across, up, out, turn);
    const anchor = Vector3.TransformNormal(Vector3.FromArray(frame.anchor || [0, 0, 0]), turn);
    const rotation = Quaternion.FromRotationMatrix(turn);
    const world = Matrix.Compose(Vector3.One(), rotation, frame.at.subtract(anchor));
    if (node.parent !== parent) node.parent = parent;
    refresh(parent);
    const local = world.multiply(Matrix.Invert(parent.getWorldMatrix()));
    local.decompose(node.scaling, node.rotationQuaternion, node.position);
  },
};
