// Čísla, která sdílí moře i jezera — o kolik hladina sedí pod svou výškou a jak jemně se měří hloubka.
import { CELL_SIZE } from '../../utils/gridMath.js';
import { SEA_DISTANCE_REACH } from '../../utils/waterWaves.js';

export const WATER_SINK = 0.02;
export const DEPTH_STEP = 0.5;
export const DEPTH_MAX = 256;
export const DEPTH_RANGE = 5;
export const CLIFF_DEPTH_JUMP = 1;

export const SEA_COLORS = {
  shallow: [0.17, 0.56, 0.52],
  middle: [0.045, 0.33, 0.39],
  deep: [0.018, 0.145, 0.245],
};

export const LAKE_COLORS = {
  shallow: [0.17, 0.38, 0.29],
  middle: [0.06, 0.235, 0.225],
  deep: [0.02, 0.115, 0.145],
};

export const PLUNGE_SPOTS = 6;
export const PLUNGE_RING_REACH = 6.5;

export const FLOW_CYCLE = 3;
export const FLOW_TIME_WRAP = FLOW_CYCLE * 2000;

export const LAKE_SHORE_CELLS = Math.ceil(SEA_DISTANCE_REACH / CELL_SIZE);
export const LAKE_OPEN_DIST = 30;
export const LAKE_FOAM_DIR = [0.6, -0.8];
