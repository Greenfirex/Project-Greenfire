// Přístřešek ze staré lodní plachty: čtyři kůly, trám nahoře, plachta svažitá od vysoké strany k nízké a napínací
// provazy. Nemá podlahu ani stěny; plachta je ve střeše, takže pod ní neprší a zmizí, když pod ni postava vejde.
import { flatPaint, pushCylinder, pushSheet } from '../../utils/buildingGeometry.js';

function sailPoint(cfg, hx, hz, u, v) {
  const x = -hx + u * hx * 2;
  const z = -hz + v * hz * 2;
  const sag = cfg.sag * Math.sin(Math.PI * u) * (0.6 + 0.4 * Math.sin(Math.PI * v));
  return [x, cfg.low + (cfg.high - cfg.low) * u - sag, z];
}

export function buildLeanTo(system, plan, cfg) {
  const hx = plan.width / 2 + cfg.overhang;
  const hz = plan.depth / 2 + cfg.overhang;
  const px = plan.width / 2 - cfg.inset;
  const pz = plan.depth / 2 - cfg.inset;
  const wood = flatPaint(cfg.wood);
  const ground = { x: 0, y: 0, z: 0 };
  for (const [x, top] of [[px, cfg.high], [-px, cfg.low]]) {
    for (const z of [-pz, pz]) {
      const foot = plan.groundAt(x, z);
      pushCylinder(plan.painted, ground, [x, foot - 0.1, z], [x, top + cfg.poleTop, z], cfg.pole, wood, { sides: 7 });
      plan.blocks.push({ alongX: true, at: z, from: x - cfg.pole, to: x + cfg.pole, half: cfg.pole, bottom: foot, top: top + cfg.poleTop });
    }
    pushCylinder(plan.painted, ground, [x, top, -hz], [x, top, hz], cfg.pole * 0.8, wood, { sides: 7 });
  }
  const rope = flatPaint(cfg.rope);
  for (const z of [-pz, pz]) {
    const peg = [px + cfg.guy, plan.groundAt(px + cfg.guy, z * 1.15), z * 1.15];
    pushCylinder(plan.painted, ground, [px, cfg.high + cfg.poleTop * 0.5, z], peg, 0.012, rope, { sides: 4 });
    pushCylinder(plan.painted, ground, [peg[0], peg[1] - 0.05, peg[2]], [peg[0], peg[1] + 0.18, peg[2]], 0.025, wood, { sides: 5 });
  }
  system.useLayer(plan, 'roof');
  const paint = (x, y, z) => {
    const patch = Math.sin(x * 3.1 + z * 1.7) * Math.sin(z * 2.3 - x * 0.9) > 0.55 ? cfg.patch : 1;
    return cfg.sail.map((value) => value * patch);
  };
  pushSheet(plan.painted, 10, 14, (u, v) => sailPoint(cfg, hx, hz, u, v), paint);
  pushSheet(plan.painted, 10, 14, (u, v) => sailPoint(cfg, hx, hz, 1 - u, v), paint);
  system.useLayer(plan, 'lower');
  plan.outline = [[-px, -pz], [px, -pz], [px, pz], [-px, pz]];
  plan.lowerTop = cfg.low;
}
