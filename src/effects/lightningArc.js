// Bleskový výboj z malovaných snímků (tools/spellTextures.mjs) — tenký, skoro rovný pás natočený ke kameře mezi dvěma místy (createLightningArc),
// jiskření v místě zásahu a v dlani (createSparkBall) a ožehlá stopa na zemi (createScorch).
// Snímky se rychle střídají, takže blesk cuká. Okolí osvítí přes `source` (přidělí ho systém světel ohně).
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { paintedMaterial, createGroundPaint } from './paintedEffects.js';
import { LIGHTNING_BOLT_TEXTURE, LIGHTNING_SPARK_TEXTURE, SCORCH_TEXTURE } from '../data/catalogs/assetPaths.js';

const LIGHT = { color: new Color3(0.6, 0.72, 1), range: 7, power: 0.9 };
const BOLT = { frames: 8, height: 0.5, piece: 4, seconds: 0.42, reshape: 0.055, fadeFrom: 0.5 };
const SPARK = { frames: 4, size: 1.15, reshape: 0.05 };
const SCORCH = { size: 1.5, hold: 3, fade: 1.5 };

function pick(count, last) {
  const next = Math.floor(Math.random() * (count - 1));
  return next >= last ? next + 1 : next;
}

function boltStrip(scene, from, to) {
  const along = to.subtract(from);
  const pieces = Math.max(1, Math.round(along.length() / BOLT.piece));
  const mesh = new Mesh('lightningBolt', scene);
  const positions = new Float32Array(pieces * 12);
  const uvs = new Float32Array(pieces * 8);
  const indices = Array.from({ length: pieces }, (_, piece) => [0, 1, 2, 2, 1, 3].map((corner) => piece * 4 + corner)).flat();
  const frames = new Array(pieces).fill(-1);
  const face = () => {
    const camera = scene.activeCamera;
    const view = camera ? camera.globalPosition.subtract(Vector3.Center(from, to)) : Vector3.Up();
    const side = Vector3.Cross(along, view).normalize().scaleInPlace(BOLT.height / 2);
    for (let piece = 0; piece < pieces; piece += 1) {
      for (let corner = 0; corner < 4; corner += 1) {
        const share = (piece + (corner >> 1)) / pieces;
        const sign = corner % 2 ? 1 : -1;
        const at = (piece * 4 + corner) * 3;
        positions[at] = from.x + along.x * share + side.x * sign;
        positions[at + 1] = from.y + along.y * share + side.y * sign;
        positions[at + 2] = from.z + along.z * share + side.z * sign;
      }
    }
  };
  const shuffle = () => {
    for (let piece = 0; piece < pieces; piece += 1) {
      frames[piece] = pick(BOLT.frames, frames[piece]);
      const flip = Math.random() < 0.5;
      for (let corner = 0; corner < 4; corner += 1) {
        const at = (piece * 4 + corner) * 2;
        uvs[at] = corner >> 1;
        uvs[at + 1] = (frames[piece] + ((corner % 2 === 1) !== flip ? 1 : 0)) / BOLT.frames;
      }
    }
  };
  face();
  shuffle();
  const data = new VertexData();
  Object.assign(data, { positions, uvs, indices, normals: new Float32Array(positions.length).map((_, index) => (index % 3 === 1 ? 1 : 0)) });
  data.applyToMesh(mesh, true);
  mesh.material = paintedMaterial(scene, 'lightningBolt', LIGHTNING_BOLT_TEXTURE);
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  return {
    mesh,
    face() {
      face();
      mesh.updateVerticesData(VertexBuffer.PositionKind, positions);
    },
    shuffle() {
      shuffle();
      mesh.updateVerticesData(VertexBuffer.UVKind, uvs);
    },
  };
}

export function createSparkBall(scene, size, parent = null) {
  const mesh = CreatePlane('lightningSpark', { size, updatable: true }, scene);
  mesh.material = paintedMaterial(scene, 'lightningSpark', LIGHTNING_SPARK_TEXTURE);
  mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
  mesh.parent = parent;
  mesh.isPickable = false;
  let frame = -1;
  const shuffle = () => {
    frame = pick(SPARK.frames, frame);
    const [left, right] = [frame / SPARK.frames, (frame + 1) / SPARK.frames];
    const [a, b] = Math.random() < 0.5 ? [left, right] : [right, left];
    mesh.updateVerticesData(VertexBuffer.UVKind, [a, 0, b, 0, b, 1, a, 1]);
  };
  shuffle();
  let shaped = performance.now();
  return {
    mesh,
    update() {
      const now = performance.now();
      if (now - shaped < SPARK.reshape * 1000) return;
      shaped = now;
      shuffle();
    },
    dispose() {
      mesh.dispose(false, false);
    },
  };
}

export function createLightningArc(scene, from, to) {
  const strip = boltStrip(scene, new Vector3(from.x, from.y, from.z), new Vector3(to.x, to.y, to.z));
  const spark = createSparkBall(scene, SPARK.size);
  spark.mesh.position.set(to.x, to.y, to.z);
  const source = { x: to.x, y: to.y + 0.6, z: to.z, intensity: LIGHT.power, color: LIGHT.color, range: LIGHT.range, shadow: 'none', level: to.level || 0, far: true, farOnly: true };
  let age = 0;
  let shaped = 0;
  return {
    source,
    update(seconds) {
      age += seconds;
      const left = Math.max(0, 1 - age / BOLT.seconds);
      const shown = Math.min(1, left / BOLT.fadeFrom);
      strip.mesh.visibility = shown;
      spark.mesh.visibility = shown;
      spark.mesh.scaling.setAll(0.7 + 0.5 * (1 - left));
      source.intensity = LIGHT.power * left * (0.6 + 0.4 * Math.random());
      strip.face();
      spark.update();
      if (age - shaped < BOLT.reshape) return;
      shaped = age;
      strip.shuffle();
    },
    done() {
      return age >= BOLT.seconds;
    },
    dispose() {
      strip.mesh.dispose(false, false);
      spark.dispose();
    },
  };
}

export function createScorch(scene, at, groundAt) {
  return createGroundPaint(scene, 'lightningScorch', SCORCH_TEXTURE, at, groundAt, SCORCH);
}
