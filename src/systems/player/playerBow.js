// Část hratelné postavy: luk. Tasený je v levé pěsti, jinak visí šikmo na zádech. Při výstřelu se tětiva natáhne k pravé ruce
// a je na ní nasazený šíp. Animace z Meshy střílí bokem (luk míří do strany od směru, kam postava kouká), o kolik, se měří na paži.
// Postava se k boku stáčí plynule při natahování, při střelbě za sebou bokem zůstane a čelem k cíli se vrátí až po chvíli
// bez výstřelu nebo hned, když se rozejde.
// Patří k PlayerSystem (sdílí jeho this); kdy je luk tasený a kdy se střílí, řídí scéna.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { smoothstep } from '../../utils/noise.js';
import { createBow } from '../../effects/bowModel.js';
import { createArrow, ARROW_LENGTH } from '../../effects/arrowShot.js';
import { TOOL_TYPES, ITEM_TYPES } from '../../data/catalogs/items.js';
import { angleGap } from '../../utils/angles.js';

const BOW_CURL = 1.0;
const DRAW_CURL = 0.7;
const NOCK_SHARE = 0.45;
const BACK = { out: 0.14, aside: -0.08, tilt: 0.35, drop: -0.28, turn: 0.05 };
const AIM_LEARN = 0.5;
const ARM_STRAIGHT = 0.25;
const HANG = { from: 0.5, full: 0.85 };
const SIDE_TURN_TIME = 0.35;
const SIDE_HOLD = 1.5;

function refresh(node) {
  const chain = [];
  for (let item = node; item; item = item.parent) chain.unshift(item);
  for (const item of chain) item.computeWorldMatrix(true);
}

export default {
  setBow(state, toolKey = null) {
    const next = state || null;
    if (this.bowState === next) return;
    this.bowState = next;
    const tool = TOOL_TYPES[toolKey];
    if (tool && tool.bow) {
      const ammo = ITEM_TYPES[tool.bow.ammo];
      this.bowModelUrl = tool.file || null;
      this.arrowModelUrl = ammo ? ammo.model || null : null;
    }
    if (!next) {
      if (this.bowModel) this.bowModel.setEnabled(false);
      this.placeNockedArrow(null, null);
      return;
    }
    if (!this.bowModel) this.bowModel = createBow(this.s, this.bowModelUrl);
    this.bowModel.setEnabled(true);
  },

  aimBowAt(x, z) {
    if (!this.root || this.root.isDisposed() || this.seat) return;
    const dx = x - this.root.position.x;
    const dz = z - this.root.position.z;
    if (dx * dx + dz * dz < 0.0001) return;
    this.bowLoosed = false;
    this.bowAim = Math.atan2(dx, dz);
    this.facing = this.bowAim;
  },

  steerBow(dt) {
    if (!Number.isFinite(this.bowAim)) return;
    const shooting = this.strikeAnim === 'bowShot' && this.strikeTimer > 0;
    if (this.bowState !== 'hand' || (!shooting && this.wantsMove())) {
      this.bowAim = null;
      this.bowSide = 0;
      this.bowHold = 0;
      return;
    }
    this.bowHold = shooting ? SIDE_HOLD : Math.max(0, this.bowHold - dt);
    const wanted = this.bowHold > 0 ? 1 : 0;
    const step = dt / SIDE_TURN_TIME;
    this.bowSide = wanted ? Math.min(1, this.bowSide + step) : Math.max(0, this.bowSide - step);
    this.facing = this.bowAim - this.bowYaw() * smoothstep(0, 1, this.bowSide);
    if (!wanted && this.bowSide <= 0) this.bowAim = null;
  },

  bowYaw() {
    if (Number.isFinite(this.bowYawValue)) return this.bowYawValue;
    const left = this.leftArm && this.leftArm.upper;
    const right = this.armNodes && this.armNodes.upper;
    if (!left || !right) return 0;
    refresh(left);
    refresh(right);
    const side = left.getAbsolutePosition().subtract(right.getAbsolutePosition());
    this.bowYawValue = angleGap(this.bodyFacing, Math.atan2(side.x, side.z));
    return this.bowYawValue;
  },

  bowRelease() {
    this.bowLoosed = true;
    const arm = this.leftArm;
    if (!arm || !arm.upper || !arm.hand) return this.bowGripAt ? this.bowGripAt.clone() : null;
    refresh(arm.hand);
    const reach = arm.hand.getAbsolutePosition().subtract(arm.upper.getAbsolutePosition());
    if (Math.hypot(reach.x, reach.z) > ARM_STRAIGHT) {
      const yaw = this.bowYaw();
      const measured = angleGap(this.bodyFacing, Math.atan2(reach.x, reach.z));
      this.bowYawValue = yaw + angleGap(yaw, measured) * AIM_LEARN;
    }
    return this.bowGripAt ? this.bowGripAt.clone() : arm.hand.getAbsolutePosition().clone();
  },

  bowDrawing() {
    if (this.bowState !== 'hand' || this.strikeAnim !== 'bowShot' || this.strikeTimer <= 0 || this.bowLoosed || !this.strikeTotal) return false;
    return 1 - this.strikeTimer / this.strikeTotal >= NOCK_SHARE;
  },

  placeBow(dt) {
    this.steerBow(dt);
    const bow = this.bowModel;
    if (!bow || !this.bowState || !this.root) return;
    if (this.bowState === 'hand') this.holdBowInHand(bow);
    else this.carryBowOnBack(bow);
  },

  holdBowInHand(bow) {
    const arm = this.leftArm;
    if (!arm || !arm.fore || !arm.hand) return;
    refresh(arm.hand);
    const grip = this.closeFist(BOW_CURL, arm) || arm.hand.getAbsolutePosition().clone();
    const along = arm.hand.getAbsolutePosition().subtract(arm.fore.getAbsolutePosition()).normalize();
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const hang = smoothstep(HANG.from, HANG.full, Math.abs(along.y));
    const across = Vector3.Up().subtract(along.scale(along.y));
    if (across.lengthSquared() < 0.04) across.copyFrom(Vector3.Up());
    const up = Vector3.Lerp(across.normalize(), Vector3.Up(), hang).normalize();
    const ahead = Vector3.Lerp(along, forward, hang);
    bow.place(grip, up, ahead);
    this.bowGripAt = grip.clone();
    const nock = this.bowDrawing() && this.armNodes ? this.closeFist(DRAW_CURL, this.armNodes) : null;
    bow.pull(nock);
    this.placeNockedArrow(nock, grip);
  },

  carryBowOnBack(bow) {
    const spine = this.idleNodes ? this.idleNodes.spine : [];
    const chest = spine[spine.length - 1];
    if (!chest) return;
    refresh(chest);
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const right = new Vector3(forward.z, 0, -forward.x);
    const up = Vector3.Up().scale(Math.cos(BACK.tilt)).add(right.scale(Math.sin(BACK.tilt)));
    const at = chest.getAbsolutePosition()
      .subtract(forward.scale(BACK.out))
      .add(right.scale(BACK.aside));
    at.y -= BACK.drop;
    const across = Vector3.Cross(forward, up).normalize();
    const ahead = across.scale(Math.cos(BACK.turn)).subtract(forward.scale(Math.sin(BACK.turn)));
    bow.place(at, up, ahead);
    bow.pull(null);
    this.placeNockedArrow(null, null);
  },

  placeNockedArrow(nock, grip) {
    const arrow = this.nockArrow;
    const dir = nock && grip ? grip.subtract(nock) : null;
    const length = dir ? dir.length() : 0;
    if (length < 0.05) {
      if (arrow) arrow.setEnabled(false);
      return;
    }
    if (!arrow) this.nockArrow = createArrow(this.s, { trail: false, model: this.arrowModelUrl });
    this.nockArrow.setEnabled(true);
    dir.scaleInPlace(1 / length);
    const tip = nock.add(dir.scale(ARROW_LENGTH));
    this.nockArrow.place(tip.x, tip.y, tip.z, dir.x, dir.y, dir.z);
  },
};
