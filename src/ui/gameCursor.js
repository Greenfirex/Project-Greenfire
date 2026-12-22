// Vlastní fantasy kurzor podle toho, co jde udělat (útok, kácení, těžba, sebrání, řeč, prohledání, výroba);
// v Možnostech se dá vypnout.
const IMAGE_DIR = 'assets/ui/cursors/';
const CURSORS = {
  ui: { file: 'ui.png', hotspot: [0.23, 0.08], turn: 'rotate(45deg) scaleX(-1)' },
  attack: { file: 'attack.png', hotspot: [0.04, 0.01], turn: 'scaleX(-1)' },
  chop: { file: 'chop.png', hotspot: [0.02, 0.23], turn: 'scaleX(-1)' },
  mine: { file: 'mine.png', hotspot: [0.24, 0.02], turn: 'none' },
  grab: { file: 'grab.png', hotspot: [0.07, 0.03], turn: 'none' },
  talk: { file: 'talk.png', hotspot: [0.06, 0.08], turn: 'none' },
  inspect: { file: 'inspect.png', hotspot: [0.13, 0.13], turn: 'none' },
  craft: { file: 'craft.png', hotspot: [0.22, 0.12], turn: 'none' },
};
const SIZE = 26;

function isUiTarget(target) {
  return Boolean(target && target.closest && target.closest('#hud-layer, .options-panel'));
}

export default class GameCursor {

  constructor() {
    this.root = null;
    this.image = null;
    this.gameState = 'default';
    this.enabled = true;
    this.state = null;
    this.uiHover = false;
    this.pressed = false;
    this.visible = false;
    this.x = 0;
    this.y = 0;
    this.frame = 0;
    this.finePointer = typeof window !== 'undefined'
      && window.matchMedia
      && window.matchMedia('(pointer: fine)').matches;
    if (!this.finePointer) return;
    this.mount();
  }

  mount() {
    if (!document.body) return;
    const root = document.createElement('div');
    root.className = 'game-cursor';
    root.setAttribute('aria-hidden', 'true');
    root.style.width = `${SIZE}px`;
    root.style.height = `${SIZE}px`;
    root.innerHTML = '<img class="game-cursor__image" alt="" draggable="false" />';
    document.body.appendChild(root);
    this.root = root;
    this.image = root.querySelector('.game-cursor__image');
    this.charge = document.createElement('div');
    this.charge.className = 'bow-charge';
    this.charge.hidden = true;
    this.charge.innerHTML = '<div class="bow-charge__track"><div></div></div><span></span>';
    document.body.appendChild(this.charge);
    window.addEventListener('pointermove', this.onMove, { passive: true });
    window.addEventListener('pointerdown', this.onDown, { passive: true });
    window.addEventListener('pointerup', this.onUp, { passive: true });
    window.addEventListener('pointercancel', this.onUp, { passive: true });
    window.addEventListener('blur', this.onLeave);
    document.documentElement.addEventListener('pointerleave', this.onLeave);
    this.refresh();
  }

  setState(state) {
    if (state !== 'default' && !CURSORS[state]) return;
    if (this.gameState === state) return;
    this.gameState = state;
    this.refresh();
  }

  setBowCharge(share) {
    if (!this.charge) return;
    const percent = share == null || !this.visible || this.uiHover ? null : Math.floor(share * 100);
    if (this.chargePercent === percent) return;
    this.chargePercent = percent;
    this.charge.hidden = percent == null;
    if (percent == null) return;
    this.charge.classList.toggle('is-full', percent === 100);
    this.charge.firstElementChild.firstElementChild.style.transform = `scaleX(${share})`;
    this.charge.lastElementChild.textContent = `${percent} %`;
    this.schedule();
  }

  setEnabled(enabled) {
    const next = Boolean(enabled);
    if (this.enabled === next) return;
    this.enabled = next;
    this.refresh();
  }

  refresh() {
    if (!this.root) return;
    const state = this.enabled
      ? (this.uiHover || this.gameState === 'default' ? 'ui' : this.gameState)
      : 'default';
    const active = this.enabled && this.visible && state !== 'default';
    if (this.state !== state) {
      this.state = state;
      this.root.dataset.state = state;
      if (active) this.showImage(state);
      else this.image.removeAttribute('src');
    } else if (active && !this.image.getAttribute('src')) {
      this.showImage(state);
    }
    document.body.classList.toggle('has-custom-cursor', active);
    this.root.classList.toggle('is-visible', active);
    this.root.classList.toggle('is-pressed', this.pressed);
  }

  showImage(state) {
    this.image.src = IMAGE_DIR + CURSORS[state].file;
    this.image.style.transform = CURSORS[state].turn;
  }

  schedule() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.render();
    });
  }

  render() {
    if (!this.root) return;
    const hotspot = CURSORS[this.state] ? CURSORS[this.state].hotspot : [0.5, 0.5];
    const left = this.x - SIZE * hotspot[0];
    const top = this.y - SIZE * hotspot[1];
    this.root.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    if (!this.charge.hidden) {
      const x = Math.max(4, Math.min(this.x - 60, window.innerWidth - 124));
      const y = this.y < 48 ? this.y + SIZE + 6 : this.y - 42;
      this.charge.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
  }

  onMove = (event) => {
    if (event.pointerType === 'touch') return;
    this.x = event.clientX;
    this.y = event.clientY;
    const uiHover = isUiTarget(document.elementFromPoint(this.x, this.y));
    if (uiHover !== this.uiHover) {
      this.uiHover = uiHover;
      this.refresh();
    }
    this.visible = true;
    this.refresh();
    this.schedule();
  };

  onDown = (event) => {
    if (event.pointerType === 'touch') return;
    this.x = event.clientX;
    this.y = event.clientY;
    this.uiHover = isUiTarget(document.elementFromPoint(this.x, this.y));
    this.pressed = true;
    this.visible = true;
    this.refresh();
    this.schedule();
  };

  onUp = (event) => {
    if (event.pointerType === 'touch') return;
    this.pressed = false;
    this.refresh();
  };

  onLeave = () => {
    this.visible = false;
    this.pressed = false;
    this.refresh();
  };

  destroy() {
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerdown', this.onDown);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
    window.removeEventListener('blur', this.onLeave);
    document.documentElement.removeEventListener('pointerleave', this.onLeave);
    document.body.classList.remove('has-custom-cursor');
    if (this.root) this.root.remove();
    this.charge?.remove();
    this.root = null;
  }
}
