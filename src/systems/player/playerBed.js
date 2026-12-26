// Lehání hráče do houpací sítě a vstávání z ní: postava se přisune k síti, sedne si, lehne a zůstane ležet, dokud ji scéna nevzbudí.
// Pohyby jsou převzaté od piráta; při načtení se dotočí podél sítě a zvednou do její výšky, takže kořen postavy stojí celou dobu vedle ní.
// Patří k PlayerSystem (sdílí jeho this); místo k ležení a čas probuzení určuje scéna.
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { angleGap } from '../../utils/angles.js';
import { smoothstep } from '../../utils/noise.js';
import { PLAYER_BED } from '../../data/catalogs/modelCatalog.js';

const TURN_DONE = 0.06;
const SETTLE_SECONDS = 1.5;

function turnFlat(x, z, yaw) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: x * c + z * s, z: z * c - x * s };
}

export default {
  prepareBed(key, group) {
    const plan = PLAYER_BED[key];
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
    const bed = { x: 0, z: plan.side * PLAYER_BED.away };
    const home = { x: this.hipsRest.x - bed.x - away.x, z: this.hipsRest.z - bed.z - away.z };
    for (const item of shift.animation.getKeys()) {
      const turned = turnFlat(item.value.x - pivot.x, item.value.z - pivot.z, yaw(item.frame));
      const onBed = share(item.frame, plan.slideWindow);
      const still = plan.lying === 'end' ? 1 - onBed : onBed;
      const lifted = share(item.frame, plan.liftWindow);
      item.value.x = bed.x + turned.x + home.x * still;
      item.value.z = bed.z + turned.z + home.z * still;
      item.value.y += PLAYER_BED.lift * (plan.lying === 'end' ? lifted : 1 - lifted);
    }
    for (const item of spin.animation.getKeys()) {
      item.value = Quaternion.RotationAxis(Vector3.Up(), yaw(item.frame)).multiply(item.value);
    }
  },

  bedStand(bed) {
    const { x, z } = bed.inward;
    return {
      x: bed.x - x * PLAYER_BED.away - z * PLAYER_BED.along,
      z: bed.z - z * PLAYER_BED.away + x * PLAYER_BED.along,
      facing: Math.atan2(x, z),
    };
  },

  lieInBed(spot) {
    if (!this.anims.bedDown || !this.anims.bedUp || !this.canSit()) return false;
    this.autoWalk = null;
    this.stopEating();
    this.facing = spot.facing;
    this.bed = { spot, phase: 'turn', timer: 0, total: 1, settled: 0 };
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
    this.snapFacing(bed.spot.facing + Math.PI);
    bed.settled = 1;
    this.nextBlend = 1;
    this.enterBedPhase('up', 'bedUp');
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
      if (placed && Math.abs(angleGap(this.bodyFacing, this.facing)) <= TURN_DONE) this.enterBedPhase('down', 'bedDown');
      return;
    }
    bed.timer -= dt;
    if (bed.phase === 'down') bed.settled = smoothstep(PLAYER_BED.curlFrom, 1, this.bedShare());
    else bed.settled = Math.max(0, bed.settled - dt / SETTLE_SECONDS);
    if (bed.phase === 'up' && bed.timer <= 0) this.bed = null;
  },

  curlInBed() {
    if (!this.bed || !this.bed.settled || !this.idleNodes) return;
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
