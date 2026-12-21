// Část hratelné postavy: štít. V ruce leží na levém předloktí a pěst svírá poutko, jinak visí na zádech.
// Kdy je v ruce a kdy na zádech, rozhoduje scéna; tady se jen každý snímek posadí podle kostí.
// Patří k PlayerSystem (sdílí jeho this); jen ho dělí, aby hlavní soubor zůstal přehledný.
import { Vector3, Quaternion, Matrix } from '@babylonjs/core/Maths/math.vector';
import { loadModel, instantiateModel } from '../../utils/assetLoader.js';
import { smoothstep } from '../../utils/noise.js';

const SWAP_SECONDS = 0.94;
const RELEASE = 0.45;
const POCKET = 0.72;
const BLOCK_SECONDS = 0.46;

function refresh(node) {
  const chain = [];
  for (let item = node; item; item = item.parent) chain.unshift(item);
  for (const item of chain) item.computeWorldMatrix(true);
}

export default {
  setShield(model, shield, onBack) {
    this.shieldOnBack = Boolean(onBack);
    if (this.shieldOnBack || model !== this.shieldGear?.model) this.shieldBlockLeft = 0;
    const next = model && shield ? { model, shield } : null;
    if ((this.shieldGear?.model || null) === (next?.model || null)) {
      return;
    }
    if (this.leftSwap?.shield) this.finishPocket();
    this.shieldGear = next;
    if (this.shieldNode) this.shieldNode.dispose(false, false);
    this.shieldNode = null;
    this.shieldStrap?.dispose(false, false);
    this.shieldStrap = null;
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

  tryShieldBlock() {
    const chance = this.shieldGear?.shield.blockChance;
    if (!chance || this.shieldOnBack || this.leftSwap || this.torchHidden || this.dead || this.lying) return false;
    if (Math.random() >= chance) return false;
    this.shieldBlockLeft = BLOCK_SECONDS;
    return true;
  },

  raiseShield() {
    const { upper, fore, hand } = this.leftArm;
    if (!upper || !fore || !hand) return;
    const t = BLOCK_SECONDS - this.shieldBlockLeft;
    const weight = smoothstep(0, 0.09, t) * (1 - smoothstep(0.23, BLOCK_SECONDS, t));
    const recoil = smoothstep(0.09, 0.14, t) * (1 - smoothstep(0.14, 0.24, t));
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    refresh(upper);
    refresh(this.armNodes.upper);
    const inward = this.weaponSideOut(forward);
    const wrist = upper.getAbsolutePosition().add(inward.scale(0.17))
      .add(forward.scale(0.43 - 0.075 * recoil)).add(Vector3.Up().scale(0.045));
    const elbow = forward.subtract(inward.scale(0.65)).subtract(Vector3.Up());
    this.reachArm(upper, fore, hand, wrist, elbow, weight);
  },

  reachShield(swap, dt) {
    const draw = Boolean(this.offHandKey);
    swap.time += (draw ? dt : -dt) / SWAP_SECONDS;
    const t = swap.time;
    if (!swap.swapped && (draw ? t >= POCKET : t <= POCKET)) this.swapPocket(swap);
    if (t <= 0 || t >= 1 || !this.leftArm || !this.sheathFrame) {
      this.finishPocket();
      return;
    }
    const { back, hold } = this.shieldGear.shield;
    const frame = this.shieldBackFrame(back);
    if (!frame) return;
    const reach = smoothstep(0, RELEASE, t);
    const pocket = smoothstep(RELEASE, POCKET, t);
    const weight = reach * (1 - smoothstep(POCKET, 1, t));
    const grip = Vector3.FromArray(hold.grip).subtract(Vector3.FromArray(frame.anchor));
    const target = frame.at.add(frame.up.scale(grip.y)).add(frame.out.scale(grip.z));
    const arc = Math.sin(Math.PI * smoothstep(0, POCKET, t));
    const point = Vector3.Lerp(target, this.hipPoint(swap.stow), pocket)
      .add(frame.left.scale(0.29 * (1 - reach) + 0.10 * Math.sin(Math.PI * pocket)))
      .add(frame.out.scale(0.08 * arc * (1 - reach)));
    this.pocketWeight = weight;
    const pole = frame.left.add(frame.out.scale(1 - 1.6 * reach * (1 - pocket)));
    this.reachPoint(this.leftArm, point, pole, {}, null, weight);
  },

  holdShield() {
    const node = this.shieldNode;
    const gear = this.shieldGear;
    if (!node || !gear) return;
    const swap = this.leftSwap?.shield ? this.leftSwap : null;
    const inHand = (swap ? swap.time < RELEASE : !this.shieldOnBack) && Boolean(this.leftArm && this.leftSlot);
    if (inHand && this.shieldBlockLeft > 0 && !this.torchHidden) this.raiseShield();
    const parent = inHand ? this.leftSlot : this.quiverChest();
    const frame = !parent ? null : inHand ? this.shieldHandFrame(gear.shield.hold) : this.shieldBackFrame(gear.shield.back);
    const shown = Boolean(frame) && !(inHand && this.torchHidden);
    if (node.isEnabled() !== shown) node.setEnabled(shown);
    if (!this.shieldStrap && gear.shield.back.strap && this.sheathFrame?.back) {
      const chest = this.sheathFrame.back.chest;
      this.shieldStrap = this.backStrap(gear.shield.back.strap, chest, chest);
    }
    if (shown) {
      const blend = swap && inHand ? smoothstep(0, RELEASE, swap.time) : 0;
      this.placeShield(node, frame, parent, blend);
    }
  },

  shieldForearmAxis() {
    const fore = this.leftArm.fore;
    const chest = this.quiverChest();
    if (!fore || !chest) return null;
    refresh(fore);
    refresh(chest);
    const away = fore.getAbsolutePosition().subtract(chest.getAbsolutePosition());
    return Vector3.TransformNormal(away, Matrix.Invert(fore.getWorldMatrix()));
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
    const away = this.stretchShieldAxis
      ? Vector3.TransformNormal(this.stretchShieldAxis, arm.fore.getWorldMatrix())
      : elbow.subtract(chest.getAbsolutePosition());
    away.subtractInPlace(along.scale(Vector3.Dot(away, along)));
    if (away.lengthSquared() < 1e-8) return null;
    const up = along.subtract(away.normalize().scale(hold.cant || 0));
    return { at: fist, anchor: hold.grip, up, out: away };
  },

  shieldBackFrame(back) {
    const chest = this.quiverChest();
    if (!chest || !this.sheathFrame?.back) return null;
    const { left, rise, ahead } = this.backAxes(chest);
    const offset = this.quiverWear() && back.withQuiver ? back.withQuiver : back;
    const at = chest.getAbsolutePosition()
      .subtract(ahead.scale((offset.out || 0) + (this.worn.chest?.backGap || 0)))
      .subtract(rise.scale(back.drop || 0))
      .add(left.scale(offset.side || 0));
    const tilt = back.tilt || 0;
    const top = rise.scale(Math.cos(tilt)).add(left.scale(Math.sin(tilt)));
    return { at, anchor: back.anchor, up: top, out: ahead.scale(-1), left };
  },

  shieldRotation(frame) {
    const up = frame.up.normalizeToNew();
    const out = frame.out.subtract(up.scale(Vector3.Dot(frame.out, up))).normalize();
    const across = Vector3.Cross(up, out);
    const turn = Matrix.Identity();
    Matrix.FromXYZAxesToRef(across, up, out, turn);
    return Quaternion.FromRotationMatrix(turn);
  },

  placeShield(node, frame, parent, blend) {
    let rotation = this.shieldRotation(frame);
    if (blend) {
      const back = this.shieldBackFrame(this.shieldGear.shield.back);
      if (back) rotation = Quaternion.Slerp(rotation, this.shieldRotation(back), blend);
    }
    const anchor = Vector3.FromArray(frame.anchor).applyRotationQuaternion(rotation);
    const world = Matrix.Compose(Vector3.One(), rotation, frame.at.subtract(anchor));
    if (node.parent !== parent) node.parent = parent;
    refresh(parent);
    const local = world.multiply(Matrix.Invert(parent.getWorldMatrix()));
    local.decompose(node.scaling, node.rotationQuaternion, node.position);
  },
};
