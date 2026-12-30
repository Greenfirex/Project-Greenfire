// Zdi ruin se skládají podle délky a horní hrana dílů určuje překážky.
// Všechny kamenné díly stavby sdílejí jednu texturu a vykreslují se společně.
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { loadModel } from '../../utils/assetLoader.js';
import { pick, rngIn } from '../../utils/rng.js';
import SHAPES from '../../data/catalogs/ruinWalls.json';

const BLOCK_PIECE = 0.5;
const BLOCK_HALF_PAD = 0.04;
const MIN_BLOCK_RISE = 0.3;
const WHOLE = ['straight', 'worn'];
const BROKEN = ['notch', 'slope'];
const LOW_END = 'slope';
const SHORT = ['straight_short', 'worn_short'];
const SHORT_BELOW = 0.72;
const SHORTEST_RUN = 0.4;
const SHORTEST_SILL = 0.1;
const LEVEL_SPLIT = 2.5;

const lowestTop = (key) => Math.min(...SHAPES[key].top);

function wallRuns(wall, length) {
  const runs = [];
  let at = 0;
  for (const [from, to, low] of [...(wall.low || [])].sort((a, b) => a[0] - b[0])) {
    const start = from - at < SHORTEST_RUN ? at : from;
    const end = length - to < SHORTEST_RUN ? length : to;
    if (start > at) runs.push({ from: at, to: start, low: null });
    runs.push({ from: start, to: end, low });
    at = end;
  }
  if (at < length) runs.push({ from: at, to: length, low: null });
  return runs;
}

function wallGroups(plan, ruins, panels) {
  if (!ruins.split) return [{ name: `${plan.name}_walls`, home: Vector3.Zero(), panels }];
  const groups = new Map();
  for (const panel of panels) {
    const { x, z } = panel.at;
    const ground = plan.groundAt(x, z);
    const id = [x / ruins.split, z / ruins.split, ground / LEVEL_SPLIT].map(Math.round).join('_');
    if (!groups.has(id)) groups.set(id, { name: `${plan.name}_walls_${id}`, home: new Vector3(x, ground, z), panels: [] });
    groups.get(id).panels.push(panel);
  }
  return [...groups.values()];
}

export default {
  ruinWall(plan, ruins, wall) {
    const { rng } = plan;
    const cfg = ruins.wall;
    const line = this.ruinLine(wall);
    const base = wall.base ? this.ruinLevel(plan, wall.base) : null;
    const groundAlong = (s) => Math.min(
      plan.groundAt(...line.point(s, -wall.thickness / 2)),
      plan.groundAt(...line.point(s, wall.thickness / 2)),
    );
    const tops = new Map();
    const runs = wallRuns(wall, line.length);
    runs.forEach((run, r) => {
      const length = run.to - run.from;
      const whole = SHAPES.straight.width * cfg.scale;
      const short = length < whole * SHORT_BELOW;
      const count = Math.max(1, Math.round(length / (short ? SHAPES.straight_short.width * cfg.scale : whole)));
      let last = null;
      for (let i = 0; i < count; i += 1) {
        const from = run.from + (length / count) * i;
        const to = run.from + (length / count) * (i + 1);
        const floor = base === null ? groundAlong((from + to) / 2) : base;
        const height = run.low === null ? wall.height * rngIn(rng, cfg.height) : Math.max(run.low, wall.min || 0);
        if (height < SHORTEST_SILL) continue;
        let key = short ? pick(rng, SHORT) : 'straight';
        let turned = rng() < 0.5;
        if (run.low === null && !short) {
          const least = Math.max(wall.min || 0, wall.height * cfg.floor);
          const holds = (name) => height - (1 - lowestTop(name)) * SHAPES[name].height * cfg.scale >= least;
          const gapBefore = i === 0 && r > 0;
          const gapAfter = i === count - 1 && r < runs.length - 1;
          if ((gapBefore || gapAfter) && !wall.min) {
            key = LOW_END;
            turned = !gapBefore;
          } else {
            const broken = rng() < cfg.broken ? BROKEN.filter((name) => holds(name) && name !== last) : [];
            key = pick(rng, broken.length ? broken : WHOLE);
          }
        }
        last = key;
        const bottom = Math.min(groundAlong(from), groundAlong((from + to) / 2), groundAlong(to)) - ruins.block.sink;
        const topAt = this.ruinPanel(plan, ruins, wall, line, { key, turned, from, to, top: floor + height, bottom });
        if (run.low === null || run.low > MIN_BLOCK_RISE || base !== null) this.ruinPanelTops(tops, from, to, topAt);
        if (run.low === null) this.ruinPanelTrim(plan, ruins, wall, line, from, to, topAt);
      }
    });
    this.ruinWallBlocks(plan, wall, line, tops, groundAlong);
    this.ruinWallGrowth(plan, wall, line);
    this.ruinCornerGrowth(plan, wall, line);
  },

  ruinPanel(plan, ruins, wall, line, panel) {
    const { rng } = plan;
    const cfg = ruins.wall;
    const { from, to, top, bottom } = panel;
    const lower = SHORT.includes(panel.key) ? 'straight_short' : 'straight';
    const middle = (from + to) / 2;
    let key = panel.key;
    let turned = panel.turned;
    let rowTop = top;
    for (;;) {
      const shape = SHAPES[key];
      const height = shape.height * cfg.scale;
      const [x, z] = line.point(middle, (rng() - 0.5) * 2 * cfg.jut);
      const yaw = (line.alongX ? 0 : -Math.PI / 2) + (turned ? Math.PI : 0);
      const size = new Vector3(((to - from) * (1 + cfg.overlap)) / shape.width, cfg.scale, wall.thickness / shape.depth);
      plan.wallPanels.push({
        key,
        shade: 1 - rng() * cfg.shadeSpread,
        size,
        turn: Matrix.RotationY(yaw),
        at: new Vector3(x, rowTop - height, z),
      });
      if (rowTop - height <= bottom) break;
      rowTop -= height * cfg.rowStep;
      key = lower;
      turned = rng() < 0.5;
    }
    const shape = SHAPES[panel.key];
    return (s) => {
      const t = Math.max(0, Math.min(0.999, (s - from) / (to - from)));
      const share = shape.top[Math.floor((panel.turned ? 0.999 - t : t) * shape.top.length)];
      return top - (1 - share) * shape.height * cfg.scale;
    };
  },

  ruinPanelTops(tops, from, to, topAt) {
    const step = (to - from) / SHAPES.straight.top.length;
    for (let s = from + step / 2; s < to; s += step) {
      const key = Math.floor(s / BLOCK_PIECE);
      tops.set(key, Math.max(tops.get(key) ?? -Infinity, topAt(s)));
    }
  },

  ruinPanelTrim(plan, ruins, wall, line, from, to, topAt) {
    const { rng } = plan;
    const { length, course } = ruins.block;
    for (let s = from + length / 2; s < to; s += length) {
      const top = topAt(s);
      const [x, z] = line.point(s);
      if (rng() < ruins.wall.fallen) this.ruinFallen(plan, ruins, line, s, wall.thickness, [length, course, wall.thickness]);
      if (plan.growth && rng() < plan.growth.top.chance) {
        this.addGrassSpot(plan, x, top, z, pick(rng, plan.growth.top.species), rngIn(rng, plan.growth.top.size));
      }
      if (rng() < ruins.vines.chance) this.ruinVine(plan, ruins, line, s, top, wall);
    }
  },

  ruinWallBlocks(plan, wall, line, tops, groundAlong) {
    for (const [key, top] of tops) {
      const from = key * BLOCK_PIECE;
      const to = Math.min(line.length, from + BLOCK_PIECE);
      const ground = groundAlong((from + to) / 2);
      if (top - ground < MIN_BLOCK_RISE && !wall.base) continue;
      plan.blocks.push({
        alongX: line.alongX,
        at: line.at,
        from: line.start + from,
        to: line.start + to,
        bottom: ground - 1,
        top,
        half: wall.thickness / 2 + BLOCK_HALF_PAD,
      });
    }
  },

  ruinWallMesh(plan, ruins) {
    const { wallPanels } = plan;
    if (!wallPanels.length) return;
    loadModel(this.s, ruins.wall.model).then((template) => {
      if (!template || plan.root.isDisposed()) return;
      const pieces = new Map(template.getChildMeshes().map((mesh) => [mesh.name, mesh]));
      const geometry = new Map();
      const dataOf = (panel) => {
        if (!geometry.has(panel.key)) geometry.set(panel.key, VertexData.ExtractFromMesh(pieces.get(panel.key)));
        return { panel, data: geometry.get(panel.key) };
      };
      for (const { name, home, panels } of wallGroups(plan, ruins, wallPanels)) {
        this.ruinGroupMesh(plan, name, home, panels.map(dataOf), pieces.get(panels[0].key));
      }
    });
  },

  ruinGroupMesh(plan, name, home, parts, source) {
    const total = parts.reduce((sum, { data }) => sum + data.positions.length / 3, 0);
    const merged = new VertexData();
    merged.positions = new Float32Array(total * 3);
    merged.normals = new Float32Array(total * 3);
    merged.uvs = new Float32Array(total * 2);
    merged.colors = new Float32Array(total * 4);
    merged.indices = [];
    const point = new Vector3();
    let start = 0;
    for (const { panel, data } of parts) {
      const { size, turn, at, shade } = panel;
      const count = data.positions.length / 3;
      for (let i = 0; i < count; i += 1) {
        point.set(data.positions[i * 3] * size.x, data.positions[i * 3 + 1] * size.y, data.positions[i * 3 + 2] * size.z);
        Vector3.TransformNormalToRef(point, turn, point);
        point.addInPlace(at).subtractInPlace(home).toArray(merged.positions, (start + i) * 3);
        point.set(data.normals[i * 3] / size.x, data.normals[i * 3 + 1] / size.y, data.normals[i * 3 + 2] / size.z);
        Vector3.TransformNormalToRef(point, turn, point);
        point.normalize().toArray(merged.normals, (start + i) * 3);
        merged.colors.set([shade, shade, shade, 1], (start + i) * 4);
      }
      merged.uvs.set(data.uvs, start * 2);
      for (const index of data.indices) merged.indices.push(start + index);
      start += count;
    }
    const mesh = new Mesh(name, this.s);
    merged.applyToMesh(mesh);
    mesh.material = source.material;
    mesh.sideOrientation = source.sideOrientation;
    mesh.parent = plan.root;
    mesh.position.copyFrom(home);
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    this.addPartMesh(plan, mesh, 'lower');
  },
};
