// Herní popisek místo obyčejného popisku prohlížeče — u tlačítek, filtrů, ikon a všeho, co má krátké vysvětlení.
// Sám převezme každý popisek v okně (i ten, který vznikne nebo se změní později) a ukáže ho ve stylu herních tooltipů.
// Živý popisek (describe) si text bere od scény a mění se, dokud na něm myš stojí. U víceřádkového je první řádek nadpis.
const DELAY = 350;
const GAP = 8;
const EDGE = 8;

export default class TitleTips {

  constructor() {
    this.root = null;
    this.anchor = null;
    this.timer = 0;
    this.observer = null;
    this.live = new Map();
    this.shown = '';
  }

  mount() {
    if (this.root) return this.root;
    const root = document.createElement('div');
    root.className = 'title-tip';
    root.setAttribute('role', 'tooltip');
    document.body.appendChild(root);
    this.root = root;
    this.adoptAll(document.body);
    this.observer = new MutationObserver((records) => this.onMutations(records));
    this.observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });
    document.addEventListener('pointerover', (evt) => this.onOver(evt.target), true);
    document.addEventListener('pointerout', (evt) => {
      if (!evt.relatedTarget) this.hide();
    }, true);
    document.addEventListener('pointerdown', () => this.hide(), true);
    document.addEventListener('wheel', () => this.hide(), { capture: true, passive: true });
    window.addEventListener('blur', () => this.hide());
    return root;
  }

  describe(node, text) {
    this.live.set(node, text);
    node.dataset.tip = '';
  }

  textOf(anchor) {
    const live = this.live.get(anchor);
    return live ? live() : anchor.dataset.tip;
  }

  refresh() {
    if (!this.anchor || !this.live.has(this.anchor) || !this.root.classList.contains('is-shown')) return;
    if (this.textOf(this.anchor) !== this.shown) this.render();
  }

  onMutations(records) {
    for (const record of records) {
      if (record.type === 'attributes') {
        this.adopt(record.target);
        continue;
      }
      for (const node of record.addedNodes) {
        if (node.nodeType === 1) this.adoptAll(node);
      }
    }
    if (this.anchor && !this.anchor.isConnected) this.hide();
  }

  adoptAll(node) {
    if (node.hasAttribute('title')) this.adopt(node);
    for (const child of node.querySelectorAll('[title]')) this.adopt(child);
  }

  adopt(node) {
    if (!node.hasAttribute || !node.hasAttribute('title')) return;
    const text = node.getAttribute('title');
    node.removeAttribute('title');
    if (text) node.dataset.tip = text;
    else delete node.dataset.tip;
    if (text && !node.hasAttribute('aria-label') && !node.textContent.trim()) node.setAttribute('aria-label', text);
    if (node === this.anchor) {
      if (text) this.render();
      else this.hide();
    }
  }

  onOver(target) {
    const anchor = target && target.closest ? target.closest('[data-tip]') : null;
    if (anchor === this.anchor) return;
    this.hide();
    if (!anchor) return;
    this.anchor = anchor;
    this.timer = setTimeout(() => this.render(), DELAY);
  }

  render() {
    clearTimeout(this.timer);
    const anchor = this.anchor;
    const text = anchor && anchor.isConnected ? this.textOf(anchor) : '';
    if (!text) {
      this.hide();
      return;
    }
    this.shown = text;
    const [head, ...rest] = text.split('\n');
    if (rest.length) {
      const title = document.createElement('strong');
      title.textContent = head;
      this.root.replaceChildren(title, `\n${rest.join('\n')}`);
    } else this.root.textContent = text;
    this.root.classList.add('is-shown');
    this.place(anchor);
  }

  place(anchor) {
    const box = anchor.getBoundingClientRect();
    const width = this.root.offsetWidth;
    const height = this.root.offsetHeight;
    const x = Math.max(EDGE, Math.min(box.left + box.width / 2 - width / 2, window.innerWidth - width - EDGE));
    const above = box.top - GAP - height;
    const y = above >= EDGE ? above : Math.min(box.bottom + GAP, window.innerHeight - height - EDGE);
    this.root.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  }

  hide() {
    clearTimeout(this.timer);
    this.anchor = null;
    if (this.root) this.root.classList.remove('is-shown');
  }
}
