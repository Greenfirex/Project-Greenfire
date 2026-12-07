// Sezení hráče na lavičce nebo židli: postava se před sedátkem otočí zády k němu, sedne si, sedí a vstane,
// jakmile se hráč pohne. Patří k PlayerSystem (sdílí jeho this); místo k sezení vybírá a hlídá scéna.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { angleGap } from '../../utils/angles.js';

const SEAT_TURN_DONE = 0.06;

export default {
  canSit() {
    if (!this.ready || !this.root || this.dead || this.lying || this.seat) return false;
    if (!this.anims.sitDown || !this.anims.sitIdle || !this.anims.sitUp || !this.seatShift) return false;
    if (this.strikeTimer > 0 || this.pickupTimer > 0 || this.igniteTimer > 0) return false;
    return this.dodgeTimer <= 0 && this.flinchTimer <= 0 && !this.mealStage && !this.drinkState;
  },

  seatTravel() {
    const parent = this.hipsNode && this.hipsNode.parent;
    if (!parent || !this.seatShift) return null;
    parent.computeWorldMatrix(true);
    return Vector3.TransformNormal(new Vector3(this.seatShift.x, 0, this.seatShift.z), parent.getWorldMatrix());
  },

  seatReach() {
    const travel = this.seatTravel();
    return travel ? Math.hypot(travel.x, travel.z) : 0;
  },

  sitOn(spot) {
    if (!spot || !this.canSit()) return false;
    this.autoWalk = null;
    this.stopEating();
    this.facing = spot.facing;
    this.seat = { spot, phase: 'turn', timer: 0 };
    return true;
  },

  standUp() {
    const seat = this.seat;
    if (!seat || seat.phase === 'up') return;
    if (seat.phase === 'turn') {
      this.seat = null;
      return;
    }
    seat.phase = 'up';
    seat.timer = this.animLength('sitUp', 0);
    this.play('sitUp', true, false);
  },

  seatKey() {
    return this.seat ? this.seat.spot.key : null;
  },

  updateSeat(dt) {
    const seat = this.seat;
    if (this.wantsMove()) this.standUp();
    if (!this.seat) return false;
    this.facing = seat.spot.facing;
    if (seat.phase === 'turn') {
      this.play(this.idleAnim());
      if (Math.abs(angleGap(this.bodyFacing, this.facing)) > SEAT_TURN_DONE) return true;
      this.placeOnSeat(seat.spot);
      seat.phase = 'down';
      seat.timer = this.animLength('sitDown', 0);
      this.play('sitDown', true, false);
      return true;
    }
    seat.timer -= dt;
    if (seat.phase === 'down' && seat.timer <= 0) {
      seat.phase = 'sit';
      this.play('sitIdle', true);
    }
    if (seat.phase !== 'up' || seat.timer > 0) return true;
    this.seat = null;
    return false;
  },

  placeOnSeat(spot) {
    const travel = this.seatTravel();
    if (!travel) return;
    this.root.position.x = spot.x - travel.x;
    this.root.position.z = spot.z - travel.z;
    this.updateHome();
  },
};
