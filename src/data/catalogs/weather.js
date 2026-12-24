// Druhy počasí — jak dlouho trvají, jak silně zatáhnou, zfoukají a zamlží, a co po nich nejspíš přijde.
// lightning je, jak často se blýská (1 = bouřka); blesky samotné popisuje WEATHER_LIGHTNING.
// Délky jsou v herních hodinách; hours je denní doba, kdy počasí přichází nejčastěji (mimo ni jen s váhou offHours).

export const WEATHER = {
  clear: {
    name: 'Jasno',
    cloud: 0,
    rain: 0,
    wind: 1,
    fog: 0,
    lightning: 0,
    duration: [8, 16],
    next: { cloudy: 6, fog: 1, rain: 1, storm: 1 },
  },
  cloudy: {
    name: 'Oblačno',
    cloud: 0.6,
    rain: 0,
    wind: 1.5,
    fog: 0.1,
    lightning: 0,
    duration: [4, 8],
    next: { clear: 5, rain: 3, storm: 2, fog: 1 },
  },
  fog: {
    name: 'Mlha',
    cloud: 0.5,
    rain: 0,
    wind: 0.4,
    fog: 1,
    lightning: 0,
    duration: [2, 4],
    hours: [3, 10],
    offHours: 0.1,
    next: { clear: 5, cloudy: 3 },
  },
  rain: {
    name: 'Déšť',
    cloud: 0.85,
    rain: 0.7,
    wind: 2,
    fog: 0.35,
    lightning: 0.15,
    duration: [2, 5],
    next: { cloudy: 4, fog: 3, clear: 2 },
  },
  storm: {
    name: 'Bouřka',
    cloud: 1,
    rain: 1,
    wind: 3.5,
    fog: 0.45,
    lightning: 1,
    duration: [2, 4],
    hours: [12, 20],
    offHours: 0.3,
    next: { rain: 4, cloudy: 3, fog: 2 },
  },
};

export const WEATHER_START = 'clear';
export const WEATHER_BLEND_HOURS = 2;
export const WEATHER_WET = { soakHours: 1, dryHours: 4, rainFrom: 0.05 };
export const WEATHER_FIRE = { fullRain: 0.7, burnRate: 2, douseFrom: 0.9, shrink: 0.2, torchRate: 3, stormDim: 0.4 };

export const WEATHER_LIGHTNING = {
  every: [3, 8],
  nearShare: 0.3,
  near: { flash: [0.8, 1], delay: [0.1, 0.8] },
  far: { flash: [0.2, 0.4], delay: [2.5, 6] },
  pulses: [[0, 1], [0.12, 0.5], [0.26, 0.8]],
  fadeSeconds: 0.08,
};

export const WEATHER_LOOK = {
  sunCut: 0.55,
  skyLift: 0.2,
  sunGrey: 0.7,
  skyGrey: [0.42, 0.45, 0.48],
  skyGreyMix: 0.4,
  fogGreyMix: 0.85,
  greyNight: 0.12,
  skyDim: 0.3,
  turbidity: 20,
  rayleigh: 0.6,
  fogSight: 0.55,
  swampFog: 0.55,
  flashLight: 3.75,
  flashSky: 1.3,
  flashColor: [0.7, 0.74, 0.82],
  flashHaze: 0.3,
  flashGrass: 0.8,
};
