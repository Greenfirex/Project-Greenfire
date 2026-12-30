// Společný základ netopýrů — mávání, náklon do zatáčky a na kterém patře jsou vidět.
// Jak žijí v jeskyni, řeší CaveBatSystem, noční lov u vchodů NightBatSystem.
import SmallAnimals from './smallAnimals.js';
import { BAT } from '../../data/catalogs/bats.js';
import { hash01 } from '../../utils/noise.js';

const TURN_RATE = 9;
const WING_BEAT = 0.75;
const WING_GLIDE = 0.12;
const GLIDE_FROM = 0.72;
const BANK_PER_TURN = 0.14;
const MOST_BANK = 0.35;
const MOST_PITCH = 0.45;

export default class BatSystem extends SmallAnimals {

  constructor(scene, key, name) {
    super(scene, { key, name, pose: 'birdPose', height: 0.5, tiltReach: 0.2 });
    this.viewLevel = null;
    this.onWings = null;
  }

  groupSize({ cx, cz }, least, most, seed) {
    return least + Math.floor(hash01(cx * 1.7 + seed, cz * 2.9 - seed) * (most - least + 1));
  }

  newBat({ x, y, z, yaw, level }, index) {
    return {
      ...this.newAnimal(x, z, index, BAT),
      ground: y,
      yaw,
      level,
      pitch: 0,
      bank: 0,
    };
  }

  glideTo(bat, { x, y, z }, dt) {
    const dx = x - bat.x;
    const dy = y - bat.ground;
    const dz = z - bat.z;
    const forward = Math.hypot(dx, dz);
    const ease = Math.min(1, dt * 6);
    if (forward > 1e-4) {
      const { applied } = this.turnBy(bat, Math.atan2(dx, dz), TURN_RATE * dt);
      const bank = Math.max(-MOST_BANK, Math.min(MOST_BANK, -applied / dt * BANK_PER_TURN));
      const pitch = Math.max(-MOST_PITCH, Math.min(MOST_PITCH, -Math.atan2(dy, forward)));
      bat.bank += (bank - bat.bank) * ease;
      bat.pitch += (pitch - bat.pitch) * ease;
    }
    bat.x = x;
    bat.ground = y;
    bat.z = z;
    const gliding = Math.sin(this.time * 2.1 + bat.seed * 5) > GLIDE_FROM;
    bat.gesture += ((gliding ? WING_GLIDE : WING_BEAT) - bat.gesture) * Math.min(1, dt * 9);
    bat.phase = (bat.phase + dt * BAT.flapSpeed) % (Math.PI * 2);
  }

  isShown(bat) {
    return this.viewLevel() === bat.level;
  }

  pitchOf(bat) {
    return bat.pitch;
  }

  rollOf(bat) {
    return bat.bank;
  }
}
