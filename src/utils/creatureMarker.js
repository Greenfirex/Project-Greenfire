// Značky nad tvory. Každý obrázek i snímek pohybujících se hvězd a vlnek sdílejí všichni tvorové ve scéně.
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import '@babylonjs/core/Meshes/Builders/planeBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';

const TEXTURE_SIZE = 128;
const INK = '#211209';
const GOLD = ['#fff8b0', '#ffbf31', '#d67a0b'];
const RED = ['#ffb071', '#ff4827', '#c9180b'];
const ICE = ['#ffffff', '#bce6ff', '#78accf'];
const cache = new WeakMap();
const FRAMES = 12;

function enamel(ctx, outline, top, bottom, colors = GOLD) {
  const shape = new Path2D(outline);
  const gradient = ctx.createLinearGradient(0, top, 0, bottom);
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(0.52, colors[1]);
  gradient.addColorStop(1, colors[2]);
  ctx.lineWidth = 13;
  ctx.strokeStyle = INK;
  ctx.stroke(shape);
  ctx.fillStyle = gradient;
  ctx.fill(shape);
}

function facet(ctx, path, color = '#fff6cd') {
  ctx.fillStyle = color;
  ctx.fill(new Path2D(path));
}

function drawMark(ctx, icon, phase) {
  ctx.lineJoin = 'round';
  if (icon === 'eye') {
    enamel(ctx, 'M9 65 Q63 -3 119 65 Q64 128 9 65Z', 31, 98);
    facet(ctx, 'M11 65 Q63 -3 117 64 Q63 19 11 65Z', '#ae5a09');
    facet(ctx, 'M20 59 Q60 11 98 48 Q60 24 20 59Z');
    facet(ctx, 'M43 63 a21 21 0 1 0 42 0 a21 21 0 1 0 -42 0', INK);
    facet(ctx, 'M50 55 l7 -7 7 7 -7 7Z');
  } else if (icon === 'rally') {
    enamel(ctx, 'M10 64 L34 37 58 64 34 91Z', 37, 91);
    facet(ctx, 'M10 64 L34 37 32 64Z');
    for (let i = 0; i < 2; i++) {
      const t = (phase + i * 0.5) % 1;
      ctx.save();
      ctx.globalAlpha = Math.min(1, 5 * t, 5 * (1 - t));
      ctx.translate(48 + 44 * t, 64);
      ctx.scale(1, 0.38 + 0.7 * t);
      enamel(ctx, 'M0 -43 Q36 0 0 43 L10 51 Q54 0 10 -51Z', -51, 51);
      ctx.restore();
    }
  } else if (icon === 'bang') {
    enamel(ctx, 'M40 16 L87 10 74 77 54 80Z M48 101 L64 86 80 101 64 117Z', 10, 112, RED);
    facet(ctx, 'M40 16 L87 10 60 25Z M48 101 L64 86 61 101Z');
    facet(ctx, 'M87 10 L74 77 66 78 71 30Z M64 117 L80 101 65 101Z', '#ac190e');
  } else if (icon === 'doubt') {
    enamel(ctx, 'M27 37 C35 1 101 1 101 37 C101 61 72 62 72 79 L52 79 C50 55 79 50 79 37 C79 22 52 22 47 44Z M47 102 L62 87 78 102 62 117Z', 10, 113);
    facet(ctx, 'M30 35 Q44 5 78 16 Q48 15 37 38Z M47 102 L62 87 60 102Z');
  } else if (icon === 'sleep') {
    for (const [x, y, size] of [[11, 54, 1], [70, 19, 0.8]]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.15);
      ctx.scale(size, size);
      enamel(ctx, 'M0 0 H53 V13 L21 48 H54 V62 H0 V49 L31 14 H0Z', 0, 62, ICE);
      ctx.restore();
    }
  } else if (icon === 'stun') {
    enamel(ctx, 'M11 81 Q63 101 116 49 Q89 109 11 81Z', 49, 95);
    for (let i = 0; i < 3; i++) {
      const angle = (phase + i) * Math.PI * 2 / 3;
      ctx.save();
      ctx.translate(64 + 40 * Math.cos(angle), 57 + 20 * Math.sin(angle) - 12 * Math.cos(angle));
      const size = 0.87 + 0.16 * Math.sin(angle);
      ctx.scale(size, size);
      enamel(ctx, 'M0 -22 L7 -7 21 0 7 7 0 22 -7 7 -21 0 -7 -7Z', -12, 21);
      ctx.restore();
    }
  }
}

function markerTexture(scene, icon, frame) {
  if (!cache.has(scene)) cache.set(scene, new Map());
  const textures = cache.get(scene);
  const key = `creatureMark_${icon}_${frame}`;
  if (!textures.has(key)) {
    const texture = new DynamicTexture(key, TEXTURE_SIZE, scene, true);
    drawMark(texture.getContext(), icon, frame / FRAMES);
    texture.hasAlpha = true;
    texture.update();
    textures.set(key, texture);
  }
  return textures.get(key);
}

export function createCreatureMarker(scene, size = 0.48) {
  const plane = MeshBuilder.CreatePlane('creatureMark', { size }, scene);
  const material = new StandardMaterial('creatureMarkMat', scene);
  material.emissiveColor = new Color3(0, 0, 0);
  material.diffuseColor = new Color3(0, 0, 0);
  material.specularColor = new Color3(0, 0, 0);
  material.disableLighting = true;
  material.fogEnabled = false;
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  plane.material = material;
  plane.billboardMode = Mesh.BILLBOARDMODE_ALL;
  plane.isPickable = false;
  plane.receiveShadows = false;
  plane.renderingGroupId = 1;
  setMarkerIcon(plane, scene, 'eye', 0);
  plane.setEnabled(false);
  return plane;
}

export function setMarkerIcon(plane, scene, icon, age) {
  const frame = icon === 'stun' || icon === 'rally' ? Math.floor(age * 18) % FRAMES : 0;
  const texture = markerTexture(scene, icon, frame);
  if (plane.material.emissiveTexture === texture) return;
  plane.material.emissiveTexture = texture;
  plane.material.opacityTexture = texture;
}
