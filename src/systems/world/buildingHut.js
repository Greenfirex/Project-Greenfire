// Část staveb: goblinská chýše z modelu z Meshy rozříznutého na spodek a vršek (připraví tools/prepareHut.mjs);
// uvnitř zmizí vršek a zůstanou nízké stěny. K tomu pelech z listů, neprůchozí stěna podle naměřeného tvaru listí
// (hutWalls.json) s vchodem a u šamanovy chýše malovaný totem. Patří k BuildingSystem (sdílí jeho this).
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { loadModel, instantiateModel, MODEL_SCALE } from '../../utils/assetLoader.js';
import { createBuffer, pushSheet, pushCylinder } from '../../utils/buildingGeometry.js';
import HUT_WALLS from '../../data/catalogs/hutWalls.json';

const TAU = Math.PI * 2;
const ORIGIN = { x: 0, y: 0, z: 0 };
const FROND_COLS = 5;
const FROND_ROWS = 2;
const INSIDE_GIVE = -0.07;
const BLOCK_BOTTOM = -5;
const WALL_TOP = 6;
const MODEL_GROUND_SAMPLES = 16;
const MODEL_LOWER = 'hut_lower';

const between = (rng, [low, high]) => low + rng() * (high - low);
const pick = (rng, list) => list[Math.floor(rng() * list.length)];

function hutShape(hut) {
  const profile = HUT_WALLS[hut.model.src.split('/').pop()];
  const scaled = (list) => list.map((value) => (value === null ? null : value * MODEL_SCALE));
  const inner = scaled(profile.inner);
  const outer = scaled(profile.outer);
  const door = inner.map((value, i) => {
    const middle = ((i + 0.5) / inner.length) * TAU;
    const across = Math.abs(Math.cos(middle)) * ((value || 0) + (outer[i] || 0)) / 2;
    return Math.sin(middle) > 0 && across < hut.doorWidth / 2;
  });
  return { inner, outer, door, reach: Math.max(...outer.filter((value) => value !== null)) };
}

export default {
  buildHut(plan, hut) {
    this.useLayer(plan, 'lower');
    if (hut.bed) this.hutBed(plan, hut);
    if (hut.totem) this.hutTotem(plan, hut, hut.totem);
    this.hutModel(plan, hut);
    this.hutWalls(plan, hut);
  },

  hutModel(plan, hut) {
    const { reach } = hutShape(hut);
    let low = Infinity;
    for (let i = 0; i < MODEL_GROUND_SAMPLES; i += 1) {
      const a = (i / MODEL_GROUND_SAMPLES) * TAU;
      low = Math.min(low, plan.groundAt(Math.cos(a) * reach, Math.sin(a) * reach));
    }
    loadModel(this.s, hut.model.src).then((template) => {
      if (!template || plan.root.isDisposed()) return;
      const node = instantiateModel(this.s, template, `${plan.name}_hut`);
      if (!node) return;
      node.parent = plan.root;
      node.position.set(0, low - hut.model.sink, 0);
      for (const mesh of node.getChildMeshes()) this.addPartMesh(plan, mesh, mesh.name.includes(MODEL_LOWER) ? 'lower' : 'roof');
    });
  },

  hutFrondMaterial(plan, hut) {
    return this.drawnMaterial(`buildingFrondMat_${plan.key}`, () => new Texture(hut.fronds.texture, this.s), true);
  },

  hutBed(plan, hut) {
    const { rng } = plan;
    const { bed, fronds } = hut;
    const buffer = createBuffer();
    for (let i = 0; i < bed.fronds; i += 1) {
      const yaw = bed.yaw + (rng() - 0.5) * 0.9;
      const length = between(rng, bed.length);
      const width = fronds.width;
      const cx = bed.at[0] + (rng() - 0.5) * bed.spread[0];
      const cz = bed.at[1] + (rng() - 0.5) * bed.spread[1];
      const dirX = Math.cos(yaw);
      const dirZ = Math.sin(yaw);
      const lift = 0.025 + i * 0.008;
      const shade = 1 + (rng() - 0.5) * fronds.shadeSpread;
      const tint = pick(rng, fronds.colors).map((value) => value * shade);
      pushSheet(buffer, FROND_COLS, FROND_ROWS, (u, v) => {
        const along = (u - 0.5) * length;
        const across = (v - 0.5) * width;
        const x = cx + dirX * along - dirZ * across;
        const z = cz + dirZ * along + dirX * across;
        return [x, plan.groundAt(x, z) + lift + 0.04 * (1 - (2 * Math.abs(v - 0.5)) ** 2), z];
      }, (x, y, z, up) => plan.paint(tint, x, y, z, up));
    }
    plan.sheets.push({ suffix: 'bed', buffer, material: this.hutFrondMaterial(plan, hut), part: 'lower' });
  },

  hutTotem(plan, hut, totem) {
    const [x, z] = totem.at;
    const foot = plan.groundAt(x, z) - totem.sink;
    const wood = hut.sticks.tint;
    const bands = totem.bands;
    const facing = totem.facing;
    const paint = (px, py, pz, up) => {
      const band = bands[Math.floor(Math.max(0, py - foot) / totem.band) % bands.length];
      return plan.paint(band || wood, px, py, pz, up);
    };
    const tile = hut.sticks.tile;
    const pole = (from, to, radius, bulge = 0) => pushCylinder(plan.logs, ORIGIN, from, to, radius, paint, { sides: 10, tile, bulge, segments: 6 });
    pole([x, foot, z], [x, totem.height, z], totem.radius, 0);
    totem.heads.forEach((y, i) => {
      pole([x, y, z], [x, y + totem.head, z], totem.radius * 1.35, 0.3);
      const nose = [x + Math.cos(facing) * totem.radius * 1.2, y + totem.head * 0.45, z + Math.sin(facing) * totem.radius * 1.2];
      const tip = [nose[0] + Math.cos(facing) * totem.nose, nose[1] - (i === 0 ? totem.nose * 0.6 : 0.02), nose[2] + Math.sin(facing) * totem.nose];
      pushCylinder(plan.logs, ORIGIN, nose, tip, totem.radius * 0.35, paint, { sides: 6, tile, taper: 0.6 });
    });
    const across = [-Math.sin(facing), Math.cos(facing)];
    const armY = totem.height - totem.head * 0.6;
    const arm = (side) => [x + across[0] * totem.arm * side, armY + 0.12, z + across[1] * totem.arm * side];
    pushCylinder(plan.logs, ORIGIN, arm(-1), arm(1), totem.radius * 0.4, paint, { sides: 6, tile });
    const buffer = createBuffer();
    for (const side of [-1, 1]) {
      const [ax, ay, az] = arm(side * 0.85);
      const shade = 1 + (plan.rng() - 0.5) * hut.fronds.shadeSpread;
      const tint = pick(plan.rng, hut.fronds.colors).map((value) => value * shade);
      pushSheet(buffer, FROND_COLS, FROND_ROWS, (u, v) => [
        ax + across[0] * (v - 0.5) * 0.25,
        ay - u * totem.hang,
        az + across[1] * (v - 0.5) * 0.25 + 0.03 * u * u,
      ], (px, py, pz, up) => plan.paint(tint, px, py, pz, up));
    }
    plan.sheets.push({ suffix: 'totem', buffer, material: this.hutFrondMaterial(plan, hut), part: 'lower' });
  },

  hutWalls(plan, hut) {
    const shape = hutShape(hut);
    const chords = shape.outer.length;
    for (let i = 0; i < chords; i += 1) {
      const inner = shape.inner[i];
      const outer = shape.outer[i];
      if (shape.door[i] || inner === null || outer === null) continue;
      const r = (inner + INSIDE_GIVE + outer) / 2;
      const half = Math.max(0, (outer - inner - INSIDE_GIVE) / 2);
      const [x1, z1] = [Math.cos((i / chords) * TAU) * r, Math.sin((i / chords) * TAU) * r];
      const [x2, z2] = [Math.cos(((i + 1) / chords) * TAU) * r, Math.sin(((i + 1) / chords) * TAU) * r];
      const [cornerX, cornerZ] = Math.hypot(x2, z1) >= Math.hypot(x1, z2) ? [x2, z1] : [x1, z2];
      const alongX = { alongX: true, at: cornerZ, from: Math.min(x1, x2), to: Math.max(x1, x2) };
      const alongZ = { alongX: false, at: cornerX, from: Math.min(z1, z2), to: Math.max(z1, z2) };
      for (const run of [alongX, alongZ]) plan.blocks.push({ ...run, bottom: BLOCK_BOTTOM, top: WALL_TOP, half });
    }
    plan.outline = shape.inner.map((inner, i) => {
      const a = ((i + 0.5) / chords) * TAU;
      const reach = shape.door[i] ? shape.reach + hut.porch : inner;
      return [Math.cos(a) * reach, Math.sin(a) * reach];
    });
    const [x0, z0, x1, z1] = [-shape.reach, -shape.reach, shape.reach, shape.reach];
    plan.keepClear.push({ x0, z0, x1, z1 });
    if (hut.totem) {
      const [tx, tz] = hut.totem.at;
      const half = hut.totem.radius * 1.6;
      plan.keepClear.push({ x0: tx - 0.4, z0: tz - 0.4, x1: tx + 0.4, z1: tz + 0.4 });
      plan.blocks.push({ alongX: true, at: tz, from: tx - half, to: tx + half, bottom: BLOCK_BOTTOM, top: hut.totem.height, half });
    }
  },
};
