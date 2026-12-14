// Kouzelné světlo — zářivá koule, která se vznáší a pomalu obíhá kolem postavy a svítí jako zdroj pro systém světel ohně.
// Objeví se a zhasne plynule, ve dne přisvětluje jen slabě, v noci, v jeskyni a ve stavbě svítí naplno.
import '@babylonjs/core/Particles/webgl2ParticleSystem';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { fireParticleTexture, fireLayer } from './fireParticles.js';

const ORB_SIZE = 0.16;
const ORB_COLOR = new Color3(0.9, 0.96, 1);
const LIGHT_COLOR = new Color3(0.72, 0.84, 1);
const LIGHT_DAY = 0.25;
const LIGHT_NIGHT = 1.7;
const LIGHT_RANGE = 11;
const ORBIT = { radius: 0.85, height: 2.15, turn: 0.5, bob: 0.12, bobRate: 1.7 };
const FOLLOW_RATE = 4;
const SNAP_DISTANCE = 6;
const FADE_SECONDS = 0.7;
const GLOW = {
  boxHeight: 0,
  capacity: 40,
  rate: 22,
  size: [0.3, 0.5],
  life: [0.35, 0.6],
  rise: [0, 0.03],
  spread: 0.01,
  drift: 0,
  colors: [[0.5, 0.68, 1], [0.28, 0.45, 0.85], [0.05, 0.1, 0.3]],
};

export function createLightOrb(scene) {
  const material = new StandardMaterial('lightOrb', scene);
  material.disableLighting = true;
  material.emissiveColor = ORB_COLOR;
  material.diffuseColor = Color3.Black();
  material.specularColor = Color3.Black();
  const mesh = CreateSphere('lightOrb', { diameter: ORB_SIZE, segments: 8 }, scene);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.setEnabled(false);
  const glow = fireLayer(scene, 'lightOrbGlow', mesh, fireParticleTexture(scene, 'lightOrbTexture'), GLOW, Vector3.Zero());
  const source = { x: 0, y: 0, z: 0, intensity: 0, color: LIGHT_COLOR, range: LIGHT_RANGE, shadow: 'none', lead: true, level: null, refresh: 0, dirty: false, own: null };
  const goal = new Vector3();
  let level = 0;
  let time = 0;

  return {
    source,
    update(seconds, spot, dayness, on, from) {
      time += seconds;
      level = on ? Math.min(1, level + seconds / FADE_SECONDS) : Math.max(0, level - seconds / FADE_SECONDS);
      const shown = level > 0 && Boolean(spot);
      if (shown) {
        const angle = time * ORBIT.turn;
        goal.set(
          spot.x + Math.cos(angle) * ORBIT.radius,
          spot.y + ORBIT.height + Math.sin(time * ORBIT.bobRate) * ORBIT.bob,
          spot.z + Math.sin(angle) * ORBIT.radius,
        );
        if (!mesh.isEnabled()) {
          if (from) mesh.position.copyFrom(from);
          else mesh.position.set(spot.x, spot.y + ORBIT.height, spot.z);
          mesh.setEnabled(true);
          glow.start();
        } else if (Vector3.Distance(mesh.position, goal) > SNAP_DISTANCE) mesh.position.copyFrom(goal);
        Vector3.LerpToRef(mesh.position, goal, 1 - Math.exp(-seconds * FOLLOW_RATE), mesh.position);
        mesh.scaling.setAll(level);
        glow.emitRate = GLOW.rate * level;
        source.x = mesh.position.x;
        source.y = mesh.position.y;
        source.z = mesh.position.z;
      } else if (mesh.isEnabled()) {
        mesh.setEnabled(false);
        glow.stop();
      }
      source.intensity = shown ? (LIGHT_DAY + (LIGHT_NIGHT - LIGHT_DAY) * (1 - dayness)) * level : 0;
      return shown;
    },
  };
}
