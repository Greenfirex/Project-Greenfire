// Obrazovka načítání — jeden souvislý pruh od 0 do 100 %, který se jen plní dopředu.
// Za pruhem běží pozadí z hlavního menu (video ostrova s logem), pod ním vtipné popisky aktuální fáze a střídající se rady.
import { releaseFrame } from '../utils/assetLoader.js';
import { LOADING_TIPS, LOADING_TIP_INTERVAL_MS } from '../data/catalogs/loadingTips.js';
import { loadingLine } from '../data/catalogs/loadingLines.js';
import MenuBackdrop from './menuBackdrop.js';

const MIN_VISIBLE_MS = 600;
const MIN_AFTER_FIRST_MS = 300;
const FADE_MS = 400;
const ASSET_LANES = 4;

const ASSET_END = 25;
const MAP_END = 26;
const TERRAIN_END = 50;
const WORLD_START = TERRAIN_END;
const WORLD_END = 75;
const FLOAT_START = WORLD_END;
const FLOAT_END = 96;

function shortName(url) {
  const parts = url.split('/');
  return parts[parts.length - 1] || url;
}

export default class LoadingScreen {

  constructor() {
    this.root = null;
    this.barEl = null;
    this.labelEl = null;
    this.detailEl = null;
    this.assetStep = null;
    this.stageStep = null;
    this.floatStep = null;
    this.finishStep = null;
    this.stageClosed = 0;
    this.stageCount = 0;
    this.missing = 0;
    this.overall = 0;
    this.mapStep = null;
    this.terrainStep = null;
    this.startedAt = 0;
    this.phaseAt = 0;
    this.lastProgressAt = 0;
    this.hideTimer = 0;
    this.onHiddenCallback = null;
    this.backdrop = null;
    this.tipEl = null;
    this.tipIndex = 0;
    this.tipTimer = 0;
  }

  useBackdrop(backdrop) {
    this.backdrop = backdrop;
    if (this.root) this.root.prepend(backdrop.mount());
  }

  mount() {
    if (this.root) return;
    const root = document.createElement('div');
    root.className = 'loading-screen';
    root.innerHTML = `
      <div class="loading-box">
        <div class="loading-bar"><div class="loading-bar__fill"></div></div>
        <div class="loading-row">
          <span class="loading-label"></span>
        </div>
        <div class="loading-detail"></div>
      </div>
      <div class="loading-tip"></div>
    `;
    document.getElementById('hud-layer').appendChild(root);
    this.root = root;
    this.barEl = root.querySelector('.loading-bar__fill');
    this.labelEl = root.querySelector('.loading-label');
    this.detailEl = root.querySelector('.loading-detail');
    this.tipEl = root.querySelector('.loading-tip');
    this.tipIndex = Math.floor(Math.random() * LOADING_TIPS.length);
    this.showTip();
    this.tipTimer = setInterval(() => this.nextTip(), LOADING_TIP_INTERVAL_MS);
    if (!this.backdrop) this.backdrop = new MenuBackdrop();
    root.prepend(this.backdrop.mount());
    this.startedAt = performance.now();
    this.lastProgressAt = this.startedAt;
    this.paint();
  }

  plan(count) {
    if (this.assetStep) return;
    this.assetStep = { label: `${loadingLine('assets')}…`, total: Math.max(count, 1), done: 0, note: '' };
    this.mount();
    this.paint();
  }

  assetLoaded(total, done, url, failed) {
    const step = this.assetStep;
    if (!step) return;
    step.total = Math.max(total, 1);
    step.done = Math.min(done, step.total);
    if (failed) this.missing += 1;
    step.note = this.missing
      ? `${this.missing} modelů se nenačetlo — hra pokračuje bez nich`
      : step.done < step.total && url ? shortName(url) : '';
    if (step.done >= step.total && !step.finished) {
      step.finished = true;
      step.label = loadingLine('assetsDone');
    }
    this.setOverall(this.assetPercent());
    this.lastProgressAt = performance.now();
    this.paint();
  }

  endAssets() {
    const step = this.assetStep;
    if (step) step.note = this.missing ? `${this.missing} modelů se nenačetlo — hra pokračuje bez nich` : '';
    this.setOverall(Math.max(this.overall, ASSET_END));
    this.paint();
  }

  async runAssets(urls, load) {
    const queue = urls.slice();
    const total = queue.length;
    this.plan(total);
    let done = 0;
    let failed = 0;
    const worker = async () => {
      while (queue.length) {
        const url = queue.shift();
        const ok = await load(url);
        done += 1;
        if (!ok) failed += 1;
        this.assetLoaded(total, done, url, !ok);
        await releaseFrame();
      }
    };
    const lanes = [];
    for (let i = 0; i < ASSET_LANES; i += 1) lanes.push(worker());
    await Promise.all(lanes);
    this.endAssets();
    this.logPhase('Modely');
    return { done, failed };
  }

  assetPercent() {
    const step = this.assetStep;
    if (!step) return 0;
    return Math.min(step.done / step.total, 1) * ASSET_END;
  }

  beginMap() {
    this.mapStep = { label: `${loadingLine('map')}…`, note: '' };
    this.setOverall(MAP_END);
    this.paint();
  }

  endMap() {
    this.mapStep = null;
    this.setOverall(MAP_END);
    this.paint();
    this.logPhase('Mapa');
  }

  beginTerrain(count) {
    this.terrainStep = { label: `${loadingLine('terrain')}…`, done: 0, total: Math.max(count, 1), note: '' };
    this.paint();
  }

  terrainLabel(label) {
    if (!this.terrainStep) return;
    this.terrainStep.label = `${label}…`;
    this.paint();
  }

  terrainProgress() {
    const step = this.terrainStep;
    if (!step) return;
    step.done = Math.min(step.done + 1, step.total);
    this.setOverall(MAP_END + (step.done / step.total) * (TERRAIN_END - MAP_END));
    this.lastProgressAt = performance.now();
    this.paint();
  }

  endTerrain() {
    this.terrainStep = null;
    this.setOverall(TERRAIN_END);
    this.paint();
    this.logPhase('Terén a voda');
  }

  beginWorld(count) {
    this.mount();
    this.stageCount = Math.max(count, 1);
    this.stageClosed = 0;
    this.setOverall(WORLD_START);
    if (this.hideTimer) this.cancelHide();
    this.paint();
  }

  openStage(label) {
    this.stageStep = { label: `${label}…`, done: 0, total: 1, note: '' };
    this.paint();
  }

  stageTotal(total) {
    if (!this.stageStep) return;
    this.stageStep.total = Math.max(total, 1);
  }

  stageProgress(count = 1) {
    const step = this.stageStep;
    if (!step || count <= 0) return;
    step.done += count;
    step.note = '';
    this.setOverall(this.worldPercent());
    this.lastProgressAt = performance.now();
    this.paint();
  }

  note(text) {
    const step = this.stageStep;
    if (!step) return;
    step.note = text || '';
    this.paint();
  }

  endStage() {
    this.stageClosed += 1;
    this.stageStep = null;
    this.setOverall(this.worldPercent());
    this.paint();
  }

  endWorld() {
    this.stageClosed = this.stageCount;
    this.stageStep = null;
    this.setOverall(WORLD_END);
    this.paint();
    this.logPhase('Stavba světa');
  }

  worldPercent() {
    const inside = this.stageStep ? Math.min(this.stageStep.done / this.stageStep.total, 1) : 0;
    const share = Math.min((this.stageClosed + inside) / this.stageCount, 1);
    return WORLD_START + share * (WORLD_END - WORLD_START);
  }

  beginFloat(label, until) {
    const from = this.floatStep ? this.floatStep.until : 0;
    this.floatStep = { label, from, until, done: 0, total: 1, note: '' };
    this.setOverall(this.floatPercent());
    this.lastProgressAt = performance.now();
    this.paint();
  }

  floatProgress(done, total) {
    const step = this.floatStep;
    if (!step) return;
    step.total = Math.max(total, 1);
    step.done = Math.min(done, step.total);
    this.setOverall(this.floatPercent());
    this.lastProgressAt = performance.now();
    this.paint();
  }

  endFloat(label) {
    this.floatStep = null;
    this.finishStep = { label, note: '' };
    this.setOverall(FLOAT_END);
    this.lastProgressAt = performance.now();
    this.paint();
    this.logPhase('Postava, tvorové a tráva');
    console.info(`[start] Celkem: ${((performance.now() - this.startedAt) / 1000).toFixed(1)} s`);
  }

  logPhase(name) {
    const now = performance.now();
    console.info(`[start] ${name}: ${((now - (this.phaseAt || this.startedAt)) / 1000).toFixed(1)} s`);
    this.phaseAt = now;
  }

  floatPercent() {
    const { from, until, done, total } = this.floatStep;
    const floated = from + (until - from) * Math.min(done / total, 1);
    return FLOAT_START + floated * (FLOAT_END - FLOAT_START);
  }

  setOverall(value) {
    this.overall = Math.min(100, Math.max(this.overall, value));
  }

  get allDone() {
    if (this.assetStep && this.assetStep.done < this.assetStep.total) return false;
    return !this.floatStep && !this.mapStep && !this.terrainStep && this.stageClosed >= this.stageCount;
  }

  percent() {
    return this.overall;
  }

  cancelHide() {
    clearTimeout(this.hideTimer);
    this.hideTimer = 0;
    if (this.root) this.root.classList.remove('is-hidden');
  }

  paint() {
    if (!this.root) return;
    const step = this.stageStep || this.floatStep || this.terrainStep || this.mapStep || this.finishStep;
    this.barEl.style.width = `${this.percent()}%`;
    this.labelEl.textContent = step ? step.label : (this.assetStep ? this.assetStep.label : 'Chystám svět…');
    this.detailEl.textContent = step ? (step.note || '') : (this.assetStep ? this.assetStep.note || '' : '');
  }

  finish() {
    this.mount();
    if (this.hideTimer) return;
    this.setOverall(100);
    this.barEl.style.width = '100%';
    this.labelEl.textContent = 'Hotovo';
    this.detailEl.textContent = '';
    const now = performance.now();
    const wait = Math.max(MIN_VISIBLE_MS - (now - this.startedAt), MIN_AFTER_FIRST_MS - (now - this.lastProgressAt), 0);
    this.hideTimer = setTimeout(() => {
      if (!this.root) return;
      this.root.classList.add('is-hidden');
      this.hideTimer = setTimeout(() => {
        if (!this.root) return;
        this.dropBackdrop();
        this.stopTips();
        this.root.remove();
        this.root = null;
        this.onHidden();
      }, FADE_MS);
    }, wait);
  }

  showTip() {
    this.tipEl.textContent = `Rada: ${LOADING_TIPS[this.tipIndex]}`;
  }

  nextTip() {
    if (!this.root) return;
    this.tipIndex = (this.tipIndex + 1) % LOADING_TIPS.length;
    this.showTip();
  }

  stopTips() {
    clearInterval(this.tipTimer);
    this.tipTimer = 0;
  }

  onHidden() {
    if (this.onHiddenCallback) this.onHiddenCallback();
  }

  dropBackdrop() {
    if (this.backdrop) this.backdrop.dispose();
    this.backdrop = null;
  }

  dispose() {
    clearTimeout(this.hideTimer);
    this.stopTips();
    this.dropBackdrop();
    if (this.root) this.root.remove();
    this.root = null;
  }
}



