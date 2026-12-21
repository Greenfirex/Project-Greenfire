// Bublina nad hlavou hráčovy postavy — věta postavy a pod ní případně rada s klávesami. Vždy jen jedna, po chvíli zmizí sama.
// Sama nic nepočítá; dostane obrazovou pozici nad hlavou, nebo pokyn se schovat.
const BASE_MS = 2600;
const PER_CHAR_MS = 55;
const TIP_MS = 2000;
const MAX_MS = 9000;
const FADE_MS = 260;

export default class SpeechBubble {

  constructor() {
    this.root = null;
    this.textEl = null;
    this.tipEl = null;
    this.until = 0;
    this.visible = false;
    this.fadeTimer = 0;
  }

  mount() {
    if (this.root) return this.root;
    const root = document.createElement('div');
    root.className = 'hud-bubble';
    root.innerHTML = '<div class="hud-bubble__body"><div class="hud-bubble__text"></div><div class="hud-bubble__tip"></div></div>';
    root.style.display = 'none';
    document.getElementById('hud-layer').appendChild(root);
    this.textEl = root.querySelector('.hud-bubble__text');
    this.tipEl = root.querySelector('.hud-bubble__tip');
    this.root = root;
    return root;
  }

  say(text, tip = null) {
    if (!text) return;
    this.mount();
    clearTimeout(this.fadeTimer);
    this.textEl.textContent = text;
    this.tipEl.replaceChildren();
    for (const [key, action] of tip || []) {
      const part = document.createElement('span');
      part.className = 'hud-bubble__step';
      const kbd = document.createElement('kbd');
      kbd.textContent = key;
      part.append(kbd, ` ${action}`);
      this.tipEl.appendChild(part);
    }
    this.tipEl.hidden = !this.tipEl.childElementCount;
    const ms = BASE_MS + text.length * PER_CHAR_MS + (this.tipEl.hidden ? 0 : TIP_MS);
    this.until = performance.now() + Math.min(MAX_MS, ms);
    this.root.classList.remove('is-on');
    void this.root.offsetWidth;
    this.root.classList.add('is-on');
  }

  speaking() {
    return this.until > performance.now();
  }

  update(view) {
    if (!this.root) return;
    const show = this.speaking() && Boolean(view) && Number.isFinite(view.x) && Number.isFinite(view.y);
    if (show) {
      this.root.style.transform = `translate(${view.x}px, ${view.y - (view.lift || 0)}px)`;
      if (!this.visible) {
        clearTimeout(this.fadeTimer);
        this.root.style.display = '';
        this.visible = true;
      }
      return;
    }
    if (!this.visible) return;
    this.visible = false;
    if (this.speaking()) {
      this.root.style.display = 'none';
      return;
    }
    this.root.classList.remove('is-on');
    this.fadeTimer = setTimeout(() => {
      if (!this.visible) this.root.style.display = 'none';
    }, FADE_MS);
  }

  clear() {
    this.until = 0;
    if (this.root) this.update(null);
  }
}
