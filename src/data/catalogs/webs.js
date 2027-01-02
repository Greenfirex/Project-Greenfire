// Pavučiny a pavoučí hnízda — jaké kusy jdou položit v editoru, jak jsou velké a jak jsou v hnízdě rozestavěná vajíčka.
// Pavučiny se kreslí a skládají v kódu (utils/webFactory.js), vajíčka jsou modely.
import { ASSET_DIRS } from './assetPaths.js';

const LONE_EGG = { at: [0, 0], size: 1, turn: 0, tilt: [0, 0] };

export const EGG_MODELS = {
  whole: `${ASSET_DIRS.props}spider/spider_egg.glb`,
  broken: `${ASSET_DIRS.props}spider/spider_egg_broken.glb`,
};

export const WEB_LOOK = { color: [0.7, 0.7, 0.66], opacity: 0.95, seed: 907 };

export const WEB_PIECES = {
  web_wall: { form: 'wall', displayName: 'Pavučina na stěně', onWall: true, radius: 1.15, center: 1.55, out: 0.24, back: -0.16 },
  web_corner: { form: 'corner', displayName: 'Pavučina od stěny k zemi', onWall: true, radius: 1.1, width: [1.7, 2.3], height: 1.95, reach: 1.25, back: -0.16 },
  web_floor: { form: 'floor', displayName: 'Pavučina na zemi', flat: true, radius: 1.25, lift: 0.05 },
  web_floor_large: { form: 'floor', displayName: 'Velká pavučina na zemi', flat: true, radius: 2, lift: 0.06 },
  web_threads: { form: 'threads', displayName: 'Visící vlákna', radius: 0.6, height: 3.2, ends: [0.5, 1.9], width: 0.2, count: 7 },
  web_curtain: { form: 'curtain', displayName: 'Potrhaný závěs z pavučin', radius: 1.2, width: 2.5, height: 2.9, bottom: 0.55 },
};

export const NEST_PIECES = {
  spider_nest: {
    displayName: 'Pavoučí hnízdo',
    radius: 0.75,
    web: 1.5,
    cover: [1.05, 0.74],
    eggs: [
      { at: [0, -0.1], size: 1.25, turn: 0.4, tilt: [0.08, -0.06] },
      { at: [0.42, 0.1], size: 1, turn: 2.1, tilt: [0.1, -0.24] },
      { at: [-0.4, 0.06], size: 1.08, turn: 4.4, tilt: [-0.06, 0.22] },
      { at: [0.1, 0.42], size: 0.86, turn: 5.2, tilt: [0.28, 0] },
      { at: [-0.3, -0.46], size: 0.8, turn: 1.2, tilt: [-0.3, 0.12] },
      { at: [0.36, -0.42], size: 0.95, turn: 0.2, tilt: [-0.16, -0.2], broken: true },
      { at: [-0.44, 0.52], size: 0.82, turn: 3.3, tilt: [0.34, 0.3], broken: true },
    ],
  },
  spider_nest_small: {
    displayName: 'Malé pavoučí hnízdo',
    radius: 0.45,
    web: 0.95,
    cover: [0.68, 0.62],
    eggs: [
      { at: [0.02, -0.14], size: 1.05, turn: 1.4, tilt: [-0.1, 0.05] },
      { at: [0.24, 0.18], size: 0.85, turn: 3.9, tilt: [0.18, -0.2] },
      { at: [-0.26, 0.14], size: 0.78, turn: 5.6, tilt: [0.16, 0.24], broken: true },
    ],
  },
};

export const EGG_PIECES = {
  spider_egg: { displayName: 'Pavoučí vajíčko', eggs: [LONE_EGG] },
  spider_egg_broken: { displayName: 'Prasklé pavoučí vajíčko', eggs: [{ ...LONE_EGG, broken: true }] },
};
