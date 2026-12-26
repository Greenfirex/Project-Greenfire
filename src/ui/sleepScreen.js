// Výhled během spánku — malovaná džungle a moře, nad nimi se otáčí nebe s měsícem, sluncem a hvězdami a dole běží hodiny.
// Celé nebe se točí kolem jednoho středu pod obzorem, proto měsíc jde stejně rychle jako hvězdy kolem něj.
// Noc, svítání a den jsou tři obrazy téhož místa, které se prolínají podle času. Kdy se ukáže a kolik je hodin,
// říká scéna; dokud je vidět, nepustí kliknutí do hry.
import { ASSET_DIRS } from '../data/catalogs/assetPaths.js';
import { clockText } from '../utils/clockText.js';
import { lowInSky, skyBody, skyLight } from '../utils/skyClock.js';

const SCENE_RATIO = 9 / 16;
const EVENING_GLOW = 0.65;
const SKY = { x: 0.63, y: 0.58, radius: 0.48, sweep: 122 };
const STARS = 2600;
const STAR_REACH = 0.87;
const TWINKLE = 9;
const RAD = Math.PI / 180;

function makeStars() {
  let seed = 7;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: STARS }, () => {
    const bright = next() ** 5;
    return { radius: Math.sqrt(next()) * STAR_REACH, angle: next() * Math.PI * 2, size: 0.55 + bright * 1.1, light: 0.3 + 0.2 * next() + 0.5 * bright, phase: next() * Math.PI * 2 };
  });
}

const VIEWS = ['night', 'dawn', 'day']
  .map((name) => `<div class="sleep-screen__view is-${name}" style="background-image:url('${ASSET_DIRS.sleep}${name}.jpg')"></div>`)
  .join('');

export default class SleepScreen {

  constructor() {
    this.root = null;
  }

  mount() {
    if (this.root) return;
    const mask = `url('${ASSET_DIRS.sleep}land.png')`;
    const root = document.createElement('div');
    root.className = 'sleep-screen';
    root.innerHTML = `
      <div class="sleep-screen__scene">
        ${VIEWS}
        <canvas class="sleep-screen__stars"></canvas>
        <div class="sleep-screen__body sky-body"></div>
        <div class="sleep-screen__land">${VIEWS}</div>
      </div>
      <div class="sleep-screen__clock"><span>Spíš</span><b></b></div>`;
    const land = root.querySelector('.sleep-screen__land');
    land.style.maskImage = mask;
    document.getElementById('hud-layer').appendChild(root);
    this.root = root;
    this.sceneEl = root.querySelector('.sleep-screen__scene');
    this.starsEl = root.querySelector('.sleep-screen__stars');
    this.stars = makeStars();
    this.bodyEl = root.querySelector('.sleep-screen__body');
    this.clockEl = root.querySelector('.sleep-screen__clock b');
  }

  show(day, time) {
    this.mount();
    this.day = day;
    this.starsEl.width = this.sceneEl.clientWidth;
    this.starsEl.height = this.sceneEl.clientHeight;
    this.setTime(time);
    this.root.classList.add('is-open');
  }

  setTime(time) {
    const text = clockText(time);
    if (this.clockEl.textContent !== text) this.clockEl.textContent = text;
    const light = skyLight(time, this.day);
    this.root.style.setProperty('--dawn', (light.dawn * (light.evening ? EVENING_GLOW : 1)).toFixed(3));
    this.root.style.setProperty('--day', light.day.toFixed(3));
    const { sun, progress } = skyBody(time, this.day);
    this.bodyEl.classList.toggle('is-sun', sun);
    const angle = (progress - 0.5) * SKY.sweep;
    const x = SKY.x + Math.sin(angle * RAD) * SKY.radius;
    const y = (SKY.y - Math.cos(angle * RAD) * SKY.radius) / SCENE_RATIO;
    this.bodyEl.style.left = `${(x * 100).toFixed(3)}%`;
    this.bodyEl.style.top = `${(y * 100).toFixed(3)}%`;
    this.bodyEl.style.setProperty('--turn', `${angle.toFixed(2)}deg`);
    this.bodyEl.style.setProperty('--low', lowInSky(progress));
    this.drawStars(((time + 0.5) % 1) * SKY.sweep * 2 * RAD, 1 - light.dawn);
  }

  drawStars(turn, shown) {
    const { width, height } = this.starsEl;
    const pen = this.starsEl.getContext('2d');
    pen.clearRect(0, 0, width, height);
    if (shown <= 0) return;
    pen.fillStyle = '#e8edff';
    const unit = Math.max(1, width / 1440);
    for (const star of this.stars) {
      const x = (SKY.x + Math.sin(star.angle + turn) * star.radius) * width;
      const y = (SKY.y - Math.cos(star.angle + turn) * star.radius) * width;
      if (x < 0 || x > width || y < 0 || y > height) continue;
      pen.globalAlpha = shown * star.light * (0.8 + 0.2 * Math.sin(star.phase + turn * TWINKLE));
      pen.beginPath();
      pen.arc(x, y, star.size * unit, 0, Math.PI * 2);
      pen.fill();
    }
  }

  hide() {
    if (this.root) this.root.classList.remove('is-open');
  }
}
