// Žebříky mezi jeskyní a poklopem v podlaze stavby: spočítá, kudy po nich postava leze (příčky sedí na její krok),
// a postaví je z kulatiny. Kdo po nich leze a kdy, řídí scéna.
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { LOG_TEXTURE, LOG_NORMAL } from '../../data/catalogs/assetPaths.js';
import { createBuffer, meshFromBuffer, pushCylinder } from '../../utils/buildingGeometry.js';
import { createRng, seedFor } from '../../utils/rng.js';

const RAIL_HALF = 0.37;
const RAIL_RADIUS = 0.05;
const RUNG_RADIUS = 0.032;
const BELOW_HATCH = 0.04;
const TINT = [0.78, 0.68, 0.52];
const TILE = 1.2;
const BODY_REACH = 1.9;
const EDGE_STAND = 0.5;
const BRINK_STAND = 0.15;
const BRACE_OUT = 0.05;
const BRACE_AHEAD = 0.22;
const BRACE_LIFT = 0.12;
const PICK_HEIGHT = 3;
const PICK_HALF = 0.5;

export default class LadderSystem {

  constructor(scene) {
    this.s = scene;
    this.ladders = [];
    this.material = null;
    this.floorAt = null;
  }

  build(hatches, step) {
    for (const ladder of this.ladders) ladder.mesh.dispose(false, false);
    this.ladders = [];
    for (const hatch of hatches) {
      const floor = this.floorAt(hatch.x, hatch.z, hatch.level);
      if (!Number.isFinite(floor) || floor > hatch.y - step.topRise - step.rise) continue;
      this.ladders.push(this.buildLadder(hatch, this.routeOf(hatch, floor, step), step));
    }
  }

  routeOf(hatch, floor, step) {
    const ahead = new Vector3(Math.sin(hatch.facing), 0, Math.cos(hatch.facing));
    const top = new Vector3(hatch.x, hatch.y - step.topRise, hatch.z).add(ahead.scale(hatch.size / 2 - step.grip));
    const cycles = Math.max(1, Math.round((2 * (top.y - floor)) / step.rise) / 2);
    const foot = top.subtract(ahead.scale(cycles * step.ahead));
    foot.y = floor;
    const exit = top.add(ahead.scale(step.topAhead));
    exit.y = hatch.y;
    const [edge, brink] = [EDGE_STAND, BRINK_STAND].map((out) => new Vector3(hatch.x, hatch.y, hatch.z).add(ahead.scale(hatch.size / 2 + out)));
    const brace = new Vector3(hatch.x, hatch.y + BRACE_LIFT, hatch.z).add(ahead.scale(BRACE_AHEAD)).add(new Vector3(-ahead.z, 0, ahead.x).scale(hatch.size / 2 + BRACE_OUT));
    return { foot, top, exit, edge, brink, brace, ahead, cycles, facing: hatch.facing, level: { foot: hatch.level, top: 0 } };
  }

  buildLadder(hatch, route, step) {
    const height = route.exit.y - BELOW_HATCH - route.foot.y;
    const lean = (route.cycles * step.ahead) / (route.top.y - route.foot.y);
    const depthAt = (y) => step.toes + y * lean;
    const rng = createRng(seedFor(0, 'ladder', Math.round(hatch.x), Math.round(hatch.z)));
    const buffer = createBuffer();
    const origin = { x: 0, y: 0, z: 0 };
    const wood = () => {
      const shade = 0.85 + rng() * 0.3;
      return () => TINT.map((value) => value * shade);
    };
    const log = (from, to, radius, segments) => pushCylinder(buffer, origin, from, to, radius, wood(), { sides: 8, segments, tile: TILE, taper: (rng() - 0.5) * 0.2, bulge: 0.08 });
    for (const side of [-1, 1]) log([side * RAIL_HALF, -0.05, depthAt(-0.05)], [side * RAIL_HALF, height, depthAt(height)], RAIL_RADIUS, 8);
    const gap = (route.top.y - route.foot.y) / route.cycles / 2;
    for (let y = step.sole; y < height - 0.08; y += gap) {
      const reach = () => RAIL_HALF + 0.05 + rng() * 0.05;
      log([-reach(), y + (rng() - 0.5) * 0.02, depthAt(y)], [reach(), y + (rng() - 0.5) * 0.02, depthAt(y)], RUNG_RADIUS, 3);
    }
    const mesh = meshFromBuffer(`ladder_${hatch.id}`, buffer, this.s);
    mesh.position.copyFrom(route.foot);
    mesh.rotation.y = route.facing;
    mesh.material = this.ladderMaterial();
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    const pad = CreateBox(`${mesh.name}_pad`, { width: PICK_HALF * 2, height: PICK_HEIGHT, depth: 0.1 }, this.s);
    pad.parent = mesh;
    pad.position.set(0, PICK_HEIGHT / 2, depthAt(PICK_HEIGHT / 2));
    pad.rotation.x = Math.atan(lean);
    pad.isVisible = false;
    pad.isPickable = false;
    const near = depthAt(0) - RAIL_RADIUS;
    return { hatch, route, mesh, pad, body: { near, far: depthAt(BODY_REACH), half: RAIL_HALF + RAIL_RADIUS } };
  }

  ladderMaterial() {
    if (this.material) return this.material;
    const material = new StandardMaterial('ladderMat', this.s);
    material.diffuseTexture = new Texture(LOG_TEXTURE, this.s);
    material.bumpTexture = new Texture(LOG_NORMAL, this.s);
    material.bumpTexture.gammaSpace = false;
    material.specularColor = new Color3(0.03, 0.03, 0.03);
    this.material = material;
    return material;
  }

  meshes() {
    return this.ladders.map((ladder) => ladder.mesh);
  }

  local(ladder, x, z) {
    const { foot, ahead } = ladder.route;
    const dx = x - foot.x;
    const dz = z - foot.z;
    return { side: dx * ahead.z - dz * ahead.x, along: dx * ahead.x + dz * ahead.z };
  }

  gapAt(x, z, level) {
    let best = Infinity;
    for (const ladder of this.ladders) {
      if (ladder.route.level.foot !== level) continue;
      const { side, along } = this.local(ladder, x, z);
      const { near, far, half } = ladder.body;
      best = Math.min(best, Math.hypot(Math.max(0, Math.abs(side) - half), Math.max(0, near - along, along - far)));
    }
    return best;
  }

  footAt(pointerX, pointerY, point, level) {
    const list = this.ladders.filter((ladder) => ladder.route.level.foot === level);
    if (!list.length) return null;
    const hit = this.s.pick(pointerX, pointerY, (mesh) => list.some((ladder) => ladder.pad === mesh));
    if (hit && hit.hit) return list.find((ladder) => ladder.pad === hit.pickedMesh);
    if (!point) return null;
    return list.find((ladder) => {
      const { side, along } = this.local(ladder, point.x, point.z);
      return Math.abs(side) < PICK_HALF && along > -PICK_HALF && along < ladder.body.far;
    }) || null;
  }

  hatchAt(point) {
    if (!point) return null;
    return this.ladders.find(({ hatch }) => Math.hypot(point.x - hatch.x, point.z - hatch.z) < hatch.size * 0.8 && Math.abs(point.y - hatch.y) < 0.6) || null;
  }
}
