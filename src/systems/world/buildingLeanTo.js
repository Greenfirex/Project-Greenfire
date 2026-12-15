// Rybářský přístřešek z modelu z Meshy (připraví tools/prepareShelter.mjs): prkenné stěny do U, podlaha a šikmá střecha,
// na kterou se nahází pár kapradinových listů. Podlaha leží na nejvyšším místě pod stavbou a má vlastní chodicí plochu. Střecha i listí zmizí, když pod ni postava vejde.
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { loadModel, instantiateModel, MODEL_SCALE } from '../../utils/assetLoader.js';
import { createBuffer, pushSheet } from '../../utils/buildingGeometry.js';

const MODEL_LOWER = 'hut_lower';

function roofY(shape, x) {
  const t = Math.min(1, Math.max(0, (x - shape.back) / (shape.front - shape.back)));
  return shape.roofBack + (shape.roofFront - shape.roofBack) * t;
}

function pushFern(buffer, plan, cfg, base, lift, color) {
  const { shape, fern } = cfg;
  const [u0, u1, aspect] = fern.frames[Math.floor(plan.rng() * fern.frames.length)];
  const length = fern.length * (0.75 + plan.rng() * 0.5);
  const width = length * aspect;
  const x = shape.back + (shape.front - shape.back) * plan.rng();
  const z = (plan.rng() * 2 - 1) * shape.side;
  const yaw = plan.rng() * Math.PI * 2;
  const dir = [Math.cos(yaw), Math.sin(yaw)];
  const bend = (plan.rng() - 0.5) * fern.bend;
  let shadeAt = 1;
  const point = (u, v) => {
    const tip = 1 - v;
    const along = (tip - 0.5) * length;
    const across = (u - 0.5) * width + bend * tip * tip;
    const px = x + dir[0] * along - dir[1] * across;
    const pz = z + dir[1] * along + dir[0] * across;
    const out = Math.max(0, shape.back - px, px - shape.front, Math.abs(pz) - shape.side);
    const arch = fern.arch * Math.sin(Math.PI * v) * (1 - (2 * u - 1) ** 2) - fern.curl * tip ** 2;
    shadeAt = fern.root + (1 - fern.root) * Math.min(1, tip * 1.8);
    return [px, base + roofY(shape, px) + lift + arch - out * fern.droop, pz];
  };
  const start = buffer.uvs.length;
  pushSheet(buffer, 2, 4, point, () => color.map((value) => value * shadeAt));
  for (let i = start; i < buffer.uvs.length; i += 2) buffer.uvs[i] = u0 + (u1 - u0) * buffer.uvs[i];
}

function pushFerns(system, plan, cfg, base) {
  const { fern } = cfg;
  const buffer = createBuffer();
  for (let i = 0; i < fern.count; i++) {
    const tones = plan.rng() < cfg.dryChance ? cfg.dry : cfg.ferns;
    const tone = tones[Math.floor(plan.rng() * tones.length)];
    const shade = 0.85 + plan.rng() * 0.3;
    pushFern(buffer, plan, cfg, base, fern.lift + i * fern.step, tone.map((value) => value * shade));
  }
  const material = system.drawnMaterial(`buildingFernMat_${plan.key}`, () => new Texture(fern.texture, system.s), true);
  plan.sheets.push({ suffix: 'ferns', buffer, material, part: 'roof' });
}

export function buildLeanTo(system, plan, cfg) {
  const { shape, wall } = cfg;
  const corners = [[shape.back, -shape.side], [shape.back, shape.side], [shape.front, -shape.side], [shape.front, shape.side]];
  const ground = Math.min(...corners.map(([x, z]) => plan.groundAt(x, z)));
  const base = -shape.floor;
  loadModel(system.s, cfg.model.src).then((template) => {
    if (!template || plan.root.isDisposed()) return;
    const node = instantiateModel(system.s, template, `${plan.name}_shelter`);
    if (!node) return;
    node.parent = plan.root;
    node.scaling.scaleInPlace(1 / MODEL_SCALE);
    node.position.set(0, base, 0);
    for (const mesh of node.getChildMeshes()) {
      if (cfg.model.tint && mesh.material && mesh.material.albedoColor) mesh.material.albedoColor = new Color3(...cfg.model.tint);
      system.addPartMesh(plan, mesh, mesh.name.includes(MODEL_LOWER) ? 'lower' : 'roof');
    }
  });
  plan.walk.push({ x0: shape.back, x1: shape.front, z0: -shape.side, z1: shape.side, y: 0 });
  const top = base + shape.wallTop;
  const back = shape.back + wall / 2;
  const side = shape.side - wall / 2;
  plan.blocks.push({ alongX: false, at: back, from: -shape.side, to: shape.side, half: wall / 2, bottom: ground, top });
  for (const z of [-side, side]) plan.blocks.push({ alongX: true, at: z, from: shape.back, to: shape.front, half: wall / 2, bottom: ground, top });
  system.useLayer(plan, 'roof');
  pushFerns(system, plan, cfg, base);
  system.useLayer(plan, 'lower');
  plan.outline = [[shape.back, -shape.side], [shape.front, -shape.side], [shape.front, shape.side], [shape.back, shape.side]];
  plan.lowerTop = top;
}
