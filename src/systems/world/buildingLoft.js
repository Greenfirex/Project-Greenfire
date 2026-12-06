// Část staveb: mezipatro u jedné stěny přízemí (sklad) — prkna na trámech, nosný trám na kůlech, zábradlí podél otevřené
// hrany s mezerou a žebřík opřený o hranu. Mezipatro je ve vrstvě patra (zmizí, když je postava dole), žebřík v přízemí.
// Po žebříku se leze jako po strmých schodech. Patří k BuildingSystem (sdílí jeho this).
import { roughLog, placeAlongX, placeAlongZ } from '../../utils/buildingGeometry.js';

export default {
  buildLoft(plan, loft, floor) {
    const top = loft.height;
    const z0 = -plan.depth / 2;
    const z1 = plan.depth / 2;
    const edge = loft.x1;
    const ladder = loft.ladder;
    const gap = [ladder.at - ladder.width / 2 - 0.15, ladder.at + ladder.width / 2 + 0.15];
    plan.upperTop = top;
    plan.loftRoom = { x0: loft.x0, x1: edge, z0, z1 };

    this.useLayer(plan, 'upper');
    const joists = Math.max(2, Math.round((z1 - z0) / floor.joistSpacing));
    for (let i = 0; i <= joists; i += 1) this.joist(plan, floor, true, z0 + ((z1 - z0) * i) / joists, loft.x0, edge + 0.12, top);
    this.joist(plan, floor, false, edge, z0, z1, top);
    this.plankField(plan, { x0: loft.x0, x1: edge, z0, z1, y: top }, false, { ...floor, ...loft.planks }, () => 0.1);
    plan.walk.push({ x0: loft.x0, x1: edge, z0, z1, y: top });
    const beam = top - floor.thickness - floor.joist * 3;
    for (const z of loft.posts) {
      this.railPost(plan, { post: loft.post, lean: 0.04 }, edge, z, -0.1, beam);
      plan.blocks.push({ alongX: true, at: z, from: edge - loft.post, to: edge + loft.post, bottom: 0, top: beam, half: loft.post });
    }
    for (const [from, to] of [[z0 + 0.15, gap[0]], [gap[1], z1 - 0.15]]) {
      if (to - from > 0.3) this.railedEdge(plan, loft.rail, { alongX: false, at: edge - 0.05, from, to }, top);
    }

    this.useLayer(plan, 'lower');
    this.loftLadder(plan, ladder, edge, top);
  },

  loftLadder(plan, ladder, edge, top) {
    const { rng } = plan;
    const head = top + ladder.above;
    const foot = edge + ladder.reach;
    const xAt = (y) => foot - ((ladder.reach - ladder.lean) * y) / top;
    for (const z of [ladder.at - ladder.width / 2, ladder.at + ladder.width / 2]) {
      const pole = roughLog(rng, plan.walls, xAt(head), foot, 0, ladder.rail, 3);
      pole.sag = 0;
      pole.bow = 0;
      pole.startLift = head;
      pole.endLift = -0.02;
      this.addLog(plan, pole, placeAlongX(z), this.logShade(plan));
    }
    for (let y = ladder.rung; y < top + ladder.rung * 0.5; y += ladder.rung) {
      const rung = roughLog(rng, plan.walls, ladder.at - ladder.width / 2 - 0.03, ladder.at + ladder.width / 2 + 0.03, y, ladder.rungRadius, 3);
      rung.sag = 0;
      rung.bow = 0;
      this.addLog(plan, rung, placeAlongZ(xAt(y)), this.logShade(plan));
    }
    const count = Math.max(1, Math.round(top / ladder.rung));
    const run = ladder.reach / count;
    const z0 = ladder.at - ladder.width / 2;
    const z1 = ladder.at + ladder.width / 2;
    for (let k = 1; k <= count; k += 1) {
      const near = foot - (k - 1) * run;
      plan.walk.push({ x0: near - run, x1: near, z0, z1, y: (top * k) / (count + 1) });
    }
    plan.keepClear.push({ x0: edge, x1: foot + 0.5, z0: z0 - 0.3, z1: z1 + 0.3 });
  },
};
