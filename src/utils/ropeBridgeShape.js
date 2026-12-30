// Tvar dřevěného lanového mostu — prkna na dvou spodních lanech, zábradlí z lan a kůly na obou březích.
// Most se uprostřed prohýbá a je zchátralý (chybějící a ulomená prkna, utržená lanka); chodí se po horní straně prken.
// Konec může místo břehu navazovat na podlahu stavby (`plan.ends`): pak nemá kůl ani prkna přes podlahu, prkna začnou
// na hraně a lana zábradlí se uvážou na krajní sloupky zábradlí podlahy (`rail` = jejich výška).
// `plan.bare` = podlaha propadlá: kůly a lana stojí stejně jako u opraveného mostu, z prken zbyl kraj a pár visících kusů.
// Dřevo se pak vrací po polovinách (`halves`), každá patří ke svému břehu.
import { createBuffer, pushBox, pushCylinder } from './buildingGeometry.js';
import { createRng } from './rng.js';
import { PLANKS_TEXTURE_PLANKS, ROPE_TEXTURE_TILE } from '../data/catalogs/assetPaths.js';
import { ROPE_BRIDGE_WOOD } from '../data/catalogs/buildings.js';

export const ROPE_BRIDGE = {
  sagShare: 0.06,
  sagMax: 0.6,
  walkHalf: 0.4,
  land: 0.55,
  plankStep: 0.27,
  plankWidth: 0.2,
  plankLength: 1.4,
  plankThick: 0.05,
  plankLift: 0.03,
  plankTile: 1.6,
  footSide: 0.6,
  railSide: 0.74,
  railHeight: 1.1,
  postBack: 0.38,
  postRadius: 0.075,
  postAbove: 0.14,
  postSink: 0.5,
  ropeRadius: 0.018,
  hangerRadius: 0.01,
  woodTint: ROPE_BRIDGE_WOOD.tint,
  postTint: [0.62, 0.43, 0.29],
  ropeTint: [0.7, 0.56, 0.38],
  shadeSpread: ROPE_BRIDGE_WOOD.shadeSpread,
  missing: 0.14,
  broken: 0.22,
  brokenKeep: [0.35, 0.65],
  warp: 0.12,
  bankPlanks: 3,
  postLean: 0.16,
  hangerLost: 0.3,
  frayLength: [0.15, 0.4],
  tieBack: 0.06,
  bareEnds: [6, 4],
  bareLeft: 0.07,
  bareHanging: 0.13,
  hangAngle: [1.05, 1.45],
};

const R = ROPE_BRIDGE;

export function ropeSag(plan) {
  return Math.min(R.sagMax, (plan.u1 - plan.u0) * R.sagShare);
}

export function ropeDeckAt(plan, u) {
  const t = Math.min(1, Math.max(0, (u - plan.u0) / Math.max(1e-6, plan.u1 - plan.u0)));
  return plan.hA + (plan.hB - plan.hA) * t - plan.sag * Math.sin(Math.PI * t) + R.plankLift;
}

function endShape(plan, end) {
  const floor = plan.ends && plan.ends[end];
  if (!floor) return { land: R.land, back: R.postBack, post: true, rail: R.railHeight };
  return { land: -R.plankWidth / 2, back: R.tieBack, post: false, rail: floor.rail };
}

export function buildRopeBridge(plan, seed) {
  const rng = createRng(seed);
  const alongX = plan.axis === 'x';
  const at = (u, y, v) => (alongX ? [u, y, v] : [v, y, u]);
  const wood = createBuffer();
  const halves = [createBuffer(), createBuffer()];
  const woodAt = (u) => (plan.bare ? halves[u < (plan.u0 + plan.u1) / 2 ? 0 : 1] : wood);
  const bareRng = createRng(seed + 1);
  const footAt = (u) => ropeDeckAt(plan, u) - R.plankThick - R.ropeRadius;
  const rope = createBuffer();
  const tinted = (tint, shade) => (x, y, z, up) => tint.map((value) => value * shade * (up < -0.5 ? 0.65 : 1));
  const ropePaint = (x, y, z, up) => R.ropeTint.map((value) => value * (0.85 + 0.15 * up));

  const ends = [endShape(plan, 0), endShape(plan, 1)];
  const from = plan.u0 - ends[0].land;
  const to = plan.u1 + ends[1].land;
  const count = Math.max(2, Math.round((to - from) / R.plankStep));
  let skipped = false;
  for (let i = 0; i <= count; i += 1) {
    const u = from + ((to - from) * i) / count + (rng() - 0.5) * 0.05;
    const overGap = !plan.repaired && i >= R.bankPlanks && i <= count - R.bankPlanks;
    const gone = overGap && !skipped && rng() < R.missing;
    skipped = gone;
    if (gone) continue;
    const top = ropeDeckAt(plan, u);
    const slope = (ropeDeckAt(plan, u + 0.05) - ropeDeckAt(plan, u - 0.05)) / 0.1;
    const whole = R.plankLength * (0.9 + rng() * 0.1);
    const broken = overGap && rng() < R.broken;
    const keep = broken ? R.brokenKeep[0] + rng() * (R.brokenKeep[1] - R.brokenKeep[0]) : 1;
    const length = whole * keep;
    const brokenSide = rng() < 0.5 ? -1 : 1;
    const shift = (rng() - 0.5) * 0.1 + brokenSide * (whole - length) / 2;
    const droop = broken ? brokenSide * R.warp * (0.5 + rng()) : (rng() - 0.5) * R.warp * 0.6;
    const slot = Math.floor(rng() * PLANKS_TEXTURE_PLANKS);
    const shiftV = rng();
    const uvMap = (a, b, spanA, spanB) => {
      const along = spanA >= spanB ? a : b;
      const across = spanA >= spanB ? b / spanB : a / spanA;
      return [(slot + 0.08 + 0.84 * across) / PLANKS_TEXTURE_PLANKS, along / R.plankTile + shiftV];
    };
    let center = at(u, top - R.plankThick / 2, plan.vc + shift);
    let lean = droop;
    if (plan.bare && i > R.bareEnds[0] && i < count - R.bareEnds[1]) {
      const fate = bareRng();
      const side = bareRng() < 0.5 ? -1 : 1;
      const angle = R.hangAngle[0] + bareRng() * (R.hangAngle[1] - R.hangAngle[0]);
      if (fate > R.bareLeft + R.bareHanging) continue;
      if (fate > R.bareLeft) {
        lean = side * angle;
        center = at(u, footAt(u) - Math.sin(angle) * length / 2, plan.vc + side * (R.footSide - Math.cos(angle) * length / 2));
      }
    }
    pushBox(woodAt(u), {
      center,
      size: [R.plankWidth, R.plankThick, length],
      yaw: (alongX ? 0 : -Math.PI / 2) + (rng() - 0.5) * 0.08,
      tiltZ: Math.atan(slope),
      tiltX: alongX ? -lean : lean,
      uvMap,
    }, tinted(R.woodTint, 1 + (rng() - 0.5) * R.shadeSpread), R.plankTile);
  }

  const postU = [plan.u0 - ends[0].back, plan.u1 + ends[1].back];
  const postTop = [plan.hA + ends[0].rail, plan.hB + ends[1].rail];
  const sides = [-1, 1];
  for (let end = 0; end < 2; end += 1) {
    if (!ends[end].post) continue;
    const bank = end === 0 ? plan.hA : plan.hB;
    for (const side of sides) {
      const v = plan.vc + side * R.railSide;
      const [gx, , gz] = at(postU[end], 0, v);
      const ground = Math.max(bank - 0.6, Math.min(bank, plan.groundAt(gx, gz)));
      const inward = end === 0 ? 1 : -1;
      const lean = R.postLean * (0.3 + rng() * 0.7);
      pushCylinder(woodAt(postU[end]), { x: 0, y: 0, z: 0 },
        at(postU[end], ground - R.postSink, v),
        at(postU[end] + inward * lean, postTop[end] + R.postAbove, v + (rng() - 0.5) * lean),
        R.postRadius * (0.9 + rng() * 0.2),
        tinted(R.postTint, 1 + (rng() - 0.5) * R.shadeSpread),
        { sides: 7, tile: R.plankTile });
    }
  }

  const span = postU[1] - postU[0];
  const railSag = plan.sag * 1.15;
  const railAt = (u) => {
    const s = (u - postU[0]) / span;
    return postTop[0] + (postTop[1] - postTop[0]) * s - railSag * Math.sin(Math.PI * s);
  };
  const segments = Math.max(8, Math.round(span / 0.4));
  const line = (heightAt, v, radius) => {
    for (let k = 0; k < segments; k += 1) {
      const a = postU[0] + (span * k) / segments;
      const b = postU[0] + (span * (k + 1)) / segments;
      pushCylinder(rope, { x: 0, y: 0, z: 0 }, at(a, heightAt(a), v), at(b, heightAt(b), v), radius, ropePaint, { sides: 5, caps: false, tile: ROPE_TEXTURE_TILE });
    }
  };
  for (const side of sides) {
    line(railAt, plan.vc + side * R.railSide, R.ropeRadius);
    line(footAt, plan.vc + side * R.footSide, R.ropeRadius);
    const hangers = Math.max(2, Math.round((plan.u1 - plan.u0) / (R.plankStep * 2)));
    for (let k = 1; k < hangers; k += 1) {
      const u = plan.u0 + ((plan.u1 - plan.u0) * k) / hangers;
      const low = at(u, footAt(u), plan.vc + side * R.footSide);
      const high = at(u, railAt(u), plan.vc + side * R.railSide);
      if (!plan.repaired && rng() < R.hangerLost) {
        const fray = R.frayLength[0] + rng() * (R.frayLength[1] - R.frayLength[0]);
        const sway = (rng() - 0.5) * 0.08;
        pushCylinder(rope, { x: 0, y: 0, z: 0 }, high, at(u + sway, railAt(u) - fray, plan.vc + side * (R.railSide + 0.02)), R.hangerRadius, ropePaint, { sides: 4, caps: false, tile: ROPE_TEXTURE_TILE });
        continue;
      }
      pushCylinder(rope, { x: 0, y: 0, z: 0 }, low, high, R.hangerRadius, ropePaint, { sides: 4, caps: false, tile: ROPE_TEXTURE_TILE });
    }
  }
  return { wood, rope, halves };
}
