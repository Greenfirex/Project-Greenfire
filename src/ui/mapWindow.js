// Okno mapy — tmavý panel jako deník, v něm starý pergamen v ozdobném rámečku: jen prozkoumaná část ostrova, značky míst, křížky hráče a šipka.
// Kolečko přibližuje, tažení posouvá, pravé tlačítko dá nebo sebere křížek; scéně jen hlásí kliknutí.
import { ASSET_DIRS } from '../data/catalogs/assetPaths.js';
import { CRAFT_ICONS } from './craftIcons.js';
import { paintMap, mapGridKey } from './mapPainter.js';

const SCALE_MIN = 2;
const SCALE_MAX = 28;
const SCALE_START = 8;
const ZOOM_STEP = 1.2;
const HOVER_REACH_PX = 14;
const ART_FILES = {
  paper: 'parchment.jpg',
  frame: 'frame.png',
  campfire: 'campfire.png',
  cave: 'cave.png',
  cross: 'cross.png',
};
const PAPER_FALLBACK = '#e6d3ab';
const MAP_INSET = 0.085;
const EDGE_BLUR_PX = 5;
const FADE_INSET = 0.1;
const FADE_BLUR = 0.025;
const WASH_ALPHA = 0.85;
const ICON_MIN = 18;
const ICON_MAX = 40;
const ICON_PER_CELL = 2.2;
const BUILDING_OVERSIZE = 1.5;
const BUILDING_MAX_CELLS = 6;
const CROSS_SIZE = 20;
const ICON_FILTER = 'sepia(0.35) contrast(1.15)';
const ICON_ALPHA = 0.92;
const GOAL_INK = '#8e1b12';
const GOAL_MIN_RADIUS = 9;
const HEARD_INK = '#5b3d22';

export default class MapWindow {

  constructor() {
    this.root = null;
    this.open = false;
    this.onClose = null;
    this.onPinClick = null;
    this.canvas = null;
    this.ctx = null;
    this.label = null;
    this.art = {};
    this.buildingArt = {};
    this.bounds = null;
    this.terrain = null;
    this.terrainKey = '';
    this.cols = 0;
    this.rows = 0;
    this.mask = null;
    this.sheet = null;
    this.layer = null;
    this.fade = null;
    this.markers = [];
    this.pins = [];
    this.player = null;
    this.scale = SCALE_START;
    this.centerCx = 0;
    this.centerCz = 0;
    this.drag = null;
    this.drawQueued = false;
  }

  mount() {
    if (this.root) return this.root;
    const root = document.createElement('div');
    root.className = 'map-window';
    root.id = 'hud-map';
    root.innerHTML = `
      <button type="button" class="pane-close" title="Zavřít (M)">${CRAFT_ICONS.close}</button>
      <div class="pane-title"><span class="pane-title__gem"></span><span>Mapa</span><span class="pane-title__gem"></span></div>`;
    root.querySelector('.pane-close').addEventListener('click', () => this.close());
    const view = document.createElement('div');
    view.className = 'map-view';
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'map-canvas';
    this.ctx = this.canvas.getContext('2d');
    this.label = document.createElement('div');
    this.label.className = 'map-label';
    view.appendChild(this.canvas);
    view.appendChild(this.label);
    const hint = document.createElement('div');
    hint.className = 'map-hint';
    hint.textContent = 'Kolečko: přiblížit · Tažení: posunout · Pravé tlačítko: dát nebo sebrat křížek';
    root.append(view, hint);
    (document.getElementById('hud-layer') || document.body).appendChild(root);
    this.root = root;
    this.loadArt();
    this.bindInput();
    new ResizeObserver(() => this.requestDraw()).observe(view);
    return root;
  }

  loadArt() {
    for (const [key, file] of Object.entries(ART_FILES)) this.loadImage(file, (image) => { this.art[key] = image; });
  }

  loadImage(file, store) {
    const image = new Image();
    image.onload = () => {
      store(image);
      this.requestDraw();
    };
    image.src = `${ASSET_DIRS.mapArt}${file}`;
  }

  buildingIcon(file) {
    if (!file) return null;
    if (!(file in this.buildingArt)) {
      this.buildingArt[file] = null;
      this.loadImage(file, (image) => { this.buildingArt[file] = image; });
    }
    return this.buildingArt[file];
  }

  bindInput() {
    const canvas = this.canvas;
    canvas.addEventListener('wheel', (evt) => {
      evt.preventDefault();
      evt.stopPropagation();
      const { x, y } = this.localPoint(evt);
      const before = this.toCell(x, y);
      const factor = evt.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP;
      this.scale = Math.min(SCALE_MAX, Math.max(SCALE_MIN, this.scale * factor));
      const after = this.toCell(x, y);
      this.centerCx += before.cx - after.cx;
      this.centerCz += before.cz - after.cz;
      this.requestDraw();
    }, { passive: false });
    canvas.addEventListener('mousedown', (evt) => {
      evt.preventDefault();
      if (evt.button !== 0) return;
      this.drag = { x: evt.clientX, y: evt.clientY, cx: this.centerCx, cz: this.centerCz };
    });
    window.addEventListener('mousemove', (evt) => {
      if (!this.drag) return;
      const zoom = this.zoomFactor();
      this.centerCx = this.drag.cx - (evt.clientX - this.drag.x) / zoom / this.scale;
      this.centerCz = this.drag.cz + (evt.clientY - this.drag.y) / zoom / this.scale;
      this.requestDraw();
    });
    window.addEventListener('mouseup', () => {
      if (!this.drag) return;
      this.drag = null;
    });
    canvas.addEventListener('mousemove', (evt) => {
      if (!this.drag) this.showHover(this.localPoint(evt));
    });
    canvas.addEventListener('mouseleave', () => this.showHover(null));
    canvas.addEventListener('contextmenu', (evt) => {
      evt.preventDefault();
      const { x, y } = this.localPoint(evt);
      const cell = this.toCell(x, y);
      if (this.onPinClick) this.onPinClick(cell.cx, cell.cz, HOVER_REACH_PX / this.scale);
    });
  }

  zoomFactor() {
    const width = this.canvas.clientWidth;
    return width ? this.canvas.getBoundingClientRect().width / width : 1;
  }

  localPoint(evt) {
    const rect = this.canvas.getBoundingClientRect();
    const zoom = this.zoomFactor();
    return { x: (evt.clientX - rect.left) / zoom, y: (evt.clientY - rect.top) / zoom };
  }

  viewSize() {
    return { w: this.canvas.clientWidth, h: this.canvas.clientHeight };
  }

  toCell(x, y) {
    const { w, h } = this.viewSize();
    return { cx: this.centerCx + (x - w / 2) / this.scale, cz: this.centerCz - (y - h / 2) / this.scale };
  }

  toScreen(cx, cz) {
    const { w, h } = this.viewSize();
    return { x: w / 2 + (cx - this.centerCx) * this.scale, y: h / 2 - (cz - this.centerCz) * this.scale };
  }

  setTerrain(grid, bounds) {
    const key = mapGridKey(grid, bounds);
    if (key === this.terrainKey && this.terrain) return;
    this.terrainKey = key;
    this.bounds = { ...bounds };
    this.cols = grid.width;
    this.rows = grid.height;
    this.terrain = paintMap(grid);
    this.buildSheet();
  }

  setFog(seen, width, height) {
    if (!width || !height) {
      this.mask = null;
      this.buildSheet();
      return;
    }
    const mask = document.createElement('canvas');
    mask.width = width;
    mask.height = height;
    const ctx = mask.getContext('2d');
    const image = ctx.createImageData(width, height);
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        const at = ((height - 1 - row) * width + col) * 4;
        image.data[at + 3] = seen[row * width + col] ? 255 : 0;
      }
    }
    ctx.putImageData(image, 0, 0);
    this.mask = mask;
    this.buildSheet();
  }

  buildSheet() {
    if (!this.terrain) {
      this.sheet = null;
      this.requestDraw();
      return;
    }
    const { width, height } = this.terrain;
    if (!this.sheet || this.sheet.width !== width || this.sheet.height !== height) {
      this.sheet = document.createElement('canvas');
      this.sheet.width = width;
      this.sheet.height = height;
    }
    const ctx = this.sheet.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    if (this.mask) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.terrain, 0, 0, width, height);
      ctx.filter = `blur(${EDGE_BLUR_PX}px)`;
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(this.mask, 0, 0, width, height);
      ctx.restore();
    }
    this.requestDraw();
  }

  setMarkers(markers) {
    this.markers = markers || [];
    this.requestDraw();
  }

  setPins(pins) {
    this.pins = pins || [];
    this.requestDraw();
  }

  setPlayer(cx, cz, facing) {
    this.player = { cx, cz, facing };
    this.requestDraw();
  }

  centerOn(cx, cz) {
    this.centerCx = cx;
    this.centerCz = cz;
    this.requestDraw();
  }

  requestDraw() {
    if (this.drawQueued || !this.open) return;
    this.drawQueued = true;
    requestAnimationFrame(() => {
      this.drawQueued = false;
      this.draw();
    });
  }

  draw() {
    if (!this.canvas || !this.open) return;
    const { w, h } = this.viewSize();
    const dpr = (window.devicePixelRatio || 1) * this.zoomFactor();
    const width = Math.max(1, Math.round(w * dpr));
    const height = Math.max(1, Math.round(h * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    if (this.art.paper) ctx.drawImage(this.art.paper, 0, 0, w, h);
    else {
      ctx.fillStyle = PAPER_FALLBACK;
      ctx.fillRect(0, 0, w, h);
    }
    if (this.sheet && this.bounds) this.drawWash(w, h, dpr);
    ctx.save();
    ctx.beginPath();
    ctx.rect(w * MAP_INSET, h * MAP_INSET, w * (1 - MAP_INSET * 2), h * (1 - MAP_INSET * 2));
    ctx.clip();
    for (const marker of this.markers) this.drawMarker(marker);
    for (const pin of this.pins) this.drawIcon(this.art.cross, pin.cx, pin.cz, CROSS_SIZE, false);
    if (this.player) this.drawPlayer(this.player);
    ctx.restore();
    if (this.art.frame) ctx.drawImage(this.art.frame, 0, 0, w, h);
  }

  drawWash(w, h, dpr) {
    const width = this.canvas.width;
    const height = this.canvas.height;
    if (!this.layer || this.layer.width !== width || this.layer.height !== height) {
      this.layer = document.createElement('canvas');
      this.layer.width = width;
      this.layer.height = height;
      this.fade = document.createElement('canvas');
      this.fade.width = width;
      this.fade.height = height;
      const fctx = this.fade.getContext('2d');
      fctx.filter = `blur(${Math.round(Math.min(width, height) * FADE_BLUR)}px)`;
      fctx.fillRect(width * FADE_INSET, height * FADE_INSET, width * (1 - FADE_INSET * 2), height * (1 - FADE_INSET * 2));
    }
    const lctx = this.layer.getContext('2d');
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, width, height);
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lctx.imageSmoothingEnabled = true;
    const corner = this.toScreen(this.bounds.minCx - 0.5, this.bounds.maxCz + 0.5);
    lctx.drawImage(this.sheet, corner.x, corner.y, this.cols * this.scale, this.rows * this.scale);
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = 'destination-in';
    lctx.drawImage(this.fade, 0, 0);
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = WASH_ALPHA;
    ctx.drawImage(this.layer, 0, 0);
    ctx.restore();
  }

  iconSize() {
    return Math.max(ICON_MIN, Math.min(ICON_MAX, this.scale * ICON_PER_CELL));
  }

  drawMarker(marker) {
    if (marker.kind === 'building') {
      const cells = Math.min(BUILDING_MAX_CELLS, Math.max(marker.width, marker.depth));
      const size = Math.max(ICON_MIN, cells * this.scale * BUILDING_OVERSIZE);
      this.drawIcon(this.buildingIcon(marker.icon), marker.cx, marker.cz, size, true);
      return;
    }
    if (marker.kind === 'quest') {
      this.drawGoal(marker);
      return;
    }
    if (marker.kind === 'heard') {
      this.drawHeard(marker);
      return;
    }
    this.drawIcon(this.art[marker.kind], marker.cx, marker.cz, this.iconSize(), true);
  }

  drawGoal(marker) {
    const { x, y } = this.toScreen(marker.cx, marker.cz);
    const radius = Math.max(GOAL_MIN_RADIUS, this.iconSize() * 0.55, (marker.reach || 0) * this.scale);
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = GOAL_INK;
    ctx.fillStyle = GOAL_INK;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawHeard(marker) {
    const { x, y } = this.toScreen(marker.cx, marker.cz);
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = HEARD_INK;
    ctx.font = `700 ${Math.round(this.iconSize())}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', x, y);
    ctx.restore();
  }

  drawIcon(image, cx, cz, size, inked) {
    if (!image) return;
    const { x, y } = this.toScreen(cx, cz);
    const ratio = image.width / image.height;
    const iw = ratio >= 1 ? size : size * ratio;
    const ih = ratio >= 1 ? size / ratio : size;
    const ctx = this.ctx;
    ctx.save();
    if (inked) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = ICON_ALPHA;
      ctx.filter = ICON_FILTER;
    }
    ctx.drawImage(image, x - iw / 2, y - ih / 2, iw, ih);
    ctx.restore();
  }

  drawPlayer(player) {
    const ctx = this.ctx;
    const { x, y } = this.toScreen(player.cx, player.cz);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(player.facing);
    ctx.fillStyle = '#7a2418';
    ctx.strokeStyle = '#f4e8cc';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  showHover(point) {
    if (!this.label) return;
    let found = null;
    if (point) {
      let best = HOVER_REACH_PX * HOVER_REACH_PX;
      const items = [...this.markers, ...this.pins.map((pin) => ({ ...pin, label: 'Tvůj křížek' }))];
      for (const item of items) {
        const at = this.toScreen(item.cx, item.cz);
        const inside = item.width && Math.abs(point.x - at.x) <= item.width * this.scale / 2 && Math.abs(point.y - at.y) <= item.depth * this.scale / 2;
        const dist = inside ? best - 1 : (at.x - point.x) ** 2 + (at.y - point.y) ** 2;
        if (dist <= best) {
          best = dist;
          found = { label: item.label, x: at.x, y: at.y - (item.width ? item.depth * this.scale / 2 : HOVER_REACH_PX / 2) };
        }
      }
    }
    this.label.classList.toggle('is-shown', Boolean(found));
    if (!found) return;
    this.label.textContent = found.label;
    this.label.style.left = `${found.x}px`;
    this.label.style.top = `${found.y - 6}px`;
  }

  show() {
    this.mount();
    this.open = true;
    this.root.classList.add('is-open');
    this.requestDraw();
  }

  close() {
    if (!this.root || !this.open) return;
    this.open = false;
    this.root.classList.remove('is-open');
    this.showHover(null);
    if (this.onClose) this.onClose();
  }
}
