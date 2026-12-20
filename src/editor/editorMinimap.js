// Minimapa editoru — celý ostrov shora v okénku vlevo, světlý rámeček ukazuje, kam se dívá kamera, červená tečka hráče.
// Klik nebo tažení po mapě přenese pohled; sama nic nemění, jen editoru hlásí, kam skočit.
import { makeDraggable } from '../ui/draggable.js';
import { paintMap, mapGridKey, PAINT_SCALE } from '../ui/mapPainter.js';

const LONG_SIDE_PX = 240;
const SAMPLES_PER_PX = 5;
const VIEW_FILL = 'rgba(255, 244, 214, 0.2)';
const VIEW_LINE = 'rgba(255, 244, 214, 0.95)';
const VIEW_LINE_PX = 1.5;
const PLAYER_FILL = '#d8402a';
const PLAYER_LINE = '#fff4d6';
const PLAYER_RADIUS_PX = 3.5;

export default class EditorMinimap {

  constructor() {
    this.root = null;
    this.canvas = null;
    this.ctx = null;
    this.base = null;
    this.key = '';
    this.bounds = null;
    this.cols = 0;
    this.rows = 0;
    this.view = null;
    this.player = null;
    this.drawnKey = '';
    this.stale = true;
    this.dragging = false;
    this.onJump = null;
  }

  get open() {
    return Boolean(this.root && this.root.classList.contains('is-open'));
  }

  mount() {
    if (this.root) return this.root;
    const root = document.createElement('div');
    root.className = 'editor-minimap';
    root.innerHTML = `
      <div class="area-panel__head">
        <span class="area-panel__title">Ostrov</span>
      </div>
      <canvas class="editor-minimap__map"></canvas>
      <div class="editor-minimap__hint">Klik nebo tažení přenese pohled</div>
    `;
    document.body.appendChild(root);
    this.root = root;
    this.canvas = root.querySelector('.editor-minimap__map');
    this.ctx = this.canvas.getContext('2d');
    makeDraggable(root, root.querySelector('.area-panel__head'));
    this.bindInput();
    return root;
  }

  bindInput() {
    const canvas = this.canvas;
    canvas.addEventListener('pointerdown', (evt) => {
      if (evt.button !== 0) return;
      evt.preventDefault();
      evt.stopPropagation();
      canvas.setPointerCapture(evt.pointerId);
      this.dragging = true;
      this.jumpTo(evt);
    });
    canvas.addEventListener('pointermove', (evt) => {
      if (this.dragging) this.jumpTo(evt);
    });
    const stop = (evt) => {
      this.dragging = false;
      if (canvas.hasPointerCapture(evt.pointerId)) canvas.releasePointerCapture(evt.pointerId);
    };
    canvas.addEventListener('pointerup', stop);
    canvas.addEventListener('pointercancel', stop);
    canvas.addEventListener('contextmenu', (evt) => evt.preventDefault());
  }

  jumpTo(evt) {
    if (!this.bounds || !this.onJump) return;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const u = Math.min(1, Math.max(0, (evt.clientX - rect.left) / rect.width));
    const v = Math.min(1, Math.max(0, (evt.clientY - rect.top) / rect.height));
    this.onJump(this.bounds.minCx - 0.5 + u * this.cols, this.bounds.maxCz + 0.5 - v * this.rows);
  }

  show() {
    this.mount();
    this.root.classList.add('is-open');
    this.markStale();
  }

  hide() {
    if (!this.root) return;
    this.root.classList.remove('is-open');
    this.dragging = false;
  }

  markStale() {
    this.stale = true;
  }

  setTerrain(grid, bounds) {
    this.stale = false;
    const key = mapGridKey(grid, bounds);
    if (key === this.key && this.base) return;
    this.key = key;
    this.bounds = { ...bounds };
    this.cols = grid.width;
    this.rows = grid.height;
    const perCell = LONG_SIDE_PX / Math.max(this.cols, this.rows);
    const cssWidth = Math.round(this.cols * perCell);
    const cssHeight = Math.round(this.rows * perCell);
    const ratio = window.devicePixelRatio || 1;
    this.canvas.style.width = `${cssWidth}px`;
    this.canvas.style.height = `${cssHeight}px`;
    this.canvas.width = Math.round(cssWidth * ratio);
    this.canvas.height = Math.round(cssHeight * ratio);
    const scale = Math.min(PAINT_SCALE, Math.ceil(SAMPLES_PER_PX * perCell * ratio));
    const painted = paintMap(grid, scale);
    const base = document.createElement('canvas');
    base.width = this.canvas.width;
    base.height = this.canvas.height;
    const ctx = base.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(painted, 0, 0, base.width, base.height);
    this.base = base;
    this.drawnKey = '';
    this.draw();
  }

  setView(corners, player) {
    this.view = corners;
    this.player = player;
    const marks = [...(corners || []), ...(player ? [player] : [])];
    const drawKey = marks.map((point) => `${point.cx.toFixed(2)},${point.cz.toFixed(2)}`).join(';');
    if (drawKey === this.drawnKey) return;
    this.drawnKey = drawKey;
    this.draw();
  }

  toPixel(cx, cz) {
    return {
      x: (cx - this.bounds.minCx + 0.5) * (this.canvas.width / this.cols),
      y: (this.bounds.maxCz - cz + 0.5) * (this.canvas.height / this.rows),
    };
  }

  draw() {
    const { ctx, canvas } = this;
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!this.base || !this.bounds) return;
    ctx.drawImage(this.base, 0, 0);
    const ratio = window.devicePixelRatio || 1;
    if (this.view && this.view.length) {
      ctx.beginPath();
      this.view.forEach((corner, i) => {
        const { x, y } = this.toPixel(corner.cx, corner.cz);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      });
      ctx.closePath();
      ctx.fillStyle = VIEW_FILL;
      ctx.fill();
      ctx.lineWidth = VIEW_LINE_PX * ratio;
      ctx.strokeStyle = VIEW_LINE;
      ctx.stroke();
    }
    if (this.player) {
      const { x, y } = this.toPixel(this.player.cx, this.player.cz);
      ctx.beginPath();
      ctx.arc(x, y, PLAYER_RADIUS_PX * ratio, 0, Math.PI * 2);
      ctx.fillStyle = PLAYER_FILL;
      ctx.fill();
      ctx.lineWidth = ratio;
      ctx.strokeStyle = PLAYER_LINE;
      ctx.stroke();
    }
  }
}
