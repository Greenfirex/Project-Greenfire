// Druhy počasí — jak dlouho trvají, jak silně zatáhnou, zfoukají a zamlží, a co po nich nejspíš přijde.
// Délky jsou v herních hodinách; hours je denní doba, kdy počasí přichází nejčastěji (mimo ni jen s váhou offHours).

export const WEATHER = {
  clear: {
    name: 'Jasno',
    cloud: 0,
    rain: 0,
    wind: 1,
    fog: 0,
    duration: [8, 16],
    next: { cloudy: 6, fog: 1, rain: 1, storm: 1 },
  },
  cloudy: {
    name: 'Oblačno',
    cloud: 0.6,
    rain: 0,
    wind: 1.5,
    fog: 0.1,
    duration: [4, 8],
    next: { clear: 5, rain: 3, storm: 2, fog: 1 },
  },
  fog: {
    name: 'Mlha',
    cloud: 0.5,
    rain: 0,
    wind: 0.4,
    fog: 1,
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
    duration: [2, 5],
    next: { cloudy: 4, fog: 3, clear: 2 },
  },
  storm: {
    name: 'Bouřka',
    cloud: 1,
    rain: 1,
    wind: 3.5,
    fog: 0.45,
    duration: [2, 4],
    hours: [12, 20],
    offHours: 0.3,
    next: { rain: 4, cloudy: 3, fog: 2 },
  },
};

export const WEATHER_START = 'clear';
export const WEATHER_BLEND_HOURS = 2;
export const WEATHER_WET = { soakHours: 1, dryHours: 4, rainFrom: 0.05 };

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
};
