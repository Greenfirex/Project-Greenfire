// Najde u bodu pod myší nejbližší stěnu útesu nebo jeskyně a místo u její paty, kam patří ložisko rudy.
// U konce stěny ho posune ke středu buňky, aby nepřečnívalo přes roh.
import { CELL_SIZE } from './gridMath.js';

const REACH = 1.6;
const MIN_WALL = 1.2;
const OUT = 0.2;
const END_ALONG = 0.15;

export function nearestWallSpot(faces, x, z, level = 0) {
  const onLevel = (face) => (face.level || 0) === level && !face.lintel;
  let best = null;
  let nearest = REACH;
  for (const face of faces) {
    if (!onLevel(face) || face.wet || face.top - face.foot < MIN_WALL) continue;
    const along = face.dx !== 0 ? z - face.z : x - face.x;
    const across = face.dx !== 0 ? x - face.x : z - face.z;
    const distance = Math.hypot(Math.max(0, Math.abs(along) - CELL_SIZE / 2), across);
    if (distance >= nearest) continue;
    nearest = distance;
    best = { face, along };
  }
  if (!best) return null;
  const { face } = best;
  const alongX = face.dx !== 0 ? 0 : 1;
  const alongZ = face.dx !== 0 ? 1 : 0;
  const goesOn = (step) => faces.some((other) => onLevel(other) && other.dx === face.dx && other.dz === face.dz
    && other.cx === face.cx + alongX * step && other.cz === face.cz + alongZ * step);
  const low = goesOn(-1) ? -CELL_SIZE / 2 : -END_ALONG;
  const high = goesOn(1) ? CELL_SIZE / 2 : END_ALONG;
  const along = Math.max(low, Math.min(high, best.along));
  return {
    x: face.x + face.dx * OUT + alongX * along,
    z: face.z + face.dz * OUT + alongZ * along,
    yaw: Math.atan2(face.dx, face.dz),
  };
}
