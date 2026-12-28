// Visací zámek zblízka — okno páčení vedle postavy: truhla, zámek s otočným mosazným středem a paklíč, který míří za myší.
// Podržené levé tlačítko zámkem otáčí. Sám nic nepočítá, jen kreslí stav zámku a hlásí, kam hráč míří a kdy drží.
import { ASSET_DIRS } from '../data/catalogs/assetPaths.js';

const ART = ASSET_DIRS.lockpick;
const SHAKE = { px: 3, deg: 1.6 };
const BEND_DEG = 7;
const SPARKS = { slip: 14, break: 22, open: 30 };
const SPARK_REACH = [40, 170];

export default class LockpickPanel {

  constructor() {
    this.root = null;
    this.open = false;
    this.onAim = null;
    this.onPress = null;
    this.onRelease = null;
    this.onLeave = null;
  }

  mount() {
    if (this.root) return;
    const root = document.createElement('div');
    root.className = 'lockpick';
    root.innerHTML = `
      <div class="lockpick__view">
        <div class="lockpick__stage">
          <div class="lockpick__frame"><img class="lockpick__chest" src="${ART}chest.webp" alt="" draggable="false"><div class="lockpick__title"></div></div>
          <div class="lockpick__lock">
            <img class="lockpick__body" alt="" draggable="false">
            <img class="lockpick__body lockpick__body--open" alt="" draggable="false">
            <img class="lockpick__disc" src="${ART}disc.webp" alt="" draggable="false">
            <div class="lockpick__arm"><img class="lockpick__pick" src="${ART}pick.webp" alt="" draggable="false"></div>
            <div class="lockpick__sparks"></div>
          </div>
          <img class="lockpick__ring" src="${ART}ring.webp" alt="" draggable="false">
        </div>
        <div class="lockpick__picks"><span class="lockpick__count"></span><span class="lockpick__marks" title="Kolik paklíč ještě vydrží"></span></div>
        <div class="lockpick__hint">Natoč paklíč myší a <b>drž levé tlačítko</b>. Každý špatný pokus ho ohne, tak <b>pusť hned</b>, jak se zadrhne.</div>
        <button type="button" class="confirm-card__btn">Nechat být</button>
      </div>`;
    document.getElementById('hud-layer').appendChild(root);
    this.root = root;
    const find = (name) => root.querySelector(`.lockpick__${name}`);
    this.titleEl = find('title');
    this.lockEl = find('lock');
    [this.closedEl, this.openEl] = root.querySelectorAll('.lockpick__body');
    this.discEl = find('disc');
    this.armEl = find('arm');
    this.pickEl = find('pick');
    this.sparksEl = find('sparks');
    this.countEl = find('count');
    this.marksEl = find('marks');
    this.leaveEl = root.querySelector('button');
    this.leaveEl.addEventListener('click', () => this.onLeave());
    root.addEventListener('pointermove', (evt) => this.follow(evt));
    root.addEventListener('pointerdown', (evt) => {
      if (evt.button !== 0 || evt.target === this.leaveEl) return;
      this.follow(evt);
      this.onPress();
    });
    root.addEventListener('contextmenu', (evt) => evt.preventDefault());
    window.addEventListener('pointerup', (evt) => {
      if (this.open && evt.button === 0) this.onRelease();
    });
    window.addEventListener('blur', () => {
      if (this.open) this.onRelease();
    });
  }

  show(lockKey, title) {
    this.mount();
    this.titleEl.textContent = title;
    this.closedEl.src = `${ART}${lockKey}.webp`;
    this.openEl.src = `${ART}${lockKey}_open.webp`;
    this.sparksEl.replaceChildren();
    this.marks = '';
    this.open = true;
    this.root.classList.remove('is-broken', 'is-unlocked');
    this.root.classList.add('is-open');
  }

  hide() {
    if (!this.open) return;
    this.open = false;
    this.root.classList.remove('is-open');
  }

  follow(evt) {
    if (!this.open) return;
    const { left, top, width, height } = this.discEl.getBoundingClientRect();
    this.onAim((Math.atan2(evt.clientX - left - width / 2, evt.clientY - top - height / 2) * 180) / Math.PI);
  }

  update({ angle, turn, strain, bend, mistakes, broken, open }, picks) {
    if (!this.open) return;
    this.root.classList.toggle('is-broken', broken);
    this.root.classList.toggle('is-unlocked', open);
    const jolt = () => (Math.random() * 2 - 1) * strain;
    this.lockEl.style.transform = strain > 0 ? `translate(${(jolt() * SHAKE.px).toFixed(1)}px, ${(jolt() * SHAKE.px).toFixed(1)}px)` : '';
    this.discEl.style.transform = `rotate(${(turn * 90).toFixed(1)}deg)`;
    this.armEl.style.transform = `rotate(${(90 - angle + jolt() * SHAKE.deg).toFixed(1)}deg)`;
    if (!broken) this.pickEl.style.transform = `skewY(${((bend / mistakes + strain * 0.4) * BEND_DEG).toFixed(1)}deg)`;
    const marks = `${bend}/${mistakes}/${picks}`;
    if (marks === this.marks) return;
    this.marks = marks;
    this.countEl.textContent = `Paklíče: ${picks}`;
    this.marksEl.innerHTML = Array.from({ length: mistakes }, (_, i) => `<i style="--left: ${Math.max(0, Math.min(1, mistakes - bend - i)) * 100}%"></i>`).join('');
  }

  burst(type) {
    if (!this.open) return;
    for (let i = 0; i < SPARKS[type]; i += 1) {
      const spark = document.createElement('i');
      const way = Math.random() * Math.PI * 2;
      const reach = SPARK_REACH[0] + Math.random() * (SPARK_REACH[1] - SPARK_REACH[0]);
      const [x, y] = [Math.cos(way) * reach, Math.sin(way) * reach];
      this.sparksEl.appendChild(spark);
      spark.animate([
        { transform: 'translate(0, 0) scale(1.4)', opacity: 1 },
        { transform: `translate(${x}px, ${y - 30}px) scale(1)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${x * 1.3}px, ${y + 60}px) scale(0.3)`, opacity: 0 },
      ], { duration: 350 + Math.random() * 450, easing: 'ease-out' }).onfinish = () => spark.remove();
    }
  }
}
