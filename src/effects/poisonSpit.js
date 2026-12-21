// Kapka jedu, kterou plive Kvakoun — lesklá zelená kulička se slabou stopou, aby se jí dalo uhnout.
// Kde dopadne (i na hráči), rozplácne se na zemi do bublající louže, která chvíli zůstane a pak zmizí. Kapka jedovatě zeleně svítí
// a v letu slabě nasvěcuje okolí (`source`, přidělí ho systém světel ohně), louže už jen doznívá.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { TrailMesh } from '@babylonjs/core/Meshes/trailMesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

const SIZE = 0.11;
const STRETCH = 1.5;
const PUDDLE = { width: 4.5, height: 0.12, lift: 0.01 };
const BUBBLES = { count: 6, spread: 0.2, size: [0.03, 0.06], life: [0.35, 0.8], rest: [0.05, 0.5], rise: 0.012 };
const TRAIL_WIDTH = 0.05;
const TRAIL_LENGTH = 10;
const TRAIL_ALPHA = 0.45;
const SPIT_COLOR = new Color3(0.42, 0.85, 0.18);
const SPIT_GLOW = new Color3(0.3, 0.75, 0.08);
const SPIT_SHINE = new Color3(0.6, 0.7, 0.5);
const LIGHT_COLOR = new Color3(0.45, 1, 0.15);
const LIGHT_RANGE = 3.5;
const LIGHT_FLYING = 0.9;
const LIGHT_STUCK = 0.3;

const materialsByScene = new WeakMap();

export function spitMaterial(scene) {
  return materialsFor(scene).glob;
}

function materialsFor(scene) {
  if (materialsByScene.has(scene)) return materialsByScene.get(scene);
  const glob = new StandardMaterial('poisonSpitMaterial', scene);
  glob.diffuseColor = SPIT_COLOR;
  glob.emissiveColor = SPIT_GLOW;
  glob.specularColor = SPIT_SHINE;
  glob.specularPower = 48;
  const trail = new StandardMaterial('poisonSpitTrailMaterial', scene);
  trail.disableLighting = true;
  trail.emissiveColor = SPIT_COLOR;
  trail.diffuseColor = Color3.Black();
  trail.specularColor = Color3.Black();
  trail.alpha = TRAIL_ALPHA;
  trail.backFaceCulling = false;
  const made = { glob, trail };
  materialsByScene.set(scene, made);
  return made;
}

function between([low, high]) {
  return low + Math.random() * (high - low);
}

function makeBubble(scene, material, root) {
  const mesh = CreateSphere('poisonSpitBubble', { diameter: 1, segments: 6 }, scene);
  mesh.material = material;
  mesh.parent = root;
  mesh.isPickable = false;
  mesh.scaling.setAll(0);
  return { mesh, time: -between(BUBBLES.rest), life: 1, size: 0 };
}

function stepBubble(bubble, seconds) {
  bubble.time += seconds;
  if (bubble.time < 0) return;
  if (bubble.time >= bubble.life || bubble.size === 0) {
    const popped = bubble.size > 0;
    const angle = Math.random() * Math.PI * 2;
    const reach = Math.sqrt(Math.random()) * BUBBLES.spread;
    bubble.mesh.position.set(Math.cos(angle) * reach, 0, Math.sin(angle) * reach);
    bubble.life = between(BUBBLES.life);
    bubble.size = between(BUBBLES.size);
    bubble.time = popped ? -between(BUBBLES.rest) : 0;
    bubble.mesh.scaling.setAll(0);
    return;
  }
  const share = bubble.time / bubble.life;
  bubble.mesh.scaling.setAll(bubble.size * Math.sqrt(share));
  bubble.mesh.position.y = BUBBLES.rise * share;
}

export function createPoisonSpit(scene, x, y, z, level = 0) {
  const materials = materialsFor(scene);
  const root = new TransformNode('poisonSpit', scene);
  root.position.set(x, y, z);
  const glob = CreateSphere('poisonSpitGlob', { diameter: SIZE, segments: 8 }, scene);
  glob.scaling.z = STRETCH;
  glob.material = materials.glob;
  glob.parent = root;
  glob.isPickable = false;
  const trail = new TrailMesh('poisonSpitTrail', root, scene, TRAIL_WIDTH, TRAIL_LENGTH, true);
  trail.material = materials.trail;
  trail.isPickable = false;
  const look = new Vector3();
  const bubbles = [];
  let bubbling = null;
  const source = {
    x, y, z, intensity: LIGHT_FLYING, color: LIGHT_COLOR, range: LIGHT_RANGE, shadow: 'none', level, far: true, farOnly: true,
  };
  return {
    source,
    splash: true,
    meshes() {
      return [glob, ...bubbles.map((bubble) => bubble.mesh)];
    },
    place(px, py, pz, dirX, dirY, dirZ) {
      root.position.set(px, py, pz);
      source.x = px;
      source.y = py;
      source.z = pz;
      look.set(px + dirX, py + dirY, pz + dirZ);
      root.lookAt(look);
    },
    stick(px, py, pz) {
      trail.stop();
      trail.setEnabled(false);
      if (Number.isFinite(py)) root.position.set(px, py, pz);
      root.rotation.set(0, root.rotation.y, 0);
      root.position.y += PUDDLE.lift;
      glob.scaling.set(PUDDLE.width, PUDDLE.height, PUDDLE.width);
      source.x = root.position.x;
      source.y = root.position.y;
      source.z = root.position.z;
      source.intensity = LIGHT_STUCK;
      for (let index = 0; index < BUBBLES.count; index += 1) bubbles.push(makeBubble(scene, materials.glob, root));
      bubbling = scene.onBeforeRenderObservable.add(() => {
        const seconds = scene.getEngine().getDeltaTime() / 1000;
        for (const bubble of bubbles) stepBubble(bubble, seconds);
      });
    },
    dispose() {
      if (bubbling) scene.onBeforeRenderObservable.remove(bubbling);
      trail.dispose();
      root.dispose(false, false);
    },
  };
}
