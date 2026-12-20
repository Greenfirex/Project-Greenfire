// Krystaly v hlubinách. Z jednotlivých hranolů tvoří trsy a přibarvují okolní skálu podle vzdálenosti.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { hashValues } from '../../utils/noise.js';
import { createBuffer, pushBox, pushCylinder, meshFromBuffer } from '../../utils/buildingGeometry.js';
import { ROPE_BRIDGE } from '../../utils/ropeBridgeShape.js';
import { CELL_SIZE } from '../../utils/gridMath.js';

const LIGHTS = Array.from({ length: 20 }, (_, i) => `crystalLight${i}`);

export class DeepCavePlugin extends MaterialPluginBase {
  constructor(material, crystals) {
    super(material, 'DeepCave', 310, {}, true, true);
    this.crystals = crystals;
  }

  getClassName() {
    return 'DeepCavePlugin';
  }

  getUniforms() {
    return { ubo: LIGHTS.map(name => ({ name, size: 4, type: 'vec4' })) };
  }

  bindForSubMesh(ubo) {
    for (let i = 0; i < LIGHTS.length; i++) {
      const c = this.crystals[i];
      if (!c) ubo.updateFloat4(LIGHTS[i], 0, 0, 0, 0);
      else {
        const radius = Math.min(5, 1.9 + c.height * 0.85);
        ubo.updateFloat4(LIGHTS[i], c.x, c.y + c.height * 0.7, c.z, 1 / (radius * radius));
      }
    }
  }

  getCustomCode(type) {
    if (type === 'vertex') return {
      CUSTOM_VERTEX_DEFINITIONS: `
        varying float vMineral;
        float crystalFalloff(vec3 pos, vec4 source) {
          vec3 delta = pos - source.xyz;
          float d = max(0.0, 1.0 - dot(delta, delta) * source.w);
          return source.w > 0.0 ? d * d * d : 0.0;
        }`,
      CUSTOM_VERTEX_MAIN_END: `vMineral = 0.0;
        ${LIGHTS.map(name => `vMineral += crystalFalloff(vPositionW, ${name});`).join('\n')}`,
    };
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: 'varying float vMineral;',
      CUSTOM_FRAGMENT_BEFORE_FOG: `
        float poolDark = smoothstep(-15.0, -10.0, vPositionW.y);
        float strata = sin(vPositionW.y * 6.1 + vPositionW.x * 0.72 + vPositionW.z * 0.37);
        vec3 shale = mix(baseColor.rgb, vec3(dot(baseColor.rgb, vec3(0.3, 0.56, 0.14))), 0.72);
        color.rgb *= vec3(0.56, 0.54, 0.53) * (0.95 + 0.05 * strata);
        color.rgb += (shale + 0.056) * (vec3(0.08, 0.09, 0.11) + vec3(0.06, 0.36, 0.43) * min(1.0, vMineral));
        color.rgb *= mix(0.045, 1.0, poolDark);`,
    };
  }
}

export function brokenCrossing(scene, banks, material) {
  const b = createBuffer();
  const r = ROPE_BRIDGE;
  const wood = () => r.postTint;
  const rope = () => r.ropeTint;
  const beam = (a, end, radius, paint = wood) => pushCylinder(b, { x: 0, y: 0, z: 0 }, a, end, radius, paint, { sides: 7 });
  for (const { cx, cz, liftY, brokenBridge: dir } of banks) {
    const x = (cx + dir / 2) * CELL_SIZE;
    const z = cz * CELL_SIZE;
    const at = (u, h, v) => [x + dir * u, liftY + h, z + v];
    const plank = (u, y, length, tilt, yaw) => pushBox(b, {
      center: at(u, y, 0), size: [r.plankWidth, r.plankThick, length], tiltZ: dir * tilt, yaw,
    }, wood, r.plankTile);
    for (let i = 0; i < 7; i++) plank(i * r.plankStep - 0.85, 0.08, 1.72, 0, 0.04 * Math.sin(i));
    for (const side of [-1, 1]) {
      const v = side * r.railSide;
      beam(at(-0.88, -0.5, v), at(-0.87, 1.35, v), r.postRadius);
      beam(at(-0.7, -0.13, v), at(1.14, -0.13, v), 0.105);
      beam(at(-0.4, -1.83, v), at(1.05, -0.15, v), r.postRadius);
      const points = [at(-0.88, 1.09, v), at(0.63, 0.45, v), at(1.2, 0, v), at(1.6, -1.17, v), at(1.74, -2.35, v), at(1.68, -3.1 + side * 0.21, v)];
      for (let i = 1; i < points.length; i++) beam(points[i - 1], points[i], r.ropeRadius * 1.6, rope);
    }
    for (let i = 0; i < (dir > 0 ? 9 : 5); i++) {
      if (i === 3) continue;
      const drop = i * 0.28;
      plank(1.2 + 0.52 * (1 - Math.exp(-drop)), -drop, i === 6 ? 0.91 : 1.62, -1.23, i * 0.023);
    }
  }
  const mesh = meshFromBuffer('brokenCrossing', b, scene);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.receiveShadows = true;
  return mesh;
}

export function crystalMesh(scene, crystals, material) {
  const positions = [], indices = [], colors = [];
  for (const { x, y, z, height, chasm } of crystals) {
    for (let i = 0; i < 11; i++) {
      const noise = salt => hashValues(x, z, i, salt);
      const angle = i * 2.4 + noise(1) * 0.45;
      const h = height * (i === 0 ? 1 : (0.32 + noise(2) * 0.54) * (1 - i * 0.048));
      const r = h * (0.09 + 0.065 * noise(3)) * (chasm ? 0.65 : 1);
      const reach = i === 0 ? 0.09 : 0.24 + 0.57 * noise(4);
      const point = (side, t, radius) => {
        const a = angle + side * Math.PI / 3;
        const spread = (h * t * reach + (i ? height * 0.12 : 0)) * (chasm ? 0.61 : 1);
        return [x + Math.cos(angle) * spread + Math.cos(a) * r * radius,
          y + h * t, z + Math.sin(angle) * spread + Math.sin(a) * r * radius];
      };
      for (let side = 0; side < 6; side++) {
        const shade = 0.48 + 0.49 * noise(10 + side);
        const first = positions.length / 3;
        for (const [j, t, radius] of [[0,-0.24,1.15],[1,-0.24,1.15],[1,0.78,0.86],[0,0.78,0.86],[0,1,0]]) {
          positions.push(...point(side + j, t, radius));
          const f = t < 0 ? 0.045 : t === 1 ? 1.04 : 0.66;
          const blue = noise(9);
          colors.push(shade * f ** 3 * 0.42, f * shade * (1.13 - blue * 0.33), f * (0.48 + shade * 0.55), 1);
        }
        for (const k of [0,1,2,0,2,3,3,2,4]) indices.push(first + k);
      }
    }
  }
  const mesh = new Mesh('caveCrystals', scene);
  const normals = [];
  VertexData.ComputeNormals(positions, indices, normals);
  Object.assign(new VertexData(), { positions, indices, normals, colors }).applyToMesh(mesh);
  mesh.material = material;
  mesh.isPickable = false;
  return mesh;
}
