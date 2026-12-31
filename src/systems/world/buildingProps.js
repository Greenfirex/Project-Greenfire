// Část staveb: pirátské věci na stavbě — roztrhaná vlajka s lebkou na nakloněné tyči, staré rybářské
// sítě na stěnách (přízemí i místnost v patře) a vývěsní cedule z prken na řetízcích s namalovaným nápisem. Patří k BuildingSystem (sdílí jeho this).
import { createBuffer, pushSheet, pushBox, pushCylinder, roughLog, placeUpright } from '../../utils/buildingGeometry.js';
import { pirateFlagTexture, fishingNetTexture, tavernSignTexture } from '../../utils/pirateCloth.js';
import { PLANKS_TEXTURE_PLANKS } from '../../data/catalogs/assetPaths.js';

const SIGN_IRON = [0.2, 0.18, 0.16];
const SIGN_WOOD = [0.5, 0.4, 0.31];

export default {
  buildProps(plan, props) {
    if (props.flag) this.buildFlag(plan, props.flag);
    if (props.sign) this.buildSign(plan, props.sign);
    for (const net of props.nets || []) {
      this.useLayer(plan, net.on === 'upper' ? 'upper' : 'lower');
      this.buildNet(plan, net, props.netColors);
    }
    this.useLayer(plan, 'lower');
  },

  buildFlag(plan, flag) {
    const { rng } = plan;
    const [x, z] = flag.at;
    const foot = plan.groundAt(x, z) - 0.3;
    const pole = roughLog(rng, plan.walls, foot, flag.height, 0, flag.radius, 4);
    pole.startLift = 0;
    pole.endLift = flag.lean;
    pole.taper = 0.3;
    this.addLog(plan, pole, placeUpright(x, z), this.logShade(plan), false, true);

    const topY = flag.height - 0.12;
    const [w, h] = flag.size;
    const buffer = createBuffer();
    const paint = (px, py, pz, up) => plan.paint([1, 1, 1], px, py, pz, up);
    const cols = 36;
    const rows = 16;
    pushSheet(buffer, cols, rows, (u, v) => {
      const y = topY - v * h;
      const t = (y - foot) / (pole.to - foot);
      const arch = 4 * t * (1 - t);
      return [x - flag.lean * t - pole.sag * arch + flag.dir * u * w, y, z + pole.bow * arch];
    }, paint);
    plan.sheets.push({
      suffix: 'flag',
      cloth: { flag, cols, rows },
      buffer,
      material: this.drawnMaterial(`buildingFlagMat_${plan.key}`, () => pirateFlagTexture(this.s, `buildingFlag_${plan.key}`, flag.colors), true),
    });
  },

  buildSign(plan, sign) {
    const { rng } = plan;
    const [x, z] = sign.at;
    const [w, h, t] = sign.size;
    const top = sign.top - sign.chain;
    const origin = { x: 0, y: 0, z: 0, yaw: 0, tilt: 0 };
    const iron = (px, py, pz, up) => plan.paint(SIGN_IRON, px, py, pz, up);
    for (const side of [-1, 1]) {
      const at = x + side * w * 0.38;
      pushCylinder(plan.painted, origin, [at, sign.top + 0.08, z], [at, top - 0.03, z], 0.009, iron, { sides: 5 });
    }
    for (const lift of [0.25, 0.75]) {
      const shade = 1 + (rng() - 0.5) * 0.15;
      const base = SIGN_WOOD.map((value) => value * shade);
      const slot = Math.floor(rng() * PLANKS_TEXTURE_PLANKS);
      pushBox(plan.planks, {
        center: [x + (rng() - 0.5) * 0.02, top - h * lift, z],
        size: [w, h / 2 - 0.008, t],
        tiltZ: (rng() - 0.5) * 0.02,
        uvMap: (u, v, spanU, spanV) => {
          const along = spanU >= spanV ? u : v;
          const across = spanU >= spanV ? v / spanV : u / spanU;
          return [(slot + 0.08 + 0.84 * across) / PLANKS_TEXTURE_PLANKS, along / 2];
        },
      }, (px, py, pz, up) => plan.paint(base, px, py, pz, up), 1);
    }
    const buffer = createBuffer();
    const paint = (px, py, pz, up) => plan.paint([1, 1, 1], px, py, pz, up);
    const margin = 0.02;
    for (const face of [1, -1]) {
      pushSheet(buffer, 4, 2, (u, v) => [
        x + face * (w / 2 - margin - u * (w - margin * 2)),
        top - margin - v * (h - margin * 2),
        z + face * (t / 2 + 0.004),
      ], paint);
    }
    plan.sheets.push({
      suffix: 'sign',
      buffer,
      material: this.drawnMaterial(`buildingSignMat_${plan.key}`, () => tavernSignTexture(this.s, `buildingSign_${plan.key}`, sign), true),
      part: plan.layer,
    });
  },

  buildNet(plan, net, colors) {
    const wall = Number.isFinite(net.wall) ? net.wall : plan.depth / 2;
    const out = wall + plan.walls.log / 2 + 0.05;
    const base = net.on === 'upper' ? plan.upperTop || 0 : 0;
    const buffer = createBuffer();
    const paint = (px, py, pz, up) => plan.paint([1, 1, 1], px, py, pz, up);
    pushSheet(buffer, 12, 10, (u, v) => {
      const hang = net.sag * 4 * u * (1 - u);
      return [
        net.at - net.width / 2 + u * net.width + Math.sin(v * 2.1 + u * 5) * 0.04,
        base + net.top - hang * (1 - v * 0.5) - v * net.height * (1 - 0.18 * Math.sin(u * Math.PI)),
        out + Math.sin(v * Math.PI) * net.bulge * (0.5 + 0.5 * Math.sin(u * 7)),
      ];
    }, paint);
    plan.sheets.push({
      suffix: 'net',
      buffer,
      material: this.drawnMaterial(`buildingNetMat_${plan.key}`, () => fishingNetTexture(this.s, `buildingNet_${plan.key}`, colors), true),
      part: plan.layer,
    });
  },
};
