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
import { skillStage } from '../../data/catalogs/skills.js';
import { angleGap } from '../../utils/angles.js';

const DRAW_CURL = 0.7;
const NOCK_SHARE = 0.45;
const TAKE_ARROW = 0.42;
const BACK = { out: 0.17, aside: -0.08, tilt: 0.35, drop: -0.28, turn: 0.05 };
const AIM_LEARN = 0.5;
const ARM_STRAIGHT = 0.25;
const HANG = { from: 0.5, full: 0.85 };
const SIDE_TURN_TIME = 0.35;
const SIDE_HOLD = 1.5;
const BOW_STRIDE = 0.96;
const BOW_STEP_FADE = 24;
const SWAP_SECONDS = 0.96;
const STANCE = { fade: 0.28, turn: 0.32, slant: 0.85, hand: [-0.06, -0.34, 0.36] };
const SHOULDER_PATH = [
  [0.09, -0.39, 0.14],
  [0.16, -0.35, 0.18],
  [0.29, -0.17, 0.25],
  [0.31, 0.10, 0.24],
  [0.22, 0.25, 0.16],
  [0.13, 0.27, 0.08],
  [-0.04, 0.20, -0.06],
  [-0.06, 0.22, -0.11],
  [0.10, 0.31, -0.04],
  [0.32, 0.20, 0.15],
  [0.38, 0.03, 0.25],
  [0.29, -0.19, 0.3],
  [0.16, -0.35, 0.21],
  [0.09, -0.39, 0.14],
].map((point) => Vector3.FromArray(point));

function refresh(node) {
  const chain = [];
  for (let item = node; item; item = item.parent) chain.unshift(item);
  for (const item of chain) item.computeWorldMatrix(true);
}

export default {
  setBow(state, toolKey = null, animate = false) {
    const next = state || null;
    if (this.bowState === next) return;
    if (!animate || !next || !this.bowState) this.bowTravel = next === 'hand' && !this.mealStage ? SWAP_SECONDS : 0;
    this.bowState = next;
    const tool = TOOL_TYPES[toolKey];
    if (tool && tool.bow) {
      const ammo = ITEM_TYPES[tool.bow.ammo];
      this.bowModelUrl = tool.file || null;
      this.bowCarrySpec = tool.bow.carry || null;
      this.bowGripSpec = tool.bow.grip || {};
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

  bowMeshes() {
    const meshes = this.bowModel?.root.isEnabled() ? this.bowModel.root.getChildMeshes() : [];
    if (this.nockArrow?.root.isEnabled()) meshes.push(...this.nockArrow.meshes());
    return meshes;
  },

  bowSwapLeft() {
    if (!this.bowState || this.mealStage || this.drinkState || this.craftPose) return 0;
    return this.bowState === 'hand' ? SWAP_SECONDS - this.bowTravel : this.bowTravel;
  },

  tickBow(dt) {
    this.bowStep.scaleInPlace(Math.exp(-dt * BOW_STEP_FADE));
    if (!this.bowState) return;
    if (this.dead || this.lying || this.seat || this.drinkState || this.craftPose) {
      this.bowTravel = 0;
      return;
    }
    if (this.bowState === 'hand' && !this.mealStage) {
      this.bowTravel = Math.min(SWAP_SECONDS, this.bowTravel + dt);
    } else this.bowTravel = Math.max(0, this.bowTravel - dt);
  },

  walkWithBow(dt, walkSpeed) {
    if (this.bowState !== 'hand' || this.bowLoosed) return;
    const { bowWalkPace, bowWalkCost } = skillStage('bow', this.skillLevel?.('bow'));
    if (!bowWalkPace || (bowWalkCost > 0 && !this.canWalkWithBow?.())) return;
    const move = this.inputDirection();
    if (!move) return;
    const { x, z } = this.root.position;
    if (!this.moveAlong(move, walkSpeed * bowWalkPace, dt)) return;
    const dx = this.root.position.x - x;
    const dz = this.root.position.z - z;
    const distance = Math.hypot(dx, dz);
    if (distance < 1e-6) return;
    this.bowWalkDrain = bowWalkCost;
    this.bowPhase = (this.bowPhase + distance / BOW_STRIDE) % 1;
    const phase = (this.bowPhase + 0.25) % 1;
    const across = (0.25 - Math.abs(phase - 0.5)) * BOW_STRIDE / distance;
    const blend = 1 - Math.exp(-dt * BOW_STEP_FADE);
    this.bowStep.x += dx * across * blend;
    this.bowStep.z += dz * across * blend;
    this.bowStep.y += Math.sin(phase * 2 * Math.PI) * 0.075 * blend;
    this.updateHome();
    this.updateFootprints(dt, false);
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
    const taking = this.bowTravel >= SWAP_SECONDS && this.bowState === 'hand' && this.strikeAnim === 'bowShot'
      && this.strikeTimer > 0 && !this.bowLoosed && this.strikeTotal > 0
      && 1 - this.strikeTimer / this.strikeTotal >= TAKE_ARROW * NOCK_SHARE;
    if (this.arrowInHand !== taking) {
      this.arrowInHand = taking;
      this.showQuiverArrows();
    }
    if (!bow || !this.bowState || !this.root) return;
    if (this.bowTravel >= SWAP_SECONDS) {
      this.carryBowLow(dt);
      this.holdBowInHand(bow);
    } else if (this.bowTravel > 0 && this.leftArm && this.armNodes) {
      this.moveBowOverShoulder(bow, dt);
    } else {
      this.bowGripAt = null;
      this.carryBowOnBack(bow);
    }
  },

  moveBowOverShoulder(bow, dt) {
    const arm = this.leftArm;
    const path = SHOULDER_PATH;
    const last = path.length - 1;
    const step = this.bowTravel / SWAP_SECONDS * last;
    const index = Math.min(last - 1, Math.floor(step));
    const take = smoothstep(6, 8, step);
    const reach = smoothstep(0, 2, step) * (1 - smoothstep(last - 2, last, step));
    if (step > 10) this.carryBowLow(dt);
    refresh(arm.upper);
    refresh(this.armNodes.upper);
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const out = this.weaponSideOut(forward).scale(-1);
    const offset = Vector3.CatmullRom(path[Math.max(0, index - 1)], path[index], path[index + 1], path[Math.min(last, index + 2)], step - index);
    const wrist = arm.upper.getAbsolutePosition().add(out.scale(offset.x)).add(Vector3.Up().scale(offset.y)).add(forward.scale(offset.z));
    const pole = out.scale(1.5).add(forward.scale(0.5 - take)).subtract(Vector3.Up().scale(take));
    this.reachArm(arm.upper, arm.fore, arm.hand, wrist, pole, reach);
    const back = this.bowBackPose();
    if (!back) return;
    const up = Vector3.Lerp(back.up, this.carriedBowUp(forward), take).normalize();
    const ahead = Vector3.Lerp(back.ahead, forward, take);
    const close = smoothstep(4, 7, step);
    const grip = this.bowHandGrip(up, close);
    const along = Vector3.Dot(grip.subtract(back.at), back.up);
    const slide = along * (1 - smoothstep(6, 10, step));
    const at = Vector3.Lerp(back.at, grip.subtract(up.scale(slide)), take);
    bow.place(at, up, ahead);
    bow.pull(null);
    this.placeNockedArrow(null, null);
  },

  standWithBow(dt) {
    if (this.currentKey === 'bowShot' && this.hipsNode?.parent && this.bowStep.lengthSquared() > 0.00001) {
      const lift = Math.min(0.085, this.bowStep.length() * 1.4);
      this.shiftHipsOverFeet(new Vector3(0, lift, 0), 0, null, 0, this.bowStep);
    }
    const ready = this.bowState === 'hand' && this.bowTravel >= SWAP_SECONDS && this.currentKey === 'idle'
      && !this.mealStage && !this.drinkState && !this.craftPose && !this.dead && !this.lying && !this.seat
      && this.pickupTimer <= 0 && this.strikeTimer <= 0 && this.useTimer <= 0;
    this.bowStance = Math.max(0, Math.min(1, this.bowStance + (ready ? dt : -dt) / STANCE.fade));
    if (!this.bowStance || !this.idleNodes || !this.armNodes || !this.leftArm) return;
    const { spine, head } = this.idleNodes;
    const arm = this.armNodes;
    if (!spine.length || !arm.upper || !arm.fore || !arm.hand || !this.leftArm.upper) return;
    refresh(arm.upper);
    refresh(this.leftArm.upper);
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const side = this.weaponSideOut(forward);
    const turn = Math.sign(Vector3.Cross(forward, side).y) * STANCE.turn * this.bowStance;
    for (const bone of spine) this.turnBone(bone, Vector3.Up(), turn / spine.length);
    this.turnBone(head, Vector3.Up(), -turn);
    refresh(arm.upper);
    const belt = arm.upper.getAbsolutePosition().subtract(side.scale(0.06)).add(forward.scale(0.24));
    belt.y -= 0.35;
    this.reachArm(arm.upper, arm.fore, arm.hand, belt, side.subtract(forward), this.bowStance * 0.85);
  },

  carryBowLow(dt) {
    const spec = this.bowCarrySpec;
    const arm = this.leftArm;
    const shooting = this.strikeAnim === 'bowShot' && this.strikeTimer > 0;
    const calm = Boolean(spec) && !shooting && this.pickupTimer <= 0 && !this.lying && !this.dead && !this.seat;
    const step = dt / ((spec && spec.fade) || 0.2);
    this.bowCarry = Math.max(0, Math.min(1, (this.bowCarry || 0) + (calm ? step : -step)));
    if (!this.bowCarry || !spec || !arm || !arm.upper) return;
    refresh(arm.hand);
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const out = this.armNodes && this.armNodes.upper
      ? arm.upper.getAbsolutePosition().subtract(this.armNodes.upper.getAbsolutePosition())
      : new Vector3(-forward.z, 0, forward.x);
    out.y = 0;
    out.subtractInPlace(forward.scale(Vector3.Dot(out, forward))).normalize();
    const [side, down, ahead] = spec.hand.map((value, i) => value + (STANCE.hand[i] - value) * this.bowStance);
    const point = arm.upper.getAbsolutePosition()
      .add(out.scale(side))
      .add(Vector3.Up().scale(down))
      .add(forward.scale(ahead));
    const pole = forward.scale(-1).add(out.scale(spec.elbowOut || 0));
    this.reachPoint(arm, point, pole, this.bowGripSpec, null, (spec.hold || 1) * this.bowCarry);
  },

  carriedBowUp(forward) {
    const lean = (this.bowCarrySpec && this.bowCarrySpec.lean) || 0;
    const up = Vector3.Up().scale(Math.cos(lean)).add(forward.scale(Math.sin(lean)));
    if (!this.bowStance || !this.armNodes?.upper || !this.leftArm?.upper) return up;
    const slant = STANCE.slant * this.bowStance;
    return up.scale(Math.cos(slant)).add(this.weaponSideOut(forward).scale(Math.sin(slant))).normalize();
  },

  turnFistToBow(arm, wanted, weight) {
    if (!arm.gripFront || !arm.gripBack) return;
    refresh(arm.gripFront);
    refresh(arm.gripBack);
    const tube = arm.gripFront.getAbsolutePosition().subtract(arm.gripBack.getAbsolutePosition()).normalize();
    const axis = Vector3.Cross(tube, wanted);
    if (axis.lengthSquared() < 1e-8) return;
    const angle = Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(tube, wanted))));
    this.turnBone(arm.hand, axis.normalize(), angle * weight);
    refresh(arm.hand);
  },

  reachForQuiver() {
    const arm = this.armNodes;
    const quiver = this.quiver;
    if (!quiver?.node || !this.quiverArrows || !arm?.upper || !arm.fore || !arm.hand) return;
    if (this.strikeAnim !== 'bowShot' || this.strikeTimer <= 0 || !this.strikeTotal || this.bowLoosed) return;
    const progress = (1 - this.strikeTimer / this.strikeTotal) / NOCK_SHARE;
    if (progress >= 1) return;
    const arrow = quiver.arrows[Math.min(this.quiverArrows, quiver.arrows.length) - 1];
    if (!arrow) return;
    refresh(arrow.root);
    refresh(arm.upper);
    refresh(this.leftArm.upper);
    const tail = Vector3.TransformCoordinates(new Vector3(0, 0, -ARROW_LENGTH), arrow.root.getWorldMatrix());
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const out = this.weaponSideOut(forward);
    const lift = smoothstep(0.45, 0.72, progress);
    const target = tail.add(Vector3.Up().scale(0.2 * lift)).add(out.scale(0.13 * lift));
    const weight = smoothstep(0, 0.38, progress) * (1 - smoothstep(0.62, 1, progress));
    this.reachPoint(arm, target, out.add(forward.scale(0.4)), { curl: DRAW_CURL }, null, weight);
    if (!this.arrowInHand) return;
    const hand = this.fistCenter(arm);
    const direction = arrow.root.getAbsolutePosition().subtract(tail).normalize();
    return { hand, direction, turn: smoothstep(0.63, 1, progress) };
  },

  holdBowInHand(bow) {
    const arm = this.leftArm;
    if (!arm || !arm.upper || !arm.hand) return;
    refresh(arm.hand);
    const hold = this.bowGripSpec || {};
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const carryUp = this.carriedBowUp(forward);
    const taken = this.reachForQuiver();
    const nock = this.bowDrawing() && this.armNodes ? this.closeFist(DRAW_CURL, this.armNodes) : null;
    const line = arm.hand.getAbsolutePosition().subtract(nock || arm.upper.getAbsolutePosition());
    const along = line.lengthSquared() > 1e-6 ? line.normalize() : arm.hand.getAbsolutePosition().subtract(arm.upper.getAbsolutePosition()).normalize();
    const hang = smoothstep(HANG.from, HANG.full, Math.abs(along.y));
    const across = Vector3.Up().subtract(along.scale(along.y));
    if (across.lengthSquared() < 0.04) across.copyFrom(Vector3.Up());
    let up = Vector3.Lerp(across.normalize(), Vector3.Up(), hang).normalize();
    let ahead = Vector3.Lerp(along, forward, hang);
    if (this.bowCarry > 0) {
      const belly = forward.subtract(carryUp.scale(Vector3.Dot(forward, carryUp))).normalize();
      up = Vector3.Lerp(up, carryUp, this.bowCarry).normalize();
      ahead = Vector3.Lerp(ahead, belly, this.bowCarry);
    }
    const grip = this.bowHandGrip(up, 1);
    if (hold.twist) ahead = ahead.scale(Math.cos(hold.twist)).add(Vector3.Cross(up, ahead).scale(Math.sin(hold.twist)));
    bow.place(grip.add(up.scale(hold.slide || 0)), up, ahead);
    this.bowGripAt = grip.clone();
    bow.pull(nock);
    if (taken) {
      const toward = grip.subtract(taken.hand).normalize();
      const direction = Vector3.Lerp(taken.direction, toward, taken.turn);
      this.placeNockedArrow(taken.hand, taken.hand.add(direction));
    } else this.placeNockedArrow(nock, grip);
  },

  bowHandGrip(up, weight) {
    const arm = this.leftArm;
    const hold = this.bowGripSpec;
    this.turnFistToBow(arm, up, weight);
    const grip = this.closeFist((hold.curl || 0) * weight, arm, hold.joints) || arm.hand.getAbsolutePosition().clone();
    if (hold.palm) {
      const fingers = grip.subtract(arm.hand.getAbsolutePosition());
      grip.addInPlace(Vector3.Cross(up, fingers).normalize().scale(hold.palm));
    }
    if (arm.thumb && arm.thumb.parent && hold.thumb) {
      refresh(arm.thumb);
      this.aimBone(arm.thumb.parent, arm.thumb, grip.add(up.scale(hold.thumb)), 0.45 * weight);
    }
    return grip;
  },

  bowBackPose() {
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
    return { at, up, ahead };
  },

  carryBowOnBack(bow) {
    const back = this.bowBackPose();
    if (!back) return;
    bow.place(back.at, back.up, back.ahead);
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
