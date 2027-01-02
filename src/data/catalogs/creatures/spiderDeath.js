// Smrt pavouka má dvě podoby: buď se vztyčí, přepadne přes hlavu dozadu na záda a nohy se mu zkroutí nad břichem,
// nebo mu povolí nohy na jedné straně, zkusí se ještě zvednout a zhroutí se na břicho s rozhozenýma nohama.
// Všechno se počítá rovnou z času od smrti, takže nezáleží na tom, jak rychle hra běží.
import { clamp, mix, smooth } from './spiderLegs.js';

export const DEATHS = ['flip', 'collapse'];
export const DEATH_SECONDS = 5;

const FLIP = { leap: 0.16, land: 0.78, height: 1.15, rest: -0.21, settle: -0.07, pitch: 0.36, belly: -0.3, flail: 1.05, curl: 0.85, stagger: 0.07 };
const FALL = {
  buckle: 0.26, buckleSeconds: 0.24, strain: 0.6, fall: 1.14, fallSeconds: 0.3,
  low: -0.3, lean: 0.46, drop: -0.46, roll: 0.2, pitch: -0.04, palps: -0.9,
  curl: 1.9, stagger: 0.25, pull: 0.8, reach: 2.7, drag: 1.15, rearLift: 0.15,
};
const SPRAWL = [0.24, 0.3, 0.3, 0.2];
const TOPPLE = [1.15, 1.35, 1.2, -1.15];
const FOLDED = [[1], [2, 3]];

const ramp = (time, from, seconds) => smooth((time - from) / seconds);
const drop = (time, from, seconds) => clamp((time - from) / seconds, 0, 1) ** 2;
const ring = (time, speed, fade) => (time > 0 ? Math.sin(time * speed) * Math.exp(-time * fade) : 0);

function twitch(time, seed) {
  const beat = (time * 1.6 + seed * 0.37) % 1;
  const jerk = beat < 0.16 ? Math.sin((beat / 0.16) * Math.PI) : 0;
  return jerk * clamp(1.5 - time / 2.6, 0, 1) * (Math.sin(seed * 7.3 + Math.floor(time * 1.6 + seed * 0.37) * 2.1) > -0.1 ? 1 : 0);
}

function flip(time, side, legs) {
  const air = clamp((time - FLIP.leap) / (FLIP.land - FLIP.leap), 0, 1);
  const down = time - FLIP.land;
  const turned = smooth(air * 0.55 + air * air * 0.45);
  const arc = Math.sin(Math.PI * air) * FLIP.height;
  const hop = down > 0 && down < 0.24 ? Math.sin((down / 0.24) * Math.PI) * 0.13 : 0;
  const body = {
    x: 0,
    y: -0.22 * Math.sin(Math.PI * clamp(time / (FLIP.leap * 2), 0, 1)) * (1 - turned) + arc + hop + FLIP.rest * turned + FLIP.settle * ramp(time, 1.5, 1),
    z: -0.35 * turned,
    pitch: -(Math.PI + FLIP.pitch) * turned + ring(down, 13, 4) * 0.16,
    roll: side * (0.12 * Math.sin(Math.PI * air) + ring(down, 11, 3.2) * 0.14),
    yaw: side * 0.3 * turned,
    belly: FLIP.belly * turned + ring(down, 19, 5) * 0.22,
    fang: 0.5 * (1 - ramp(time, 1.2, 1.4)) + Math.abs(ring(down, 17, 1.6)) * 0.4,
    palp: Math.sin(time * 31) * 0.35 * clamp(1.4 - time / 1.6, 0, 1),
  };
  const spots = legs.map((leg, index) => {
    const flail = ramp(time, 0.05, 0.25);
    const curl = ramp(time, FLIP.flail + leg.seed * 0.5 + index * FLIP.stagger, FLIP.curl);
    const wild = flail * (1 - curl) * clamp(1.5 - time, 0.25, 1);
    const beat = time * (13 + leg.seed * 4) + index * 1.9;
    const jerk = curl * twitch(time, index + leg.seed);
    const open = mix(0.8, 0.17, curl) + jerk * 0.3;
    return {
      hold: ramp(time, 0.02, 0.16),
      x: leg.home.x * open + Math.sin(beat) * 0.3 * wild,
      y: mix(-0.35, 0.16, curl) + Math.cos(beat * 1.1) * 0.4 * wild - jerk * 0.2,
      z: leg.home.z * mix(0.85, 0.22, curl) + 0.1 * curl + Math.cos(beat * 0.9) * 0.3 * wild,
      splay: flail * mix(0.75, 0.9, curl),
      curl: curl * 0.75 - jerk * 0.3,
      grip: 1 - flail,
    };
  });
  return { body, spots };
}

function collapse(time, side, legs) {
  const rear = ramp(time, 0, 0.2) * (1 - ramp(time, FALL.buckle - 0.06, 0.24));
  const first = drop(time, FALL.buckle, FALL.buckleSeconds);
  const strain = ramp(time, FALL.strain, 0.42);
  const sunk = drop(time, FALL.fall, FALL.fallSeconds);
  const low = first * (1 - 0.75 * strain) * (1 - sunk);
  const jolt = time - FALL.buckle - FALL.buckleSeconds;
  const down = time - FALL.fall - FALL.fallSeconds;
  const shake = Math.sin(time * 47) * (rear * 0.02 + strain * (1 - sunk) * 0.03);
  const body = {
    x: -side * (0.16 * low + 0.1 * sunk),
    y: 0.16 * rear + FALL.low * low + FALL.drop * sunk + Math.abs(ring(down, 13, 6)) * 0.16 + shake * 0.8,
    z: -0.12 * rear + 0.2 * low + 0.12 * sunk,
    pitch: -0.34 * rear + 0.14 * low + FALL.pitch * sunk + shake + ring(jolt, 15, 6) * 0.06 * (1 - sunk) + ring(down, 14, 6) * 0.08,
    roll: side * (FALL.lean * low + FALL.roll * sunk - ring(down, 10, 4) * 0.1) + shake,
    yaw: side * (0.1 * first + 0.08 * sunk),
    belly: 0.2 * rear + 0.18 * low - 0.26 * sunk - ring(down, 12, 4) * 0.3,
    fang: 0.6 * rear + 0.4 * strain * (1 - sunk) + 0.9 * sunk,
    palp: FALL.palps * (sunk + 0.8 * low) + Math.sin(time * 29) * 0.3 * clamp(2.2 - time / 1.3, 0, 1),
  };
  const spots = legs.map((leg, index) => {
    const weak = leg.side !== side;
    const early = weak && leg.row < 2;
    const limp = early ? drop(time, FALL.buckle + leg.row * 0.05, FALL.buckleSeconds) : drop(time, FALL.fall + leg.seed * 0.1, FALL.fallSeconds);
    const push = early ? strain * (1 - sunk) * 0.3 : 0;
    const pull = FOLDED[weak ? 1 : 0].includes(leg.row) ? ramp(time, FALL.curl + leg.row * FALL.stagger, FALL.pull) : 0;
    const feel = leg.row === 0 && !weak ? ramp(time, FALL.reach, 0.35) * (1 - ramp(time, FALL.reach + 0.45, FALL.drag)) : 0;
    const jerk = twitch(time - FALL.fall, index + leg.seed) * sunk;
    const spread = mix(1 + SPRAWL[leg.row] * limp, 0.74, pull) + jerk * 0.06 + feel * 0.2;
    const raised = leg.row === 0 ? rear : 0;
    return {
      hold: raised,
      x: leg.home.x * (raised ? 0.72 : 1),
      y: 2.2 + shake * 4 + leg.side * 0.1,
      z: leg.home.z * 0.95,
      groundX: leg.home.x * spread,
      groundY: leg.home.y + (leg.row === 3 ? FALL.rearLift * limp : 0) + Math.sin(Math.PI * pull) * 0.1 + jerk * 0.1 + feel * (0.1 + Math.sin(time * 33) * 0.05),
      groundZ: leg.home.z * spread + feel * 0.25,
      slide: limp,
      tilt: leg.side * TOPPLE[leg.row] * (limp - push) * (1 - 0.7 * pull),
      splay: 0.3 * pull,
      curl: pull * 0.3,
      grip: 1 - limp * 0.6,
    };
  });
  return { body, spots };
}

export function deathPose(kind, time, side, legs) {
  return (kind === 'flip' ? flip : collapse)(time, side, legs);
}
