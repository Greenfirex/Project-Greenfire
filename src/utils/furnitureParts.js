// Společné díly nábytku skládaného v kódu: stárnoucí odstín prken, prkno s kresbou podél a klády i s letokruhy na řezu.
import { pushBox, pushLog, pushLogEnd } from './buildingGeometry.js';
import { PLANKS_TEXTURE_PLANKS } from '../data/catalogs/assetPaths.js';

export function shaded(out, style) {
  const shade = 1 + (out.rng() - 0.5) * (style.shadeSpread || 0);
  const tint = style.tint.map((value) => value * shade);
  return (x, y, z, up) => out.paint(tint, x, y, z, up);
}

export function addLog(out, log, place, tint, style, capFrom = true, capTo = true) {
  const paint = (x, y, z, up) => out.paint(tint, x, y, z, up, 0, style.weather);
  const rings = pushLog(out.logs, log, place, paint, style.logTile);
  if (capFrom) pushLogEnd(out.ends, rings[0], log.sides, out.rng() * Math.PI * 2, -1, place, paint);
  if (capTo) pushLogEnd(out.ends, rings[rings.length - 1], log.sides, out.rng() * Math.PI * 2, 1, place, paint);
}

export function logShade(out, style) {
  const shade = 1 + (out.rng() - 0.5) * style.logShadeSpread;
  return style.logTint.map((value) => value * shade);
}

export function pushBoard(out, center, size, paint, tile, yaw = 0, tiltZ = 0) {
  const pick = Math.floor(out.rng() * PLANKS_TEXTURE_PLANKS);
  const shift = out.rng();
  const grain = (across, wide, along) => [(pick + 0.08 + 0.84 * (across / wide)) / PLANKS_TEXTURE_PLANKS, along / tile + shift];
  pushBox(out.planks, { center, size, yaw, tiltZ, uvMap: (a, b, spanA, spanB) => (spanA >= spanB ? grain(b, spanB, a) : grain(a, spanA, b)) }, paint, tile);
}
