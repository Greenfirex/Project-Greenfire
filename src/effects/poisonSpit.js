// Kapka jedu, kterou plive Kvakoun — lesklá zelená kulička se slabou stopou, aby se jí dalo uhnout.
// Kde dopadne (i na hráči), rozplácne se na zemi do bublající louže s vlnitým okrajem, která kopíruje terén,
// chvíli zůstane a pak zmizí. Kapka jedovatě zeleně svítí
// a v letu slabě nasvěcuje okolí (`source`, přidělí ho systém světel ohně), louže už jen doznívá.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { TrailMesh } from '@babylonjs/core/Meshes/trailMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

const SIZE = 0.11;
const STRETCH = 1.5;
const PUDDLE = { radius: 0.26, thickness: 0.012, lift: 0.012, rings: 4, segments: 24, wobble: [[3, 0.12], [5, 0.08], [8, 0.05]], maxStep: 0.5 };
const BUBBLES = { count: 6, spread: 0.18, size: [0.03, 0.06], life: [0.35, 0.8], rest: [0.05, 0.5], rise: 0.012 };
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

function makePuddle(scene, material, root, groundAt) {
  const base = root.position;
  const phases = PUDDLE.wobble.map(() => Math.random() * Math.PI * 2);
  const floor = (dx, dz) => {
    const height = groundAt ? groundAt(base.x + dx, base.z + dz) - base.y : 0;
    return Number.isFinite(height) && Math.abs(height) <= PUDDLE.maxStep ? height : 0;
  };
  const edge = (angle) => PUDDLE.radius * PUDDLE.wobble.reduce((sum, [lobes, depth], index) => sum + depth * Math.sin(lobes * angle + phases[index]), 1);
  const surface = (dx, dz, share) => floor(dx, dz) + PUDDLE.lift + PUDDLE.thickness * (1 - share * share);
  const positions = [0, surface(0, 0, 0), 0];
  const indices = [];
  for (let ring = 1; ring <= PUDDLE.rings; ring += 1) {
    const share = ring / PUDDLE.rings;
    for (let step = 0; step < PUDDLE.segments; step += 1) {
      const angle = (step / PUDDLE.segments) * Math.PI * 2;
      const dx = Math.sin(angle) * edge(angle) * share;
      const dz = Math.cos(angle) * edge(angle) * share;
      positions.push(dx, surface(dx, dz, share), dz);
      const at = 1 + (ring - 1) * PUDDLE.segments + step;
      const next = 1 + (ring - 1) * PUDDLE.segments + ((step + 1) % PUDDLE.segments);
      if (ring === 1) indices.push(0, next, at);
      else indices.push(at - PUDDLE.segments, next, at, at - PUDDLE.segments, next - PUDDLE.segments, next);
    }
  }
  const normals = [];
  VertexData.ComputeNormals(positions, indices, normals);
  const data = new VertexData();
  data.positions = positions;
  data.indices = indices;
  data.normals = normals;
  const mesh = new Mesh('poisonSpitPuddle', scene);
  data.applyToMesh(mesh);
  mesh.material = material;
  mesh.parent = root;
  mesh.isPickable = false;
  return { mesh, surface, edge };
}

function makeBubble(scene, material, root) {
  const mesh = CreateSphere('poisonSpitBubble', { diameter: 1, segments: 6 }, scene);
  mesh.material = material;
  mesh.parent = root;
  mesh.isPickable = false;
  mesh.scaling.setAll(0);
  return { mesh, time: -between(BUBBLES.rest), life: 1, size: 0 };
}

function stepBubble(bubble, seconds, puddle) {
  bubble.time += seconds;
  if (bubble.time < 0) return;
  if (bubble.time >= bubble.life || bubble.size === 0) {
    const popped = bubble.size > 0;
    const angle = Math.random() * Math.PI * 2;
    const share = Math.sqrt(Math.random()) * (BUBBLES.spread / PUDDLE.radius);
    const dx = Math.sin(angle) * puddle.edge(angle) * share;
    const dz = Math.cos(angle) * puddle.edge(angle) * share;
    bubble.base = puddle.surface(dx, dz, share);
    bubble.mesh.position.set(dx, bubble.base, dz);
    bubble.life = between(BUBBLES.life);
    bubble.size = between(BUBBLES.size);
    bubble.time = popped ? -between(BUBBLES.rest) : 0;
    bubble.mesh.scaling.setAll(0);
    return;
  }
  const share = bubble.time / bubble.life;
  bubble.mesh.scaling.setAll(bubble.size * Math.sqrt(share));
  bubble.mesh.position.y = bubble.base + BUBBLES.rise * share;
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
  let puddle = null;
  const source = {
    x, y, z, intensity: LIGHT_FLYING, color: LIGHT_COLOR, range: LIGHT_RANGE, shadow: 'none', level, far: true, farOnly: true,
  };
  return {
    source,
    splash: true,
    meshes() {
      return [glob, ...(puddle ? [puddle.mesh] : []), ...bubbles.map((bubble) => bubble.mesh)];
    },
    place(px, py, pz, dirX, dirY, dirZ) {
      root.position.set(px, py, pz);
      source.x = px;
      source.y = py;
      source.z = pz;
      look.set(px + dirX, py + dirY, pz + dirZ);
      root.lookAt(look);
    },
    stick(px, py, pz, groundAt) {
      trail.stop();
      trail.setEnabled(false);
      if (Number.isFinite(py)) root.position.set(px, py, pz);
      root.rotation.set(0, 0, 0);
      glob.setEnabled(false);
      puddle = makePuddle(scene, materials.glob, root, groundAt);
      source.x = root.position.x;
      source.y = root.position.y;
      source.z = root.position.z;
      source.intensity = LIGHT_STUCK;
      for (let index = 0; index < BUBBLES.count; index += 1) bubbles.push(makeBubble(scene, materials.glob, root));
      bubbling = scene.onBeforeRenderObservable.add(() => {
        const seconds = scene.getEngine().getDeltaTime() / 1000;
        for (const bubble of bubbles) stepBubble(bubble, seconds, puddle);
      });
    },
    dispose() {
      if (bubbling) scene.onBeforeRenderObservable.remove(bubbling);
      trail.dispose();
      root.dispose(false, false);
    },
  };
}
