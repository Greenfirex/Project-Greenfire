// Kouzelný kruh na zemi — při čtení svitku se pod postavou rozvine kruh s runami v barvě kouzla, otáčí se a ke konci čtení sílí.
// Po seslání se rozšíří a zhasne, při přerušení také. Kopíruje terén, obrázek vyrábí tools/spellSigns.mjs.
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { SPELL_CIRCLE_TEXTURE } from '../data/catalogs/assetPaths.js';
import { paintedMaterial, createGroundSheet } from './paintedEffects.js';

const SIZE = { start: 0.8, read: 2.5, end: 3.4 };
const OPEN_SECONDS = 0.45;
const FADE_SECONDS = 0.7;
const SPIN = { slow: 0.25, fast: 1.6 };
const GLOW = { start: 0.45, end: 1 };

export function createSpellCircle(scene, at, groundAt, color, radius = null) {
  const material = paintedMaterial(scene, `spellCircle_${color}`, SPELL_CIRCLE_TEXTURE, { tint: Color3.FromHexString(color) });
  const sheet = createGroundSheet(scene, 'spellCircle', material, at, groundAt);
  let age = 0;
  let turn = 0;
  let strength = 0;
  let gone = 0;
  let stopped = false;

  const place = () => {
    const opened = 1 - (1 - Math.min(1, age / OPEN_SECONDS)) ** 3;
    const size = radius ? radius * 512 / 240 : SIZE.start + (SIZE.read - SIZE.start) * opened + (SIZE.end - SIZE.read) * gone;
    sheet.shape(size, turn);
    sheet.mesh.visibility = (radius ? 1 : opened) * (GLOW.start + (GLOW.end - GLOW.start) * strength) * (1 - gone);
  };
  place();

  return {
    update(seconds, progress) {
      age += seconds;
      if (stopped) gone = Math.min(1, gone + seconds / FADE_SECONDS);
      else strength = Math.max(0, Math.min(1, progress));
      turn += seconds * (SPIN.slow + (SPIN.fast - SPIN.slow) * strength);
      place();
    },
    stop() {
      stopped = true;
    },
    done() {
      return stopped && gone >= 1;
    },
    dispose() {
      sheet.mesh.dispose(false, false);
    },
  };
}
