// Runový kámen v krajině — omšelý stojící balvan s vytesaným znakem na přední straně a pár kameny u paty.
// Znak je tmavá rytina a nad ní zvlášť světlý tvar, který scéna ukáže, až se kámen probudí.
import { RUNE_LINES } from '../data/catalogs/runes.js';
import { flatPaint, pushPlacedBox, turnPoint } from './buildingGeometry.js';
import { pushBlock } from './masonry.js';
import { smoothstep } from './noise.js';

const GRID = 24;
const PROUD = { groove: 0.008, glow: 0.014 };

function pushRock(out, style, place, size, shape = (u, v, w) => [u, v, w]) {
  const shade = 1 + (out.rng() - 0.5) * style.stoneSpread;
  const tint = style.stone.map((value) => value * shade);
  const at = (u, v, w) => {
    const point = turnPoint(place, shape(u, v, w));
    return [point.x, point.y, point.z];
  };
  pushBlock(out.stones, at, size, (x, y, z, up) => out.paint(tint, x, y, z, up, 0.1), { rng: out.rng, bevel: style.bevel, jitter: style.jitter, tile: style.stoneTile });
}

function pushSign(buffer, style, place, proud, width, color) {
  const { size, y } = style.sign;
  const front = style.size[2] / 2 + style.jitter + proud;
  const scale = size / GRID;
  for (const line of RUNE_LINES) {
    for (let i = 1; i < line.length; i += 1) {
      const [x0, y0] = line[i - 1];
      const [x1, y1] = line[i];
      const [dx, dy] = [(x1 - x0) * scale, (y0 - y1) * scale];
      const middle = [((x0 + x1) / 2 - GRID / 2) * scale, y + (GRID / 2 - (y0 + y1) / 2) * scale, front];
      pushPlacedBox(buffer, place, middle, [Math.hypot(dx, dy) + width, width, 0.012], flatPaint(color), { tiltZ: Math.atan2(dy, dx) });
    }
  }
}

export function buildRuneStone(out, style) {
  const [w, h, d] = style.size;
  const tall = h + style.sink;
  const slab = { x: 0, y: 0, z: 0, yaw: 0, tilt: style.lean };
  pushRock(out, style, slab, [w, tall, d], (u, v, z) => {
    const rise = v / tall + 0.5;
    return [u * (1 - style.taper * rise), v + tall / 2 - style.sink + u * style.slant * smoothstep(0.6, 1, rise), z];
  });
  for (const [x, z, size] of style.feet) {
    pushRock(out, style, { x, y: size * 0.18, z, yaw: out.rng() * Math.PI, tilt: (out.rng() - 0.5) * 0.5 }, [size, size * 0.7, size * 0.8]);
  }
  pushSign(out.painted, style, slab, PROUD.groove, style.sign.width * 1.5, style.sign.groove);
  pushSign(out.rune, style, slab, PROUD.glow, style.sign.width, style.sign.glow);
}
