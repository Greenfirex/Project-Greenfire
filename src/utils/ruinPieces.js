// Samostatné kusy Zarostlých ruin jako dekorace (pro Zapomenutou síň v jeskyni): zdi, půlky oblouku, sloupy, dlažba, schody.
// Tvar vybírá `form` u kusu v katalogu nábytku, rozměry má styl `ruin`; díly dodává model ruin.
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { resolveModel } from './assetLoader.js';
import { mergeRuinParts, ruinParts } from './ruinKit.js';
import { createRng, pick, rngIn } from './rng.js';
import { FURNITURE_STYLES } from '../data/catalogs/furniture.js';
import { RUIN_MODEL } from '../data/catalogs/assetPaths.js';
import SHAPES from '../data/catalogs/ruinWalls.json';

const TAU = Math.PI * 2;
const STEPS = ['step0', 'step1', 'step2'];
const TILES = ['tile0', 'tile1', 'tile2', 'tile3'];
const DEBRIS = ['debris0', 'debris1'];
const PART_SIZE = { step: [0.66, 0.23, 0.38], tile: [0.78, 0.15, 0.78], debris: [0.34, 0.19, 0.28] };
const DRUM = 0.54;
const BASE = 0.29;
const DRUM_RADIUS = 0.26;
const PIER = [0.62, 1.7, 0.75];
const ARCH = [1.5, 1.13, 0.75];
const kits = new WeakMap();
const templates = new WeakMap();

function put(out, key, at, scale, yaw = 0, pitch = 0, roll = 0) {
  out.panels.push({
    key,
    at: Vector3.FromArray(at),
    size: Vector3.FromArray(scale),
    turn: Matrix.RotationYawPitchRoll(yaw, pitch, roll),
    shade: 1 - out.rng() * out.style.shade,
  });
}

function putSized(out, key, at, size, yaw, pitch, roll) {
  const own = PART_SIZE[key.slice(0, -1)];
  put(out, key, at, size.map((value, axis) => value / own[axis]), yaw, pitch, roll);
}

const FORMS = {
  wall(out, { panels }) {
    const { sink, wallThick } = out.style;
    let x = -panels.reduce((sum, [, length]) => sum + length, 0) / 2;
    for (const [key, length, top, turned] of panels) {
      const shape = SHAPES[key];
      put(out, key, [x + length / 2, -sink, (out.rng() - 0.5) * 0.04], [(length * 1.06) / shape.width, (top + sink) / shape.height, wallThick / shape.depth], turned ? Math.PI : 0);
      x += length;
    }
  },

  arch(out, { half, side }) {
    const { pillar, span, spring, ring, thick } = out.style.arch;
    const { sink } = out.style;
    put(out, 'pier', [0, -sink, 0], [pillar / PIER[0], (spring + sink) / PIER[1], thick / PIER[2]]);
    put(out, half, [-side * (span + pillar) / 2, spring, 0], [span / ARCH[0], (span / 2 + ring) / ARCH[1], thick / ARCH[2]]);
  },

  column(out, { drums, capital }) {
    put(out, 'base', [0, -0.05, 0], [1, 1, 1], out.rng() * 0.2);
    for (let i = 0; i < drums; i += 1) {
      const key = !capital && i === drums - 1 ? 'broken' : `drum${i % 3}`;
      put(out, key, [0, BASE + i * DRUM, 0], [1, 1, 1], out.rng() * TAU);
    }
    if (capital) put(out, 'capital', [0, BASE + drums * DRUM, 0], [1, 1, 1], out.rng() * 0.3);
  },

  fallen(out, { drums }) {
    let x = -(drums * (DRUM + 0.08)) / 2;
    for (let i = 0; i < drums; i += 1) {
      const key = i === drums - 1 ? 'broken' : `drum${i % 3}`;
      put(out, key, [x, DRUM_RADIUS * 0.8, (out.rng() - 0.5) * 0.12], [1, 1, 1], Math.PI / 2 + (out.rng() - 0.5) * 0.3, Math.PI / 2);
      x += DRUM + rngIn(out.rng, [0.02, 0.16]);
    }
  },

  altar(out, { tiers }) {
    let y = -0.1;
    for (const [key, width, height, depth] of tiers) {
      putSized(out, key, [0, y, 0], [width, height, depth], (out.rng() - 0.5) * 0.08);
      y += height;
    }
  },

  rubble(out, { count, radius }) {
    const { size, tilt } = out.style.rubble;
    for (let i = 0; i < count; i += 1) {
      const angle = out.rng() * TAU;
      const far = Math.sqrt(out.rng()) * radius;
      const scale = rngIn(out.rng, size);
      const stone = [0.78 * scale, 0.36 * scale, 0.5 * scale];
      putSized(out, pick(out.rng, DEBRIS), [Math.cos(angle) * far, -stone[1] * 0.3, Math.sin(angle) * far], stone, out.rng() * TAU, (out.rng() - 0.5) * tilt, (out.rng() - 0.5) * tilt);
    }
  },

  paving(out, { missing }) {
    const { size, rows, thick, lift, gap, uneven, tilt } = out.style.paving;
    const deep = size / rows;
    for (let row = 0; row < rows; row += 1) {
      const cuts = [0, rngIn(out.rng, [0.26, 0.42]), rngIn(out.rng, [0.6, 0.76]), 1].map((share) => share * size);
      for (let i = 0; i < 3; i += 1) {
        const wide = cuts[i + 1] - cuts[i];
        if (out.rng() < missing) continue;
        putSized(out, pick(out.rng, TILES), [cuts[i] + wide / 2 - size / 2, lift - thick - out.rng() * uneven, (row + 0.5) * deep - size / 2], [wide - gap, thick, deep - gap],
          out.rng() < 0.5 ? 0 : Math.PI, (out.rng() - 0.5) * tilt, (out.rng() - 0.5) * tilt);
      }
    }
  },

  tread(out, { slabs }) {
    const { width, deep, thick, lift, gap } = out.style.tread;
    let from = -width / 2;
    for (const share of slabs) {
      const wide = Math.abs(share) * width;
      if (share > 0) putSized(out, pick(out.rng, STEPS), [from + wide / 2, lift - thick - out.rng() * 0.03, (out.rng() - 0.5) * 0.06], [wide - gap, thick, deep], (out.rng() - 0.5) * 0.05, 0, (out.rng() - 0.5) * 0.04);
      from += wide;
    }
  },
};

function kitFor(scene) {
  if (!kits.has(scene)) {
    kits.set(scene, resolveModel(scene, RUIN_MODEL).then((template) => template && ruinParts(template)));
  }
  return kits.get(scene);
}

async function buildTemplate(scene, piece) {
  const kit = await kitFor(scene);
  if (!kit) return null;
  const out = { panels: [], rng: createRng(piece.seed), style: FURNITURE_STYLES.ruin };
  FORMS[piece.form](out, piece);
  const root = new TransformNode(`tplRuin_${piece.form}_${piece.seed}`, scene);
  mergeRuinParts(scene, `ruin_${piece.form}_${piece.seed}`, out.panels, kit).parent = root;
  root.setEnabled(false);
  return root;
}

export function ruinPieceTemplate(scene, piece) {
  if (!templates.has(scene)) templates.set(scene, new Map());
  const byPiece = templates.get(scene);
  if (!byPiece.has(piece)) byPiece.set(piece, buildTemplate(scene, piece));
  return byPiece.get(piece);
}
