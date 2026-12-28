// Část herní scény: částice (plameny, kouř, vodní tříšť). Kreslí jen ty na podlaží, které je vidět,
// a oheň s vodopády mimo záběr zmrazí, takže po příchodu pokračují tam, kde přestaly.
import { Frustum } from '@babylonjs/core/Maths/math.frustum';

const REST_MARGIN = 16;
const SETTLE_SECONDS = 18;

function marksOf(particles) {
  return particles.metadata || particles.emitter?.metadata;
}

export default {
  restDistantParticles(seconds, level) {
    const planes = Frustum.GetPlanes(this.camera.getTransformationMatrix());
    for (const particles of this.s.particleSystems) {
      const marks = marksOf(particles);
      if (!marks?.staysInPlace) continue;
      const running = particles.isStarted() && !particles.isStopping();
      const ran = running ? (this.particleRunTime.get(particles) || 0) + seconds : 0;
      this.particleRunTime.set(particles, ran);
      if (ran < SETTLE_SECONDS) {
        particles.paused = false;
        continue;
      }
      const { emitter } = particles;
      const spot = emitter.getAbsolutePosition ? emitter.getAbsolutePosition() : emitter;
      particles.paused = marks.particleLevel !== level || planes.some((plane) => plane.dotCoordinate(spot) < -REST_MARGIN);
    }
  },

  showParticlesOnLevel(level) {
    for (const particles of this.s.particleSystems) {
      const own = marksOf(particles)?.particleLevel;
      if (own !== undefined) particles.layerMask = own === level && !particles.paused ? this.camera.layerMask : 0;
    }
  },
};
