// Část staveb: střecha nad místností v patře, nebo nad přízemím, když stavba patro nemá, na štítech z ubývajících klád
// s popínavkami. Buď došková z modelu (z Meshy, připraví tools/prepareRoof.mjs) natažená na rozměr místnosti, nebo
// z prken (`planks`): krokve z kulatiny, prkna po spádu (některá chybí nebo jsou ulomená) a hřebenová kláda.
// Model se načítá zvlášť a připojí se, až je načtený. Patří k BuildingSystem (sdílí jeho this).
import { loadModel, instantiateModel } from '../../utils/assetLoader.js';
import { roughLog, placeAlongX, placeAlongZ, pushBox } from '../../utils/buildingGeometry.js';

const PLANK_PAINT_HEIGHT = 0.6;

export default {
  buildRoof(plan, roof) {
    const room = plan.upperRoom || plan.wallRoom;
    if (!room) return;
    const { rng } = plan;
    const walls = plan.walls;
    const step = walls.log * walls.spacing;
    const rows = Math.max(1, Math.round(room.height / step));
    const radius = walls.log / 2;
    const plate = room.base + (rows - 0.5) * step + radius;
    const gableBase = room.base + rows * step;
    const xc = (room.x0 + room.x1) / 2;
    const zc = (room.z0 + room.z1) / 2;
    const half = (room.z1 - room.z0) / 2;
    const slope = roof.slope || roof.pitch;
    const rise = half * Math.tan(slope);

    for (const x of [room.x0, room.x1]) {
      for (let y = gableBase + step; y < plate + rise - step * 0.3; y += step) {
        const span = half * (1 - (y - plate) / rise) + 0.12;
        if (span < 0.2) break;
        const log = roughLog(rng, walls, zc - span, zc + span, y, radius * (0.9 + rng() * 0.15), span * 2);
        this.addLog(plan, log, placeAlongZ(x), this.logShade(plan));
      }
    }

    for (const [x, out] of [[room.x0, -1], [room.x1, 1]]) {
      const face = x + out * (radius + walls.vineGap);
      for (let along = -half + 0.3; along < half - 0.2; along += roof.vineStep) {
        const z = zc + along + (rng() - 0.5) * roof.vineStep * 0.5;
        const y = plate + (half - Math.abs(z - zc)) * Math.tan(slope) - 0.1;
        this.addVineAnchor(plan, face, y, z, out, 0, y - room.base, roof.vineChance, 'wall');
      }
    }

    if (roof.planks) {
      this.plankRoof(plan, roof, { room, plate, zc, half, slope });
      return;
    }
    const scaleX = (room.x1 - room.x0 + roof.over[0] * 2) / roof.length;
    const scaleZ = (room.z1 - room.z0 + roof.over[1] * 2) / roof.width;
    const scaleY = (scaleZ * Math.tan(slope)) / Math.tan(roof.pitch);
    const top = plate + rise + roof.thatch * scaleY;
    loadModel(this.s, roof.model).then((template) => {
      if (!template || plan.root.isDisposed()) return;
      const node = instantiateModel(this.s, template, `${plan.name}_roof`);
      if (!node) return;
      node.parent = plan.root;
      node.scaling.set(scaleX, scaleY, scaleZ);
      node.position.set(xc, top, zc);
      for (const mesh of node.getChildMeshes()) this.addPartMesh(plan, mesh, 'roof');
    });
  },

  plankRoof(plan, roof, { room, plate, zc, half, slope }) {
    const { rng, paint } = plan;
    const cfg = roof.planks;
    const tan = Math.tan(slope);
    const [overX, overZ] = roof.over;
    const reach = half + overZ;
    const length = reach / Math.cos(slope);
    const rafterTop = (d) => plate + cfg.rafter * 2 + (half - d) * tan;

    const rafters = Math.max(1, Math.round((room.x1 - room.x0) / cfg.rafterSpacing));
    for (let i = 0; i <= rafters; i += 1) {
      const x = room.x0 + ((room.x1 - room.x0) * i) / rafters;
      for (const side of [-1, 1]) {
        const eave = zc + side * reach;
        const log = roughLog(rng, plan.walls, Math.min(zc, eave), Math.max(zc, eave), 0, cfg.rafter * (0.9 + rng() * 0.2), 3);
        const ridgeY = rafterTop(0) - cfg.rafter;
        const eaveY = rafterTop(reach) - cfg.rafter;
        log.sag = 0;
        log.startLift = side > 0 ? ridgeY : eaveY;
        log.endLift = side > 0 ? eaveY : ridgeY;
        this.addLog(plan, log, placeAlongZ(x), this.logShade(plan));
      }
    }

    const x0 = room.x0 - overX;
    const x1 = room.x1 + overX;
    const columns = Math.max(1, Math.round((x1 - x0) / cfg.plank));
    const pitch = (x1 - x0) / columns;
    for (const side of [-1, 1]) {
      for (let c = 0; c < columns; c += 1) {
        const x = x0 + pitch * (c + 0.5);
        let from = 0;
        let piece = cfg.pieceMin * 0.5 + rng() * (cfg.pieceMax - cfg.pieceMin * 0.5);
        while (from < length - 1e-6) {
          if (length - (from + piece) < cfg.pieceMin * 0.4) piece = length - from;
          let a = from;
          let b = Math.min(length, from + piece);
          from = b;
          piece = cfg.pieceMin + rng() * (cfg.pieceMax - cfg.pieceMin);
          if (rng() < cfg.missing) continue;
          if (rng() < cfg.broken) {
            const keep = (b - a) * (0.4 + 0.35 * rng());
            if (rng() < 0.5) b = a + keep;
            else a = b - keep;
          }
          const middle = (a + b) / 2;
          const d = middle * Math.cos(slope);
          const sag = (rng() - 0.5) * cfg.sag;
          const shade = 1 + (rng() - 0.5) * cfg.shadeSpread;
          const base = cfg.tint.map((value) => value * shade);
          const moss = cfg.moss * (d / reach) ** 2;
          const slot = Math.floor(rng() * cfg.texturePlanks);
          const shiftV = rng();
          pushBox(plan.planks, {
            center: [x, rafterTop(d) + cfg.thickness / 2 + sag, zc + side * d],
            size: [pitch - cfg.gap, cfg.thickness, b - a],
            tiltX: side * slope + (rng() - 0.5) * 0.02,
            tiltZ: (rng() - 0.5) * 0.03,
            uvMap: (u, v, spanU, spanV) => {
              const along = spanU >= spanV ? u : v;
              const across = spanU >= spanV ? v / spanV : u / spanU;
              return [(slot + 0.08 + 0.84 * across) / cfg.texturePlanks, along / cfg.tile + shiftV];
            },
          }, (px, py, pz, up) => paint(base, px, PLANK_PAINT_HEIGHT, pz, up, moss), cfg.tile);
        }
      }
    }

    const ridge = roughLog(rng, plan.walls, x0 - 0.1, x1 + 0.1, rafterTop(0) + cfg.thickness + cfg.ridge * 0.4, cfg.ridge, x1 - x0);
    this.addLog(plan, ridge, placeAlongX(zc), this.logShade(plan));
  },
};
