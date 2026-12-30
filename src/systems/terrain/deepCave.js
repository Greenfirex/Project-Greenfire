// Krystaly a záře lávy v hlubinách. Krystaly tvoří trsy z hranolů; obojí přibarvuje okolní skálu podle vzdálenosti.
// Krystal s `wall` roste šikmo ze stěny na té straně buňky, ostatní stojí na podlaze.
// Stěny propasti na straně kamery láva nepřibarví, jsou vidět jen zezadu.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { hashValues } from '../../utils/noise.js';
import { LAVA_BOXES } from './lavaPool.js';

const LIGHTS = Array.from({ length: 20 }, (_, i) => `crystalLight${i}`);
const WALL_LEAN = 0.62;
const LAVA = Array.from({ length: LAVA_BOXES }, (_, i) => `lavaBox${i}`);

export class DeepCavePlugin extends MaterialPluginBase {
  constructor(material, crystals, lava) {
    super(material, 'DeepCave', 310, {}, true, true);
    this.crystals = crystals;
    this.lava = lava;
  }

  getClassName() {
    return 'DeepCavePlugin';
  }

  getUniforms() {
    return { ubo: [...[...LIGHTS, ...LAVA].map(name => ({ name, size: 4, type: 'vec4' })), { name: 'lavaGlow', size: 4, type: 'vec4' }] };
  }

  bindForSubMesh(ubo) {
    for (let i = 0; i < LIGHTS.length; i++) {
      const c = this.crystals[i];
      if (!c) ubo.updateFloat4(LIGHTS[i], 0, 0, 0, 0);
      else {
        const radius = Math.min(5, 1.9 + c.height * 0.85);
        const reach = c.height * 0.7;
        ubo.updateFloat4(LIGHTS[i], c.x + c.axis[0] * reach, c.y + c.axis[1] * reach, c.z + c.axis[2] * reach, 1 / (radius * radius));
      }
    }
    const pool = this.lava.pool;
    for (let i = 0; i < LAVA.length; i++) ubo.updateFloat4(LAVA[i], ...(pool?.boxes[i] || [0, 0, 0, 0]));
    const time = performance.now() / 1000;
    ubo.updateFloat4('lavaGlow', pool ? pool.top : 0, 1 + 0.06 * Math.sin(time * 1.3) + 0.04 * Math.sin(time * 3.1), 0, 0);
  }

  getCustomCode(type) {
    if (type === 'vertex') return {
      CUSTOM_VERTEX_DEFINITIONS: `
        varying float vMineral;
        varying float vLava;
        float lavaNear(vec3 pos, vec4 box) {
          if (box.z <= 0.0) return 0.0;
          return 1.0 - min(1.0, length(max(abs(pos.xz - box.xy) - box.zw, 0.0)) / 5.0);
        }
        float crystalFalloff(vec3 pos, vec4 source) {
          vec3 delta = pos - source.xyz;
          float d = max(0.0, 1.0 - dot(delta, delta) * source.w);
          return source.w > 0.0 ? d * d * d : 0.0;
        }`,
      CUSTOM_VERTEX_MAIN_END: `vMineral = 0.0;
        ${LIGHTS.map(name => `vMineral += crystalFalloff(vPositionW, ${name});`).join('\n')}
        vLava = 0.0;
        ${LAVA.map(name => `vLava = max(vLava, lavaNear(vPositionW, ${name}));`).join('\n')}
        vLava *= vLava * (1.0 - smoothstep(0.0, 8.0, vPositionW.y - lavaGlow.x)) * step(lavaGlow.x - 1.0, vPositionW.y);
        float lavaBehind = 0.0;
        float lavaBefore = 0.0;
        ${LAVA.map(name => `lavaBehind = max(lavaBehind, lavaNear(vPositionW + vec3(-0.8, 0.0, 0.8), ${name}));
        lavaBefore = max(lavaBefore, lavaNear(vPositionW + vec3(0.8, 0.0, -0.8), ${name}));`).join('\n')}
        if (lavaBehind > 0.99 && lavaBefore < 0.99 && vPositionW.y < lavaGlow.x + 3.2) vLava = 0.0;`,
    };
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: 'varying float vMineral; varying float vLava;',
      CUSTOM_FRAGMENT_BEFORE_FOG: `
        float poolDark = smoothstep(-15.0, -10.0, vPositionW.y);
        float strata = sin(vPositionW.y * 6.1 + vPositionW.x * 0.72 + vPositionW.z * 0.37);
        vec3 shale = mix(baseColor.rgb, vec3(dot(baseColor.rgb, vec3(0.3, 0.56, 0.14))), 0.72);
        color.rgb *= vec3(0.56, 0.54, 0.53) * (0.95 + 0.05 * strata);
        color.rgb += (shale + 0.056) * (vec3(0.08, 0.09, 0.11) + vec3(0.06, 0.36, 0.43) * min(1.0, vMineral));
        color.rgb *= mix(0.045, 1.0, poolDark);
        float lavaFacing = mix(1.0, 0.3, smoothstep(0.35, 0.9, abs(normalW.y)));
        color.rgb += (shale + 0.05) * vec3(1.0, 0.34, 0.08) * vLava * lavaFacing * lavaGlow.y * 1.15;`,
    };
  }
}

export function crystalAxis(wall) {
  if (!wall) return [0, 1, 0];
  const out = Math.cos(WALL_LEAN);
  return [-wall[0] * out, Math.sin(WALL_LEAN), -wall[1] * out];
}

export function crystalMesh(scene, crystals, material) {
  const positions = [], indices = [], colors = [];
  for (const { x, y, z, height, axis } of crystals) {
    const turn = 1 / (1 + axis[1]);
    const place = (u, up, v) => {
      const side = u * axis[0] + v * axis[2];
      return [x + u + axis[0] * (up - side * turn), y + axis[1] * up - side, z + v + axis[2] * (up - side * turn)];
    };
    for (let i = 0; i < 11; i++) {
      const noise = salt => hashValues(x, z, i, salt);
      const angle = i * 2.4 + noise(1) * 0.45;
      const h = height * (i === 0 ? 1 : (0.32 + noise(2) * 0.54) * (1 - i * 0.048));
      const r = h * (0.09 + 0.065 * noise(3));
      const reach = i === 0 ? 0.09 : 0.24 + 0.57 * noise(4);
      const point = (side, t, radius) => {
        const a = angle + side * Math.PI / 3;
        const spread = h * t * reach + (i ? height * 0.12 : 0);
        return place(Math.cos(angle) * spread + Math.cos(a) * r * radius, h * t, Math.sin(angle) * spread + Math.sin(a) * r * radius);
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
