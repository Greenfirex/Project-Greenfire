// Značky rybaření přímo u vody — kroužek pod kurzorem (dá se tam nahodit?), vykřičník při záběru a u zdolávané ryby oblouk
// s napětím vlasce, zbývajícími silami ryby (zelená linka) a šipkami, kam vést myš. Začátečníkovi ukáže nad lištou nápovědu.
// Sám nic nepočítá, jen kreslí, co mu scéna pošle.
import { dockArea } from './dock.js';

const TICKS = 10;
const DANGER_TICK = 8;
const FROM = Math.PI * 1.15;
const SWEEP = Math.PI * 0.7;
const COLD = [228, 226, 205];
const WARM = [236, 201, 130];
const HOT = [224, 80, 62];
const WARM_AT = 0.55;
const HOT_AT = 0.85;

function arcPoint(radius, share) {
  const angle = FROM + SWEEP * share;
  return `${(Math.cos(angle) * radius).toFixed(2)} ${(Math.sin(angle) * radius).toFixed(2)}`;
}

function arcPath(radius) {
  return `M${arcPoint(radius, 0)}A${radius} ${radius} 0 0 1 ${arcPoint(radius, 1)}`;
}

function heat(tension) {
  const [from, to, share] = tension < WARM_AT
    ? [COLD, WARM, tension / WARM_AT]
    : [WARM, HOT, Math.min(1, (tension - WARM_AT) / (HOT_AT - WARM_AT))];
  return `rgb(${from.map((value, i) => Math.round(value + (to[i] - value) * share)).join(',')})`;
}

function marksSvg() {
  const ticks = Array.from({ length: TICKS + 1 }, (_, i) => (
    `<path class="hud-fishing__tick${i >= DANGER_TICK ? ' is-danger' : ''}" d="M${arcPoint(38.5, i / TICKS)}L${arcPoint(41.5, i / TICKS)}"/>`
  )).join('');
  const arrows = [0, 1, 2].map((i) => `<path d="M${50 + i * 9} -6l5 6l-5 6"/>`).join('');
  return `<svg viewBox="-80 -80 160 160" aria-hidden="true">
    <g class="hud-fishing__arc"><path class="hud-fishing__back" d="${arcPath(34)}"/><path class="hud-fishing__edge" d="${arcPath(38.5)}"/>${ticks}
    <path class="hud-fishing__tension" pathLength="100" d="${arcPath(34)}"/><path class="hud-fishing__stamina" pathLength="100" d="${arcPath(28)}"/></g>
    <g class="hud-fishing__arrows">${arrows}</g></svg>`;
}

export default class FishingPanel {
  constructor() {
    this.root = null;
    this.hintText = null;
    this.spot = '';
  }

  mount() {
    if (this.root) return;
    const root = document.createElement('div');
    root.className = 'hud-fishing';
    root.innerHTML = `<div class="hud-fishing__aim"></div><div class="hud-fishing__bite"><span>!</span></div><div class="hud-fishing__fight">${marksSvg()}</div>`;
    document.getElementById('hud-layer').appendChild(root);
    this.root = root;
    [this.aim, this.bite, this.fight] = root.children;
    this.tension = root.querySelector('.hud-fishing__tension');
    this.stamina = root.querySelector('.hud-fishing__stamina');
    this.arrows = root.querySelector('.hud-fishing__arrows');
    this.hint = document.createElement('div');
    this.hint.className = 'hud-fishing-hint';
    dockArea('center').appendChild(this.hint);
  }

  update({ aim = null, bite = null, fight = null, hint = null }) {
    if (!this.root && !aim && !bite && !fight && !hint) return;
    this.mount();
    this.place(this.aim, aim);
    this.place(this.bite, bite);
    this.place(this.fight, fight);
    if (aim && aim.spot !== this.spot) {
      this.spot = aim.spot;
      this.aim.className = `hud-fishing__aim is-shown is-${aim.spot}`;
    }
    if (fight) this.drawFight(fight);
    this.setHint(hint);
  }

  place(element, at) {
    element.classList.toggle('is-shown', Boolean(at));
    if (at) element.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
  }

  drawFight({ tension, stamina, arrows, led }) {
    this.tension.style.stroke = heat(tension);
    this.tension.style.strokeDasharray = `${Math.max(1, tension * 100).toFixed(1)} 200`;
    this.stamina.style.strokeDasharray = `${(stamina * 100).toFixed(1)} 200`;
    this.arrows.classList.toggle('is-shown', arrows !== null);
    this.arrows.classList.toggle('is-led', led);
    if (arrows !== null) this.arrows.setAttribute('transform', `rotate(${(arrows * 180 / Math.PI).toFixed(1)})`);
  }

  setHint(text) {
    if (text === this.hintText) return;
    this.hintText = text;
    if (text) this.hint.innerHTML = text;
    this.hint.classList.toggle('is-shown', Boolean(text));
  }

  hide() {
    this.update({});
  }
}
