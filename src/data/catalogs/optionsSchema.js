// Výchozí nastavení hry z panelu Možnosti a pod který klíč se ukládá do prohlížeče.
export const OPTIONS_STORAGE_KEY = 'greenfire.options';

export const OPTION_DEFAULTS = {
  renderer: 'webgpu',
  quality: 'high',
  shadows: 'full',
  sight: 'full',
  fpsCap: 60,
  highlights: true,
  pickupSparkles: true,
  remarks: true,
  tips: true,
  questTracker: true,
  customCursor: true,
  autoTune: false,
  grass: 'high',
  reflections: true,
  meleeArc: false,
  targetRings: true,
  projectilePath: true,
  enemyWarnings: 'subtle',
  creatureBars: true,
  hitFlash: true,
  cameraShake: true,
  damageFlash: true,
  floatingNumbers: true,
  combatDetails: false,
  uiScale: 100,
  playerBars: 'dock',
  panelBackdrop: 100,
  sfxVolume: 70,
  ambientVolume: 25,
  musicVolume: 40,
};

export const QUALITY_SCALES = { high: 1, medium: 0.8, low: 0.65 };

export const UI_SCALES = [80, 90, 100, 110, 125, 140];

export const PRESET_OPTIONS = {
  eco: { quality: 'low', shadows: 'off', sight: 'simple', fpsCap: 30, grass: 'off', reflections: false },
  balanced: { quality: 'medium', shadows: 'simple', sight: 'simple', fpsCap: 60, grass: 'medium', reflections: true },
  high: { quality: 'high', shadows: 'full', sight: 'full', fpsCap: 60, grass: 'high', reflections: true },
};

export function mergeSavedOptions(saved) {
  const values = { ...OPTION_DEFAULTS };
  for (const key of Object.keys(OPTION_DEFAULTS)) {
    if (saved && saved[key] !== undefined) values[key] = saved[key];
  }
  if (typeof values.shadows === 'boolean') values.shadows = values.shadows ? 'full' : 'off';
  if (values.sight !== 'simple' && values.sight !== 'full') values.sight = 'simple';
  if (!['webgpu', 'webgl'].includes(values.renderer)) values.renderer = OPTION_DEFAULTS.renderer;
  if (!['full', 'subtle', 'off'].includes(values.enemyWarnings)) values.enemyWarnings = OPTION_DEFAULTS.enemyWarnings;
  if (!UI_SCALES.includes(Number(values.uiScale))) values.uiScale = OPTION_DEFAULTS.uiScale;
  return values;
}
