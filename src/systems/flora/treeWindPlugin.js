// Houpání stromů ve větru — posouvá vrcholy podle výšky, u země nic, ve špičkách nejvíc.
// Poryv přijde do korun o chvíli později než do trávy a keřů.
// Visící rostliny (liány) to mají obráceně: nahoře pevně, nejvíc se houpe spodní konec.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { gustCode, windMotion, windFlow } from '../../utils/plantWind.js';
import { LEAF_BEND_KIND } from '../../utils/foliageMotion.js';

const WIND_CODE = `
  float windHeight = clamp((positionUpdated.y - windShape.x) * windShape.y, 0.0, 1.0);
  float windWeight = windHeight * windHeight;
  vec2 windSample = windShape.y < 0.0 ? worldPos.xz : finalWorld[3].xz;
  ${gustCode('windSample', 'windShape.w')}
  float treePhase = fract(dot(windSample, vec2(0.498, -0.393)));
  float sway = abs(fract(treePhase + plantMotion.y * 0.21 + plantMotion.z * 0.12) - 0.5) * 4.0 - 1.0;
  vec2 windSide = vec2(-windFlow.y, windFlow.x);
  vec2 windPush = (windFlow.xy + windSide * (windRipple * 0.23)) * (0.12 + 1.18 * windGust);
  windPush = windPush * (0.82 + plantMotion.z * 0.18) + windSide * sway * 0.2;
  #ifdef LEAF_BEND
    float seed = fract(leafBend.w);
    float phase = treePhase + seed * 5.05;
    float lift = sin(phase * 6.283 + plantMotion.y * (2.1 + 1.9 * seed) + plantMotion.z);
    float flutter = abs(fract(phase * 2.3 + plantMotion.y * (1.18 - 0.41 * seed)) - 0.5) * 4.0 - 1.0;
    float angle = (0.045 * lift + 0.016 * flutter + 0.02 * sway)
      * (0.55 + windGust * 0.74) * plantMotion.w;
    worldPos.xyz += mat3(finalWorld) * leafBend.xyz * angle;
  #endif
  #ifdef PANDAN_ROSETTES
    float rosette = floor(leafBend.w);
    float wave = sin(treePhase * 6.283 + rosette * 2.4 + plantMotion.y * (1.7 + 0.27 * rosette));
    float tip = length(mat3(finalWorld) * leafBend.xyz);
    worldPos.xz += tip * (windPush * 0.075 + windSide * (wave * 0.036));
  #else
  if (plantMotion.x > 0.5) {
    float crown = smoothstep(0.0, 0.68, windHeight);
    windPush *= 0.65;
    float tilt = windShape.z * windShape.y * 0.45 * crown;
    worldPos.y -= dot(worldPos.xz - windSample, windPush) * tilt;
    windWeight = crown * (0.6 + 0.45 * windHeight);
  }
  worldPos.xz += windPush * windShape.z * windWeight;
  #endif
`;

export default class TreeWindPlugin extends MaterialPluginBase {

  constructor(material, options = {}) {
    super(material, 'TreeWind', 200, { LEAF_BEND: false, PANDAN_ROSETTES: false }, true, true);
    this.strength = Number.isFinite(options.strength) ? options.strength : 0.06;
    const height = Number.isFinite(options.height) ? Math.max(options.height, 0.001) : 4;
    this.base = Number.isFinite(options.hangFrom) ? options.hangFrom : 0;
    this.heightFactor = (Number.isFinite(options.hangFrom) ? -1 : 1) / height;
    this.delay = options.canopy ? 0.88 : 0.34;
    this.palm = options.palm ? 1 : 0;
    this.pandan = options.pandan === true;
  }

  getClassName() {
    return 'TreeWindPlugin';
  }

  prepareDefines(defines, scene, mesh) {
    defines.LEAF_BEND = Boolean(mesh?.isVerticesDataPresent(LEAF_BEND_KIND));
    defines.PANDAN_ROSETTES = this.pandan && defines.LEAF_BEND;
  }

  getAttributes(attributes, scene, mesh) {
    if (mesh?.isVerticesDataPresent(LEAF_BEND_KIND)) attributes.push(LEAF_BEND_KIND);
  }

  getUniforms() {
    return {
      ubo: [
        { name: 'windFlow', size: 4, type: 'vec4' },
        { name: 'windShape', size: 4, type: 'vec4' },
        { name: 'plantMotion', size: 4, type: 'vec4' },
      ],
    };
  }

  bindForSubMesh(ubo) {
    ubo.updateFloat4('windFlow', windFlow.x, windFlow.y, windFlow.z, windFlow.w);
    ubo.updateFloat4('windShape', this.base, this.heightFactor, this.strength, this.delay);
    ubo.updateFloat4('plantMotion', this.palm, windMotion.time, windMotion.variation, windMotion.flutter);
  }

  getCustomCode(shaderType) {
    if (shaderType !== 'vertex') return null;
    return {
      CUSTOM_VERTEX_DEFINITIONS: `
        #ifdef LEAF_BEND
          attribute vec4 leafBend;
        #endif
      `,
      CUSTOM_VERTEX_UPDATE_WORLDPOS: WIND_CODE,
    };
  }
}
