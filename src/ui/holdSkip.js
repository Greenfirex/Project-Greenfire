// Přeskočení podržením — dokud hráč drží levé tlačítko, plní se kolem kurzoru zlatý kroužek; plný kroužek zavolá onDone.
// Krátké kliknutí nebo klávesa jen ukáže nápovědu. Do hry nezasahuje; čas mu předává scéna.
import { ringSvg, setRingProgress } from './progressRing.js';

const HOLD_SECONDS = 1.2;
const DRAIN_SECONDS = 0.3;
const HINT_SECONDS = 2.5;

export default class HoldSkip {

  constructor() {
    this.root = null;
    this.active = false;
    this.held = false;
    this.progress = 0;
    this.hintLeft = 0;
    this.pointer = null;
    this.onDone = null;
  }

  mount() {
    if (this.root) return;
    const root = document.createElement('div');
    root.className = 'hold-skip';
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = `<div class="hold-skip__ring">${ringSvg()}</div>`
      + '<div class="hold-skip__hint"><span class="mouse-hint__icon mouse-hint__icon--left"></span><span>Podržením přeskočíš</span></div>';
    document.body.appendChild(root);
    this.root = root;
  }

  start(onDone) {
    this.onDone = onDone;
    if (this.active) return;
    this.mount();
    this.active = true;
    window.addEventListener('pointermove', this.onMove, { capture: true, passive: true });
    window.addEventListener('pointerdown', this.onDown, { capture: true, passive: true });
    window.addEventListener('pointerup', this.onUp, { capture: true, passive: true });
    window.addEventListener('pointercancel', this.onRelease, { capture: true, passive: true });
    window.addEventListener('blur', this.onRelease);
  }

  stop() {
    if (!this.active) return;
    this.active = false;
    this.held = false;
    this.progress = 0;
    this.hintLeft = 0;
    this.onDone = null;
    this.render();
    window.removeEventListener('pointermove', this.onMove, { capture: true });
    window.removeEventListener('pointerdown', this.onDown, { capture: true });
    window.removeEventListener('pointerup', this.onUp, { capture: true });
    window.removeEventListener('pointercancel', this.onRelease, { capture: true });
    window.removeEventListener('blur', this.onRelease);
  }

  hint() {
    this.hintLeft = HINT_SECONDS;
  }

  update(dt) {
    if (!this.active) return;
    this.hintLeft = Math.max(0, this.hintLeft - dt);
    this.progress = Math.max(0, Math.min(1, this.progress + (this.held ? dt / HOLD_SECONDS : -dt / DRAIN_SECONDS)));
    const done = this.held && this.progress >= 1;
    if (done) {
      this.held = false;
      this.progress = 0;
      this.hintLeft = 0;
    }
    this.render();
    if (done) this.onDone();
  }

  render() {
    const { x, y } = this.pointer || { x: window.innerWidth / 2, y: window.innerHeight * 0.8 };
    this.root.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    this.root.classList.toggle('is-filling', this.progress > 0);
    this.root.classList.toggle('is-hinting', this.held || this.hintLeft > 0);
    setRingProgress(this.root, this.progress);
  }

  onMove = (evt) => {
    this.pointer = { x: evt.clientX, y: evt.clientY };
  };

  onDown = (evt) => {
    this.onMove(evt);
    if (evt.button !== 0) return;
    this.held = true;
    this.hint();
  };

  onUp = (evt) => {
    if (evt.button === 0) this.held = false;
  };

  onRelease = () => {
    this.held = false;
  };
}
