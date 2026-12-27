// Průlet runovým kamenem přes celou obrazovku — světlo se rozlije od středu, kolem se míhají zelené paprsky a uprostřed žhne znak;
// na druhém konci se průlet od středu zase rozevře. Zakrývá přesun postavy. Čas i fáze řídí scéna.
import { RUNE_INK } from '../data/catalogs/runes.js';

const RAYS = 150;
const MAX_WIDTH = 1280;
const SIGN_SHARE = 0.34;

function eased(share) {
  const t = Math.max(0, Math.min(1, share));
  return t * t * (3 - 2 * t);
}

export default class RuneVeil {

  constructor() {
    this.canvas = null;
    this.sign = null;
    this.rays = [];
    this.time = 0;
  }

  mount() {
    if (this.canvas) return;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'rune-veil';
    this.sign = new window.Path2D(RUNE_INK.sign);
    document.getElementById('hud-layer').appendChild(this.canvas);
  }

  start() {
    this.mount();
    const share = Math.min(1, MAX_WIDTH / window.innerWidth);
    this.canvas.width = Math.round(window.innerWidth * share);
    this.canvas.height = Math.round(window.innerHeight * share);
    this.time = 0;
    this.rays = Array.from({ length: RAYS }, () => ({
      angle: Math.random() * Math.PI * 2, at: Math.random(), speed: 0.7 + Math.random() * 1.3, width: 0.6 + Math.random() * 2.2, pale: Math.random() < 0.3,
    }));
    this.canvas.classList.add('is-on');
  }

  hide() {
    if (this.canvas) this.canvas.classList.remove('is-on');
  }

  draw(seconds, closed, opened) {
    this.time += seconds;
    const { width, height } = this.canvas;
    const ctx = this.canvas.getContext('2d');
    const reach = Math.hypot(width, height) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, width, height);
    ctx.translate(width / 2, height / 2);
    this.paintSea(ctx, reach);
    this.paintRays(ctx, reach, seconds);
    this.paintSign(ctx, height * SIGN_SHARE);
    this.cut(ctx, reach, closed, opened);
  }

  paintSea(ctx, reach) {
    const sea = ctx.createRadialGradient(0, 0, 0, 0, 0, reach);
    sea.addColorStop(0, '#2c8577');
    sea.addColorStop(0.35, '#0e4039');
    sea.addColorStop(1, '#03110f');
    ctx.fillStyle = sea;
    ctx.fillRect(-reach, -reach, reach * 2, reach * 2);
  }

  paintRays(ctx, reach, seconds) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const ray of this.rays) {
      ray.at += ray.speed * seconds;
      if (ray.at > 1) ray.at -= 1;
      const from = reach * (0.12 + 0.95 * ray.at * ray.at);
      const to = from + reach * (0.04 + 0.32 * ray.at);
      const [x, y] = [Math.cos(ray.angle), Math.sin(ray.angle)];
      ctx.globalAlpha = Math.min(1, ray.at * 2.5) * 0.7;
      ctx.strokeStyle = ray.pale ? '#d6fff6' : RUNE_INK.color;
      ctx.lineWidth = ray.width * (0.5 + ray.at * 1.8);
      ctx.beginPath();
      ctx.moveTo(x * from, y * from);
      ctx.lineTo(x * to, y * to);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  paintSign(ctx, size) {
    const scale = (size / 24) * (0.8 + this.time * 0.22);
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-12, -12);
    ctx.lineJoin = 'round';
    ctx.shadowColor = RUNE_INK.color;
    ctx.shadowBlur = 40;
    ctx.strokeStyle = RUNE_INK.color;
    ctx.lineWidth = 1.5;
    ctx.stroke(this.sign);
    ctx.shadowBlur = 14;
    ctx.strokeStyle = '#eafffa';
    ctx.lineWidth = 0.6;
    ctx.stroke(this.sign);
    ctx.restore();
  }

  cut(ctx, reach, closed, opened) {
    const hole = (radius, inner, outer) => {
      const mask = ctx.createRadialGradient(0, 0, radius * 0.72, 0, 0, radius);
      mask.addColorStop(0, inner);
      mask.addColorStop(1, outer);
      ctx.fillStyle = mask;
      ctx.fillRect(-reach, -reach, reach * 2, reach * 2);
    };
    if (closed < 1) {
      ctx.globalCompositeOperation = 'destination-in';
      hole(Math.max(1, reach * 1.45 * eased(closed)), 'rgba(0, 0, 0, 1)', 'rgba(0, 0, 0, 0)');
    }
    if (opened <= 0) return;
    const radius = Math.max(1, reach * 1.45 * eased(opened));
    ctx.globalCompositeOperation = 'destination-out';
    hole(radius, 'rgba(0, 0, 0, 1)', 'rgba(0, 0, 0, 0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.7 * (1 - eased(opened));
    ctx.strokeStyle = RUNE_INK.color;
    ctx.lineWidth = reach * 0.008;
    ctx.shadowColor = RUNE_INK.color;
    ctx.shadowBlur = 45;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
}
