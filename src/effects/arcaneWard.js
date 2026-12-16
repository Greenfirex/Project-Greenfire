// Magická zbroj — kolem těla krouží svítící runy, u nohou se otáčí kruh run a při ztlumené ráně
// se rozsvítí skořápka ze šestiúhelníků s vlnou od místa zásahu. Po seslání runy vylétnou z ruky,
// při zániku zhasnou, při smrti se rozletí. Efekt nositele jen sleduje, aby se nekopíroval do portrétu.
import '@babylonjs/core/Particles/webgl2ParticleSystem';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { fireParticleTexture, fireLayer } from './fireParticles.js';
import { WARD_RING_TEXTURE, WARD_RUNES_TEXTURE } from '../data/catalogs/assetPaths.js';

const SHELL_COLOR = new Color3(0.45, 0.38, 1);
const ORBS = [
  { tilt: 0.35, yaw: 0, speed: 1.5, phase: 0 },
  { tilt: -0.5, yaw: 1.2, speed: -1.25, phase: 1.6 },
  { tilt: 0.7, yaw: 2.4, speed: 1.1, phase: 3.1 },
  { tilt: -0.2, yaw: 3.7, speed: -1.7, phase: 4.7 },
];
const RUNE_SIZE = 0.13;
const ORB_ALPHA = 0.9;
const ORB_BOB = { amount: 0.05, rate: 1.3 };
const CENTER_SHARE = 0.55;
const RADIUS_SHARE = 0.42;
const RADIUS_MIN = 0.42;
const FADE_IN = 0.6;
const FADE_OUT = 0.9;
const SLOW_SHARE = 0.25;
const BURST = { speed: 2.6, seconds: 0.55, ringGrow: 2.5 };
const LAUNCH = { seconds: 0.7, stagger: 0.1, arc: 0.25 };
const SHELL = { seconds: 0.6, wide: 0.95, tall: 0.62, cells: 5.5, segments: 24 };
const RING = { lift: 0.05, reach: 0.63, picture: 0.79, alpha: 0.3, flash: 0.3, spin: 0.35, startScale: 0.6 };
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

const SHELL_VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
uniform mat4 world;
uniform mat4 viewProjection;
uniform vec3 stretch;
varying vec3 vSpot;
varying vec3 vDir;
varying vec3 vWorld;
varying vec3 vNormal;
void main() {
  vec4 worldPos = world * vec4(position, 1.0);
  vSpot = position * stretch;
  vDir = normalize(position);
  vWorld = worldPos.xyz;
  vNormal = normalize((world * vec4(normal / (stretch * stretch), 0.0)).xyz);
  gl_Position = viewProjection * worldPos;
}
`;

const SHELL_FRAGMENT = `
precision highp float;
uniform vec3 cameraPosition;
uniform vec3 color;
uniform float glow;
uniform float wave;
uniform vec3 hitDir;
uniform float aimed;
uniform float cells;
varying vec3 vSpot;
varying vec3 vDir;
varying vec3 vWorld;
varying vec3 vNormal;

vec3 hexCell(vec2 uv) {
  vec2 r = vec2(1.0, 1.7320508);
  vec2 h = r * 0.5;
  vec2 a = mod(uv, r) - h;
  vec2 b = mod(uv - h, r) - h;
  vec2 g = dot(a, a) < dot(b, b) ? a : b;
  vec2 p = abs(g);
  float edge = 0.5 - max(dot(p, vec2(0.5, 0.8660254)), p.x);
  return vec3(edge, uv - g);
}

vec2 hexLine(vec2 uv) {
  vec3 c = hexCell(uv);
  float shade = fract(sin(dot(c.yz, vec2(12.9898, 78.233))) * 43758.5453);
  return vec2(1.0 - smoothstep(0.015, 0.075, c.x), shade);
}

void main() {
  vec3 n = normalize(vNormal);
  vec3 view = normalize(cameraPosition - vWorld);
  float rim = pow(1.0 - abs(dot(n, view)), 2.0);
  vec3 w = pow(abs(vDir), vec3(4.0));
  w /= w.x + w.y + w.z;
  vec3 p = vSpot * cells;
  vec2 lx = hexLine(p.zy);
  vec2 ly = hexLine(p.xz);
  vec2 lz = hexLine(p.xy);
  float line = lx.x * w.x + ly.x * w.y + lz.x * w.z;
  float shade = lx.y * w.x + ly.y * w.y + lz.y * w.z;
  float spread = acos(clamp(dot(normalize(vDir), hitDir), -1.0, 1.0));
  float ring = exp(-pow((spread - wave * 3.4) / 0.35, 2.0));
  float spot = exp(-spread * spread / 0.25) * (1.0 - wave);
  float hit = (ring + spot) * aimed + (1.0 - aimed) * 0.6 * (1.0 - wave);
  float lines = line * (0.25 + 0.9 * rim + 1.6 * hit) * (0.75 + 0.5 * shade);
  float fill = rim * 0.35 + hit * 0.25 * shade;
  gl_FragColor = vec4(color * (lines + fill) * glow, 1.0);
}
`;

const sharedByScene = new WeakMap();

function glowMaterial(name, scene, texture, alpha) {
  const material = new StandardMaterial(name, scene);
  material.disableLighting = true;
  material.emissiveTexture = texture;
  material.emissiveColor = Color3.Black();
  material.diffuseColor = Color3.Black();
  material.specularColor = Color3.Black();
  material.alpha = alpha;
  material.alphaMode = Constants.ALPHA_ADD;
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  return material;
}

function runeTexture(source, index) {
  const texture = source.clone();
  texture.uScale = 0.5;
  texture.vScale = 0.5;
  texture.uOffset = (index % 2) * 0.5;
  texture.vOffset = Math.floor(index / 2) * 0.5;
  return texture;
}

function sharedFor(scene) {
  if (sharedByScene.has(scene)) return sharedByScene.get(scene);
  if (!Effect.ShadersStore.arcaneShellVertexShader) {
    Effect.ShadersStore.arcaneShellVertexShader = SHELL_VERTEX;
    Effect.ShadersStore.arcaneShellFragmentShader = SHELL_FRAGMENT;
  }
  const runes = new Texture(WARD_RUNES_TEXTURE, scene);
  const made = {
    runes: ORBS.map((spec, index) => glowMaterial(`arcaneWardRune${index}`, scene, runeTexture(runes, index), ORB_ALPHA)),
    ring: glowMaterial('arcaneWardRing', scene, new Texture(WARD_RING_TEXTURE, scene), 1),
    texture: fireParticleTexture(scene, 'arcaneWardTexture'),
  };
  sharedByScene.set(scene, made);
  return made;
}

function shellMaterial(scene, stretch) {
  const material = new ShaderMaterial('arcaneWardShell', scene, { vertex: 'arcaneShell', fragment: 'arcaneShell' }, {
    attributes: ['position', 'normal'],
    uniforms: ['world', 'viewProjection', 'cameraPosition', 'stretch', 'color', 'glow', 'wave', 'hitDir', 'aimed', 'cells'],
    needAlphaBlending: true,
  });
  material.alphaMode = Constants.ALPHA_ADD;
  material.disableDepthWrite = true;
  material.backFaceCulling = true;
  material.setVector3('stretch', stretch);
  material.setColor3('color', SHELL_COLOR);
  material.setFloat('cells', SHELL.cells);
  material.setFloat('glow', 0);
  material.setFloat('wave', 0);
  material.setFloat('aimed', 0);
  material.setVector3('hitDir', Vector3.Forward());
  return material;
}

export function createArcaneWard(holder, height) {
  const scene = holder.getScene();
  const shared = sharedFor(scene);
  const center = height * CENTER_SHARE;
  const radius = Math.max(RADIUS_MIN, height * RADIUS_SHARE);
  const anchor = new TransformNode('arcaneWard', scene);
  anchor.rotationQuaternion = new Quaternion();
  const follow = () => {
    if (holder.isDisposed()) return;
    holder.computeWorldMatrix(true).decompose(anchor.scaling, anchor.rotationQuaternion, anchor.position);
    anchor.setEnabled(holder.isEnabled());
  };
  follow();
  const followed = scene.onBeforeActiveMeshesEvaluationObservable.add(follow);
  const orbs = ORBS.map((spec, index) => {
    const mesh = CreatePlane(`arcaneWardRune${index}`, { size: RUNE_SIZE }, scene);
    mesh.material = shared.runes[index];
    mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
    mesh.parent = anchor;
    mesh.isPickable = false;
    const trail = fireLayer(scene, `arcaneWardTrail${index}`, mesh, shared.texture, TRAIL, Vector3.Zero());
    return { spec, mesh, trail, angle: spec.phase };
  });
  const ringSize = (radius * RING.reach * 2) / RING.picture;
  const ring = CreatePlane('arcaneWardRing', { size: ringSize }, scene);
  ring.material = shared.ring;
  ring.parent = anchor;
  ring.isPickable = false;
  ring.position.set(0, height * RING.lift, 0);
  ring.rotation.x = Math.PI / 2;
  const stretch = new Vector3(radius * SHELL.wide, height * SHELL.tall, radius * SHELL.wide);
  const shell = CreateSphere('arcaneWardShell', { diameter: 2, segments: SHELL.segments }, scene);
  shell.material = shellMaterial(scene, stretch);
  shell.parent = anchor;
  shell.isPickable = false;
  shell.position.set(0, center, 0);
  shell.scaling.copyFrom(stretch);
  shell.setEnabled(false);
  const hitDir = new Vector3();
  const hitSpot = new Vector3();
  const toShell = new Matrix();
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
    ring.setEnabled(on);
    for (const orb of orbs) {
      orb.mesh.setEnabled(on);
      if (on) orb.trail.start();
      else orb.trail.stop();
    }
  };
  light(false);

  const placeRing = (shown, glow) => {
    const grow = burstAge >= 0 ? 1 + burstAge * BURST.ringGrow : RING.startScale + (1 - RING.startScale) * level;
    ring.scaling.set(grow, grow, grow);
    ring.rotation.y = time * RING.spin;
    ring.visibility = Math.min(1, Math.max(0, shown) * RING.alpha + glow * RING.flash);
  };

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
    return shown;
  };

  return {
    update(seconds, on) {
      time += seconds;
      if (launchFrom) {
        launchAge += seconds;
        if (launchAge >= LAUNCH.seconds + LAUNCH.stagger * (orbs.length - 1)) launchFrom = null;
      }
      flashLeft = Math.max(0, flashLeft - seconds);
      const glow = flashLeft / SHELL.seconds;
      if (burstAge >= 0) {
        burstAge += seconds;
        if (burstAge >= BURST.seconds) light(false);
        else placeRing(placeOrbs(seconds), glow);
      } else {
        level = on ? Math.min(1, level + seconds / FADE_IN) : Math.max(0, level - seconds / FADE_OUT);
        light(level > 0);
        if (lit) placeRing(placeOrbs(seconds), glow);
      }
      shell.setEnabled(glow > 0);
      shell.material.setFloat('glow', glow);
      shell.material.setFloat('wave', 1 - glow);
    },
    launch(from) {
      if (lit) return;
      launchFrom = Vector3.TransformCoordinates(from, Matrix.Invert(holder.computeWorldMatrix(true)));
      launchAge = 0;
      level = 1;
    },
    flash(from = null) {
      if (level <= 0 || burstAge >= 0) return;
      flashLeft = SHELL.seconds;
      let aimed = 0;
      if (from && Number.isFinite(from.x) && Number.isFinite(from.z)) {
        shell.computeWorldMatrix(true).invertToRef(toShell);
        hitSpot.set(from.x, shell.absolutePosition.y, from.z);
        Vector3.TransformCoordinatesToRef(hitSpot, toShell, hitDir);
        if (hitDir.lengthSquared() > 1e-6) {
          hitDir.normalize();
          aimed = 1;
          shell.material.setVector3('hitDir', hitDir);
        }
      }
      shell.material.setFloat('aimed', aimed);
    },
    burst() {
      if (level > 0 && burstAge < 0) burstAge = 0;
    },
    done() {
      return !lit && flashLeft <= 0;
    },
    dispose() {
      scene.onBeforeActiveMeshesEvaluationObservable.remove(followed);
      for (const orb of orbs) {
        orb.trail.dispose(false);
        orb.mesh.dispose(false, false);
      }
      ring.dispose(false, false);
      shell.material.dispose();
      shell.dispose(false, false);
      anchor.dispose();
    },
  };
}
