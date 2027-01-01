// Varování před útokem tvora. Kousnutí: slabý srpek na hranici dosahu a jasný, který k ní vyjede od tvora;
// když dojede, tvor kousne. Rozběh: pruh s měkkými okraji, který se plní dopředu.
// Těsně před útokem značka blikne a zůstane jasná.
import { Color3 } from '@babylonjs/core/Maths/math.color';
import GroundStrip, { makeMarkMaterial } from './groundMarks.js';

const DANGER_COLOR = new Color3(1, 0.2, 0.12);
const FLASH_COLOR = new Color3(1, 0.85, 0.6);
const FLASH_SECONDS = 0.15;
const RIM = { calm: 0.28, hot: 0.8 };
const WAVE = { calm: 0.65, hot: 1 };
const BASE = { calm: 0.12, hot: 0.22 };
const FILL = { calm: 0.3, hot: 0.55 };
const SEGMENTS = 40;
const LANE_STEPS = 24;
const WAVE_START = 0.3;
const EDGE_DEPTH = 0.3;
const EDGE_CORE = 0.06;
const END_FADE = 0.25;
const LANE_ACROSS = [-0.5, -0.36, -0.16, 0.16, 0.36, 0.5];
const LANE_ALPHAS = [0, 1, 0.6, 0.6, 1, 0];

export default class BiteMarks {

  constructor(scene) {
    this.s = scene;
    this.under = makeMarkMaterial(scene, 'biteUnderMaterial', DANGER_COLOR, RIM.calm);
    this.over = makeMarkMaterial(scene, 'biteOverMaterial', DANGER_COLOR, WAVE.calm);
    this.arcStrips = null;
    this.laneStrips = null;
    this.hot = 0;
  }

  makePair(name, across, steps, fade) {
    return [this.under, this.over].map((material) => new GroundStrip(this.s, name, across, steps, fade, material));
  }

  meshes() {
    return [...(this.arcStrips || []), ...(this.laneStrips || [])].map((strip) => strip.mesh);
  }

  update(dt, view) {
    this.hot = view.warn ? this.hot + dt : 0;
    const flash = view.warn ? Math.max(0, 1 - this.hot / FLASH_SECONDS) : 0;
    const levels = view.width > 0 ? [BASE, FILL] : [RIM, WAVE];
    [this.under, this.over].forEach((material, index) => {
      material.alpha = view.warn ? levels[index].hot : levels[index].calm;
      Color3.LerpToRef(DANGER_COLOR, FLASH_COLOR, flash, material.emissiveColor);
    });
    if (view.width > 0) this.layLane(view);
    else this.layBite(view);
  }

  prepare() {
    if (this.arcStrips) return;
    const fade = (share) => Math.pow(Math.max(0, Math.sin(Math.PI * share)), END_FADE);
    this.arcStrips = this.makePair('biteArc', [0, 1, 0], SEGMENTS, fade);
  }

  layBite(view) {
    for (const strip of this.laneStrips || []) strip.hide();
    this.prepare();
    const start = view.reach * WAVE_START;
    const front = start + (view.reach - start) * view.progress;
    [view.reach, front].forEach((radius, index) => {
      const radii = [Math.max(0, radius - EDGE_DEPTH), radius - EDGE_CORE, radius];
      this.arcStrips[index].layArc(view, view.groundAt, radii, view.facing, view.arc);
    });
  }

  layLane(view) {
    for (const strip of this.arcStrips || []) strip.hide();
    if (!this.laneStrips) this.laneStrips = this.makePair('biteLane', LANE_ALPHAS, LANE_STEPS, null);
    const sin = Math.sin(view.facing);
    const cos = Math.cos(view.facing);
    [view.reach, view.reach * Math.max(0.001, view.progress)].forEach((length, index) => {
      this.laneStrips[index].lay(view, view.groundAt, (row, share) => {
        const side = LANE_ACROSS[row] * view.width;
        return [sin * share * length + cos * side, cos * share * length - sin * side];
      });
    });
  }

  dispose() {
    for (const strip of [...(this.arcStrips || []), ...(this.laneStrips || [])]) strip.dispose();
    this.under.dispose();
    this.over.dispose();
  }
}
