// Magická zbroj — kolem těla pomalu krouží pár modrofialových světélek se slabým ocáskem.
// Po seslání umí světélka nejdřív vylétnout z jednoho místa (ruky) a teprve pak se zařadit do kroužení.
// Když zbroj ztlumí ránu, kolem těla krátce problikne síťovaná skořápka. Při zániku světélka zpomalí a zhasnou,
// při smrti se rozletí do stran.
import '@babylonjs/core/Particles/webgl2ParticleSystem';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateIcoSphere } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { fireParticleTexture, fireLayer } from './fireParticles.js';

const ORB_COLOR = new Color3(0.62, 0.52, 1);
const SHELL_COLOR = new Color3(0.45, 0.38, 1);
const ORBS = [
  { tilt: 0.35, yaw: 0, speed: 1.5, phase: 0 },
  { tilt: -0.5, yaw: 1.2, speed: -1.25, phase: 1.6 },
  { tilt: 0.7, yaw: 2.4, speed: 1.1, phase: 3.1 },
  { tilt: -0.2, yaw: 3.7, speed: -1.7, phase: 4.7 },
];
const ORB_SIZE = 0.055;
const ORB_ALPHA = 0.85;
const ORB_BOB = { amount: 0.05, rate: 1.3 };
const CENTER_SHARE = 0.55;
const RADIUS_SHARE = 0.42;
const RADIUS_MIN = 0.42;
const FADE_IN = 0.6;
const FADE_OUT = 0.9;
const SLOW_SHARE = 0.25;
const BURST = { speed: 2.6, seconds: 0.55 };
const LAUNCH = { seconds: 0.7, stagger: 0.1, arc: 0.25 };
const SHELL = { alpha: 0.55, fill: 0.08, seconds: 0.35, wide: 0.95, tall: 0.62 };
const TRAIL = {
  boxHeight: 0,
  capacity: 50,
  rate: 45,
  size: [0.03, 0.06],
  life: [0.25, 0.4],
  rise: [0, 0.02],
  spread: 0.004,
  drift: 0,
  colors: [[0.78, 0.72, 1], [0.48, 0.36, 1], [0.15, 0.06, 0.45]],
};

const sharedByScene = new WeakMap();

function glowMaterial(name, scene, color, alpha) {
  const material = new StandardMaterial(name, scene);
  material.disableLighting = true;
  material.emissiveColor = color;
  material.diffuseColor = Color3.Black();
  material.specularColor = Color3.Black();
  material.alpha = alpha;
  material.alphaMode = Constants.ALPHA_ADD;
  material.backFaceCulling = false;
  return material;
}

function sharedFor(scene) {
  if (sharedByScene.has(scene)) return sharedByScene.get(scene);
  const shell = glowMaterial('arcaneWardShell', scene, SHELL_COLOR, 0.99);
  shell.wireframe = true;
  const made = {
    orb: glowMaterial('arcaneWardOrb', scene, ORB_COLOR, ORB_ALPHA),
    shell,
    fill: glowMaterial('arcaneWardFill', scene, SHELL_COLOR, 0.99),
    texture: fireParticleTexture(scene, 'arcaneWardTexture'),
  };
  sharedByScene.set(scene, made);
  return made;
}

function shellMesh(name, scene, material, parent, center, radius, height) {
  const mesh = CreateIcoSphere(name, { radius: 1, subdivisions: 2, flat: true }, scene);
  mesh.material = material;
  mesh.parent = parent;
  mesh.isPickable = false;
  mesh.position.set(0, center, 0);
  mesh.scaling.set(radius * SHELL.wide, height * SHELL.tall, radius * SHELL.wide);
  mesh.setEnabled(false);
  return mesh;
}

export function createArcaneWard(holder, height) {
  const scene = holder.getScene();
  const shared = sharedFor(scene);
  const center = height * CENTER_SHARE;
  const radius = Math.max(RADIUS_MIN, height * RADIUS_SHARE);
  const orbs = ORBS.map((spec, index) => {
    const mesh = CreateSphere(`arcaneWardOrb${index}`, { diameter: ORB_SIZE, segments: 6 }, scene);
    mesh.material = shared.orb;
    mesh.parent = holder;
    mesh.isPickable = false;
    const trail = fireLayer(scene, `arcaneWardTrail${index}`, mesh, shared.texture, TRAIL, Vector3.Zero());
    return { spec, mesh, trail, angle: spec.phase };
  });
  const shell = shellMesh('arcaneWardShell', scene, shared.shell, holder, center, radius, height);
  const fill = shellMesh('arcaneWardFill', scene, shared.fill, holder, center, radius, height);
  let level = 0;
  let flashLeft = 0;
  let burstAge = -1;
  let launchFrom = null;
  let launchAge = 0;
  let time = Math.random() * 10;
  let lit = false;

  const light = (on) => {
    if (on === lit) return;
    lit = on;
    for (const orb of orbs) {
      orb.mesh.setEnabled(on);
      if (on) orb.trail.start();
      else orb.trail.stop();
    }
  };
  light(false);

  const placeOrbs = (seconds) => {
    const spread = burstAge >= 0 ? radius + burstAge * BURST.speed : radius * (0.4 + 0.6 * level);
    const pace = burstAge >= 0 ? 0 : SLOW_SHARE + (1 - SLOW_SHARE) * level;
    const shown = burstAge >= 0 ? 1 - burstAge / BURST.seconds : level;
    for (const [index, orb] of orbs.entries()) {
      const { spec } = orb;
      orb.angle += spec.speed * pace * seconds;
      const flatX = Math.cos(orb.angle) * spread;
      const flatZ = Math.sin(orb.angle) * spread;
      const y = flatZ * Math.sin(spec.tilt) + Math.sin(time * ORB_BOB.rate + spec.phase) * ORB_BOB.amount;
      const z = flatZ * Math.cos(spec.tilt);
      orb.mesh.position.set(
        flatX * Math.cos(spec.yaw) + z * Math.sin(spec.yaw),
        center + y,
        -flatX * Math.sin(spec.yaw) + z * Math.cos(spec.yaw),
      );
      if (launchFrom) {
        const share = Math.max(0, Math.min(1, (launchAge - index * LAUNCH.stagger) / LAUNCH.seconds));
        const eased = share * share * (3 - 2 * share);
        Vector3.LerpToRef(launchFrom, orb.mesh.position, eased, orb.mesh.position);
        orb.mesh.position.y += Math.sin(Math.PI * eased) * LAUNCH.arc;
      }
      orb.mesh.visibility = Math.max(0, shown);
      orb.trail.emitRate = TRAIL.rate * Math.max(0, shown);
    }
  };

  return {
    update(seconds, on) {
      time += seconds;
      if (launchFrom) {
        launchAge += seconds;
        if (launchAge >= LAUNCH.seconds + LAUNCH.stagger * (orbs.length - 1)) launchFrom = null;
      }
      if (burstAge >= 0) {
        burstAge += seconds;
        if (burstAge >= BURST.seconds) light(false);
        else placeOrbs(seconds);
      } else {
        level = on ? Math.min(1, level + seconds / FADE_IN) : Math.max(0, level - seconds / FADE_OUT);
        light(level > 0);
        if (lit) placeOrbs(seconds);
      }
      flashLeft = Math.max(0, flashLeft - seconds);
      const glow = flashLeft / SHELL.seconds;
      shell.setEnabled(glow > 0);
      fill.setEnabled(glow > 0);
      shell.visibility = SHELL.alpha * glow;
      fill.visibility = SHELL.fill * glow;
    },
    launch(from) {
      if (lit) return;
      launchFrom = Vector3.TransformCoordinates(from, Matrix.Invert(holder.computeWorldMatrix(true)));
      launchAge = 0;
      level = 1;
    },
    flash() {
      if (level > 0 && burstAge < 0) flashLeft = SHELL.seconds;
    },
    burst() {
      if (level > 0 && burstAge < 0) burstAge = 0;
    },
    done() {
      return !lit && flashLeft <= 0;
    },
    dispose() {
      for (const orb of orbs) {
        orb.trail.dispose(false);
        orb.mesh.dispose(false, false);
      }
      shell.dispose(false, false);
      fill.dispose(false, false);
    },
  };
}
