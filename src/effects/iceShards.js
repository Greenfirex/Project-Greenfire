// Ledové krystaly — shluk otáčející se nad dlaní, trojice rampouchů v letu a bodce, které při zásahu vyrazí ze země a rozletí se z nich střepy.
// Krystal je šestihranný s malovaným ledem na stěnách a každá stěna je jinak tmavá, takže vypadá broušeně i bez světel. Pod bodci zůstane jinovatka.
// Bodce po chvíli zajedou zpátky a scéna je uklidí.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { createGroundPaint } from './paintedEffects.js';
import { ICE_TEXTURE, FROST_TEXTURE } from '../data/catalogs/assetPaths.js';

const SIDES = 6;
const RINGS = [[-0.5, 0], [-0.34, 0.36], [0.16, 0.5], [0.5, 0]];
const TIP_LEAN = 0.16;
const SUN = new Vector3(0.45, 0.75, 0.48).normalize();
const SHADE = { dark: 0.55, light: 0.6, uneven: 0.16 };
const FROST = { size: 2.6, hold: 4, fade: 2 };
const HELD = [
  { length: 0.42, width: 0.12, at: [0, 0, 0], tilt: [0, 0] },
  { length: 0.24, width: 0.08, at: [0.09, -0.055, 0.015], tilt: [0.1, -0.5] },
  { length: 0.21, width: 0.07, at: [-0.07, -0.07, 0.05], tilt: [0.45, 0.4] },
  { length: 0.18, width: 0.065, at: [-0.015, -0.075, -0.085], tilt: [-0.55, 0.1] },
];
const VOLLEY = [
  { length: 0.75, width: 0.12, at: [0, 0, 0.12], tilt: [0, 0] },
  { length: 0.5, width: 0.085, at: [0.13, 0.05, -0.14], tilt: [0, 0] },
  { length: 0.5, width: 0.085, at: [-0.12, -0.05, -0.2], tilt: [0, 0] },
];
const SPIKES = { count: 9, length: [0.6, 1.25], width: [0.16, 0.27], ring: [0.15, 0.6], lean: 0.55, rise: 0.09, hold: 1.1, sink: 0.45 };
const SPLINTERS = { count: 14, length: [0.08, 0.2], width: 0.05, push: [1.5, 3.8], lift: [1.8, 4.2], gravity: 11, spin: 14, seconds: 0.75 };

const materialByScene = new WeakMap();

export const HELD_HEIGHT = HELD[0].length;

function iceMaterial(scene) {
  if (materialByScene.has(scene)) return materialByScene.get(scene);
  const material = new StandardMaterial('iceShard', scene);
  material.disableLighting = true;
  material.emissiveColor = Color3.White();
  material.diffuseTexture = new Texture(ICE_TEXTURE, scene);
  material.backFaceCulling = false;
  material.specularColor = Color3.Black();
  materialByScene.set(scene, material);
  return material;
}

function crystal(scene, length, width, along) {
  const lean = Math.random() * Math.PI * 2;
  const shift = Math.random();
  const point = (ring, side) => {
    const [height, radius] = RINGS[ring];
    const turn = (side / SIDES) * Math.PI * 2;
    const tip = ring === RINGS.length - 1 ? TIP_LEAN * width : 0;
    const x = Math.cos(turn) * radius * width + Math.cos(lean) * tip;
    const z = Math.sin(turn) * radius * width + Math.sin(lean) * tip;
    return along === 'y' ? new Vector3(x, height * length, z) : new Vector3(x, z, height * length);
  };
  const data = new VertexData();
  Object.assign(data, { positions: [], colors: [], uvs: [], indices: [], normals: [] });
  for (let ring = 0; ring < RINGS.length - 1; ring += 1) {
    for (let side = 0; side < SIDES; side += 1) {
      const corners = [[ring, side], [ring, side + 1], [ring + 1, side], [ring + 1, side + 1]];
      const [a, b, c, d] = corners.map(([r, s]) => point(r, s));
      const normal = Vector3.Cross(b.subtract(a).addInPlace(d.subtract(c)), c.subtract(a).addInPlace(d.subtract(b))).normalize();
      if (Vector3.Dot(normal, a.add(b).addInPlace(c).addInPlace(d)) < 0) normal.scaleInPlace(-1);
      const shade = SHADE.dark + SHADE.light * Math.max(0, Vector3.Dot(normal, SUN)) + (Math.random() - 0.5) * SHADE.uneven;
      const first = data.positions.length / 3;
      [a, b, c, d].forEach((corner, index) => {
        const [r, s] = corners[index];
        data.positions.push(corner.x, corner.y, corner.z);
        data.normals.push(normal.x, normal.y, normal.z);
        data.colors.push(shade, shade, shade, 1);
        data.uvs.push(shift + (s / SIDES) * 1.2, shift + RINGS[r][0] * 0.9);
      });
      data.indices.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
    }
  }
  const mesh = new Mesh('iceShard', scene);
  data.applyToMesh(mesh);
  mesh.material = iceMaterial(scene);
  mesh.isPickable = false;
  return mesh;
}

function cluster(scene, shards, along) {
  const [main, ...rest] = shards.map(({ length, width, at, tilt }) => {
    const mesh = crystal(scene, length, width, along);
    mesh.position.fromArray(at);
    mesh.rotation.set(tilt[0], 0, tilt[1]);
    return mesh;
  });
  for (const mesh of rest) mesh.parent = main;
  return main;
}

export const createHeldIce = (scene) => cluster(scene, HELD, 'y');
export const createIceVolley = (scene) => cluster(scene, VOLLEY, 'z');

export function createFrost(scene, at, groundAt) {
  return createGroundPaint(scene, 'iceFrost', FROST_TEXTURE, at, groundAt, FROST);
}

const within = ([low, high]) => low + Math.random() * (high - low);

export function createIceBurst(scene, { x, y, z }, struckY, grave = null) {
  const root = new TransformNode('iceBurst', scene);
  root.position.set(x, y, z);
  const count = grave ? SPIKES.count * 2 : SPIKES.count;
  const hold = grave ? grave.freeze : SPIKES.hold;
  const spikes = Array.from({ length: count }, (_, index) => {
    const turn = ((index + Math.random() * 0.6) / count) * Math.PI * 2;
    const out = grave ? grave.radius * (index % 2 ? 0.78 : 0.42) : index ? within(SPIKES.ring) : 0;
    const length = grave ? (index % 2 ? 1.55 : 0.95) : 1.15 - out * 0.6;
    const mesh = crystal(scene, within(SPIKES.length) * length, within(SPIKES.width), 'y');
    mesh.parent = root;
    mesh.position.set(Math.cos(turn) * out, 0, Math.sin(turn) * out);
    const lean = grave ? -0.26 : SPIKES.lean * (out / SPIKES.ring[1]);
    mesh.rotation.set(Math.sin(turn) * lean, 0, -Math.cos(turn) * lean);
    mesh.scaling.y = 0.001;
    return { mesh, delay: out * 0.12 };
  });
  const splinters = Array.from({ length: SPLINTERS.count }, () => {
    const mesh = crystal(scene, within(SPLINTERS.length), SPLINTERS.width, 'y');
    const turn = Math.random() * Math.PI * 2;
    const push = within(SPLINTERS.push);
    mesh.parent = root;
    mesh.position.y = struckY - y;
    return { mesh, speed: new Vector3(Math.cos(turn) * push, within(SPLINTERS.lift), Math.sin(turn) * push), spin: (Math.random() - 0.5) * SPLINTERS.spin };
  });
  const total = hold + SPIKES.sink;
  let age = 0;
  return {
    update(seconds) {
      age += seconds;
      const sunk = Math.max(0, Math.min(1, (age - hold) / SPIKES.sink));
      for (const { mesh, delay } of spikes) {
        const grown = Math.max(0, Math.min(1, (age - delay) / SPIKES.rise));
        mesh.scaling.y = Math.max(0.001, grown * (1 - sunk * sunk));
      }
      const small = Math.max(0, 1 - age / SPLINTERS.seconds);
      for (const { mesh, speed, spin } of splinters) {
        mesh.setEnabled(small > 0);
        speed.y -= SPLINTERS.gravity * seconds;
        mesh.position.addInPlace(speed.scale(seconds));
        mesh.rotation.x += spin * seconds;
        mesh.rotation.z += spin * 0.7 * seconds;
        mesh.scaling.setAll(Math.min(1, small * 2.5) || 0.001);
      }
    },
    done() {
      return age >= total;
    },
    dispose() {
      root.dispose(false, false);
    },
  };
}
