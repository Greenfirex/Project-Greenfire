// Část hratelné postavy: plnění láhve — postava si dřepne k vodě, levou rukou láhev ponoří, vytáhne plnou a vstane.
// Patří k PlayerSystem (sdílí jeho this); jen ho dělí, aby hlavní soubor zůstal přehledný.
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';

export const FILL_POSE = 'lootDown';

const TIMES = { show: 0.15, held: 0.6, reach: 0.5, dip: 1.15, full: 1.9, lift: 2.1, carry: 2.8, rise: 3, end: 3.5 };
const DIP = { side: 0.12, up: -0.03, near: 0.5, tilt: 0.9 };
const LEAN = { most: 1.4, speed: 3.2, bend: 0.75, roll: 0.35, down: 0.2, ahead: 0.12 };
const CARRY = { side: 0.1, ahead: 0.62, down: 0.45, tilt: 0.1 };
const ELBOW_OUT = 0.5;

const ease = (from, to, time) => {
  const share = Math.max(0, Math.min(1, (time - from) / (to - from)));
  return share * share * (3 - 2 * share);
};

export default {
  fillBottle(water, fill) {
    if (!this.ready || this.dead || this.lying || !this.leftArm || !this.root || !water || !fill || !this.anims[FILL_POSE]) return 0;
    if (this.strikeTimer > 0 || this.pickupTimer > 0 || this.igniteTimer > 0) return 0;
    if (this.dodgeTimer > 0 || this.flinchTimer > 0 || this.mealStage) return 0;
    this.faceTo(water.x, water.z);
    this.pickUp(FILL_POSE);
    this.drinkState = { water: water.clone(), clock: 0, fill, dipped: false, full: false, lean: 0, over: 0 };
    this.holdFill(fill.empty);
    return TIMES.end;
  },

  holdFill(hold) {
    this.takeHold(hold);
    this.fillHeld = true;
    this.showMeal(hold);
  },

  dropFill() {
    if (!this.fillHeld) return;
    this.fillHeld = false;
    this.dropMeal();
  },

  fillCrouching() {
    return Boolean(this.drinkState?.fill) && this.drinkState.clock < TIMES.rise;
  },

  tickFill(dt) {
    const state = this.drinkState;
    const crouched = this.pickupKey === FILL_POSE && this.pickupTimer > 0;
    if (this.dead || this.wantsMove() || (this.fillCrouching() && !crouched)) {
      this.stopDrinking();
      return;
    }
    state.clock += dt;
    if (!state.dipped && state.clock >= TIMES.dip) {
      state.dipped = true;
      if (this.onBottleDip) this.onBottleDip();
    }
    if (!state.full && state.clock >= TIMES.full) {
      state.full = true;
      this.holdFill(state.fill.full);
      if (this.onBottleFull) this.onBottleFull();
    }
    if (state.clock >= TIMES.end) this.drinkState = null;
  },

  poseFill(dt) {
    const state = this.drinkState;
    const time = state.clock;
    const weight = ease(TIMES.show, TIMES.held, time) * (1 - ease(TIMES.rise, TIMES.end, time));
    const node = this.mealNode;
    if (!weight) {
      if (node) node.setEnabled(false);
      return;
    }
    const arm = this.leftArm;
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const out = this.weaponSideOut(forward).scale(-1);
    const dipping = ease(TIMES.reach, TIMES.dip, time) * (1 - ease(TIMES.lift, TIMES.carry, time));
    if (state.over > 0.01 && time < TIMES.lift) state.lean = Math.min(LEAN.most, state.lean + LEAN.speed * dt);
    const bendAxis = new Vector3(forward.z, 0, -forward.x);
    const lean = state.lean * dipping;
    const free = this.armNodes;
    this.refreshNode(free.hand);
    const shift = forward.scale(LEAN.ahead * lean).add(Vector3.Down().scale(LEAN.down * lean));
    const rest = free.hand.getAbsolutePosition().add(shift);
    this.shiftHipsOverFeet(shift);
    const { spine } = this.idleNodes;
    for (const bone of spine) {
      this.turnBone(bone, bendAxis, LEAN.bend * lean / spine.length);
      this.turnBone(bone, forward, LEAN.roll * lean / spine.length);
    }
    this.refreshNode(free.hand);
    this.reachArm(free.upper, free.fore, free.hand, rest, out.scale(-1).add(Vector3.Up().scale(ELBOW_OUT)), Math.min(1, lean));

    this.refreshNode(arm.hand);
    const bones = [arm.upper, arm.fore, arm.hand];
    const shoulder = arm.upper.getAbsolutePosition().clone();
    const elbow = arm.fore.getAbsolutePosition();
    const length = Vector3.Distance(shoulder, elbow) + Vector3.Distance(elbow, arm.hand.getAbsolutePosition());
    const below = node?.metadata?.below || 0.2;
    const spot = state.water.add(out.scale(DIP.side));
    spot.y += DIP.up;
    const dip = this.dipSpot(spot, shoulder, forward, length, below);
    const carry = shoulder.add(forward.scale(length * CARRY.ahead)).add(out.scale(length * CARRY.side)).add(Vector3.Down().scale(length * CARRY.down));
    const target = Vector3.Lerp(carry, dip, dipping);
    const pole = Vector3.Down().add(out.scale(ELBOW_OUT));
    for (const bone of bones) {
      if (!bone.rotationQuaternion) bone.rotationQuaternion = Quaternion.FromEulerVector(bone.rotation);
    }
    const before = bones.map((bone) => bone.rotationQuaternion.clone());
    this.reachPoint(arm, target, pole, { curl: this.mealCurl }, null, 1);
    const tilt = CARRY.tilt + (DIP.tilt - CARRY.tilt) * dipping;
    const along = Vector3.Up().scale(Math.cos(tilt)).subtract(forward.scale(Math.sin(tilt)));
    this.aimMealFist(target, 1, along);
    for (let pass = 0; pass < 3; pass++) {
      const hand = this.palmFrame();
      if (!hand) break;
      this.reachArm(arm.upper, arm.fore, arm.hand, target.subtract(this.mealChannel(hand).subtract(hand.wrist)), pole, 1);
      this.aimMealFist(target, 1, along);
    }
    const held = this.palmFrame();
    state.over = held && dipping > 0.5 ? Math.max(0, this.mealChannel(held).y - target.y) : 0;
    this.blendBones(bones, before, weight);
    this.placeFill(node);
  },

  dipSpot(water, shoulder, forward, length, below) {
    const toward = water.subtract(shoulder);
    const drop = toward.y + below / 2;
    toward.y = 0;
    const far = toward.length();
    const reach = Math.sqrt(Math.max(0, length * length - drop * drop));
    const spot = water.clone();
    if (far <= reach) return spot;
    spot.subtractInPlace(toward.scale(1 - reach / far));
    const ahead = Vector3.Dot(spot.subtract(this.root.position), forward);
    return spot.add(forward.scale(Math.max(0, DIP.near - ahead)));
  },

  placeFill(node) {
    const hand = this.palmFrame();
    if (!node || !hand) return;
    const along = this.gripAxis({}, this.leftArm);
    if (!node.rotationQuaternion) node.rotationQuaternion = Quaternion.Identity();
    Quaternion.RotationQuaternionFromAxisToRef(Vector3.Cross(along, hand.palm).normalize(), along, hand.palm, node.rotationQuaternion);
    this.seatBottle(node, this.mealChannel(hand));
    for (const mesh of node.getChildMeshes()) {
      if (mesh.material?.name.includes('cork')) mesh.setEnabled(false);
    }
    this.wrapFingers(hand, this.bottleTouch(node, node.metadata), true);
    node.setEnabled(true);
  },
};
