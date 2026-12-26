// Lehání hráče do houpací sítě, postele nebo na slamník a vstávání: postava se přisune k posteli, lehne si a zůstane ležet, dokud ji scéna nevzbudí.
// Pohyby jsou převzaté od pirátů; při načtení se dotočí podél postele, takže kořen postavy stojí celou dobu vedle ní. Do výšky postele se zvedají až za běhu.
// Patří k PlayerSystem (sdílí jeho this); místo k ležení a čas probuzení určuje scéna.
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { angleGap } from '../../utils/angles.js';
import { smoothstep } from '../../utils/noise.js';
import { LOW_BED_TOP } from '../../data/catalogs/furniture.js';
import { PLAYER_ANIM_RANGES, PLAYER_BED, PLAYER_BED_MOTIONS } from '../../data/catalogs/modelCatalog.js';

const TURN_DONE = 0.06;
const SETTLE_SECONDS = 1.5;

function turnFlat(x, z, yaw) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: x * c + z * s, z: z * c - x * s };
}

export default {
  prepareBed(key, group) {
    const plan = PLAYER_BED_MOTIONS[key];
    const track = (property) => (group.targetedAnimations || []).find(({ target, animation }) => target === this.hipsNode && animation.targetProperty === property);
    const spin = track('rotationQuaternion');
    const shift = track('position');
    if (!spin || !shift || !this.hipsRest || this.settledRoots.has(shift.animation)) return;
    this.settledRoots.add(shift.animation);
    const fps = shift.animation.framePerSecond || 30;
    const share = (frame, [from, to]) => smoothstep(from, to, (frame - group.from) / fps);
    const yaw = (frame) => plan.yaw + plan.turn * share(frame, plan.turnWindow);
    const pivot = shift.animation.evaluate(plan.lying === 'end' ? group.to : group.from).clone();
    const loose = shift.animation.evaluate(plan.lying === 'end' ? group.from : group.to).clone();
    const looseFrame = plan.lying === 'end' ? group.from : group.to;
    const away = turnFlat(loose.x - pivot.x, loose.z - pivot.z, yaw(looseFrame));
    const bed = { x: 0, z: plan.side * plan.away };
    const home = { x: this.hipsRest.x - bed.x - away.x, z: this.hipsRest.z - bed.z - away.z };
    for (const item of shift.animation.getKeys()) {
      const turned = turnFlat(item.value.x - pivot.x, item.value.z - pivot.z, yaw(item.frame));
      const onBed = share(item.frame, plan.slideWindow);
      const still = plan.lying === 'end' ? 1 - onBed : onBed;
      item.value.x = bed.x + turned.x + home.x * still;
      item.value.z = bed.z + turned.z + home.z * still;
    }
    for (const item of spin.animation.getKeys()) {
      item.value = Quaternion.RotationAxis(Vector3.Up(), yaw(item.frame)).multiply(item.value);
    }
  },

  hammockStand(bed) {
    const { x, z } = bed.inward;
    const { away, along, top } = PLAYER_BED.hammock;
    return { x: bed.x - x * away - z * along, z: bed.z - z * away + x * along, facing: Math.atan2(x, z), top };
  },

  furnitureStand(spot) {
    if (spot.top < LOW_BED_TOP) return spot;
    const { towardHead } = PLAYER_BED.high;
    return { ...spot, x: spot.x + Math.cos(spot.facing) * towardHead, z: spot.z - Math.sin(spot.facing) * towardHead };
  },

  lieInBed(spot) {
    const style = spot.top < LOW_BED_TOP ? PLAYER_BED.low : PLAYER_BED.high;
    if (!this.anims[style.down] || !this.anims[style.up] || !this.canSit()) return false;
    this.autoWalk = null;
    this.stopEating();
    this.facing = spot.facing;
    this.bed = { spot, style, phase: 'turn', timer: 0, total: 1, settled: 0 };
    return true;
  },

  bedShare() {
    if (!this.bed) return 1;
    if (this.bed.phase === 'turn') return 0;
    return 1 - Math.max(0, this.bed.timer) / this.bed.total;
  },

  riseFromBed() {
    const { bed } = this;
    if (!bed) return;
    this.root.position.x = bed.spot.x;
    this.root.position.z = bed.spot.z;
    this.updateHome();
    const { down, up } = bed.style;
    const turned = PLAYER_BED_MOTIONS[down].side !== PLAYER_BED_MOTIONS[up].side;
    this.snapFacing(bed.spot.facing + (turned ? Math.PI : 0));
    bed.settled = 1;
    this.nextBlend = 1;
    this.enterBedPhase('up', up);
  },

  enterBedPhase(phase, key) {
    const { bed } = this;
    bed.phase = phase;
    bed.total = Math.max(0.1, this.animLength(key, 0.1));
    bed.timer = bed.total;
    this.play(key, true, false);
  },

  updateBed(dt) {
    const { bed } = this;
    if (bed.phase === 'turn') {
      this.play(this.idleAnim());
      const placed = this.slideTo(bed.spot, dt);
      if (placed && Math.abs(angleGap(this.bodyFacing, this.facing)) <= TURN_DONE) this.enterBedPhase('down', bed.style.down);
      return;
    }
    bed.timer -= dt;
    if (bed.phase === 'down') bed.settled = smoothstep(PLAYER_BED.curlFrom, 1, this.bedShare());
    else bed.settled = Math.max(0, bed.settled - dt / SETTLE_SECONDS);
    if (bed.phase === 'up' && bed.timer <= 0) this.bed = null;
  },

  raiseToBed() {
    const hips = this.hipsNode;
    if (this.bedRaise && hips.position.y === this.bedRaise.raised) hips.position.y = this.bedRaise.base;
    this.bedRaise = null;
    const { bed } = this;
    if (!bed || bed.phase === 'turn') return;
    const key = bed.style[bed.phase];
    const { lying, liftWindow, rest } = PLAYER_BED_MOTIONS[key];
    const { start, end } = PLAYER_ANIM_RANGES[key];
    const share = smoothstep(...liftWindow, start + (end - start) * this.bedShare());
    const floor = Number.isFinite(bed.spot.y) ? bed.spot.y - this.root.position.y : 0;
    const base = hips.position.y;
    const unit = Vector3.TransformNormal(Vector3.Up(), hips.parent.computeWorldMatrix(true)).length();
    hips.position.y = base + ((floor + bed.spot.top + rest) / unit) * (lying === 'end' ? share : 1 - share);
    this.bedRaise = { base, raised: hips.position.y };
  },

  curlInBed() {
    if (!this.bed || !this.bed.settled || !this.bed.style.curl || !this.idleNodes) return;
    const { facing } = this.bed.spot;
    const across = new Vector3(Math.sin(facing), 0, Math.cos(facing));
    const { settled } = this.bed;
    const { spine, head } = this.idleNodes;
    for (const node of spine) this.turnBone(node, across, (PLAYER_BED.curl.back * settled) / spine.length);
    this.turnBone(head, across, PLAYER_BED.curl.head * settled);
    for (const foot of Object.values(this.footBones)) {
      if (foot?.parent?.parent) this.turnBone(foot.parent.parent, across, -PLAYER_BED.curl.legs * settled);
    }
  },
};
