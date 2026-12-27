// Chování wiki: přepínání stránek podle adresy, hledání, rozbalení prozrazení a mapa s posunem, přiblížením a vrstvami.
const articles = [...document.querySelectorAll('article')];
const nav = document.querySelector('.obsah');
const navButton = document.querySelector('.obsah-tlacitko');
const search = nav.querySelector('input[type=search]');

function openMenu(open) {
  document.body.classList.toggle('je-obsah', open);
  navButton.setAttribute('aria-expanded', String(open));
}

function openGroups() {
  for (const group of nav.querySelectorAll('.je-sbalena')) group.classList.toggle('je-otevrena', Boolean(search.value.trim() || group.querySelector('[aria-current]')));
}

function show() {
  const id = decodeURIComponent(location.hash.slice(1)) || 'uvod';
  const current = articles.find((item) => item.dataset.id === id) || articles[0];
  for (const item of articles) item.hidden = item !== current;
  document.title = current.dataset.id === 'uvod' ? 'Greenfire wiki' : `${current.dataset.title} | Greenfire wiki`;
  for (const link of nav.querySelectorAll('a')) {
    if (link.hash === `#${current.dataset.id}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  openGroups();
  openMenu(false);
  window.scrollTo(0, 0);
  if (current.dataset.id === 'mapa') map.fit();
}

const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const contents = new Map(articles.map((item) => [`#${item.dataset.id}`, plain(item.textContent)]));

function filter() {
  const words = plain(search.value).split(/\s+/).filter(Boolean);
  let found = 0;
  for (const group of nav.querySelectorAll('.skupina')) {
    let any = false;
    for (const link of group.querySelectorAll('a')) {
      const body = contents.get(link.hash) || '';
      const hit = words.every((word) => body.includes(word));
      const title = group.contains(link) && link.classList.contains('skupina-nazev');
      if (!title) link.hidden = !hit;
      if (hit && (!title || group.children.length === 1)) any = true;
    }
    group.hidden = words.length > 0 && !any;
    if (any) found += 1;
  }
  nav.querySelector('.nic').hidden = found > 0;
  openGroups();
}

const reveal = document.getElementById('prozradit-vse');
function revealAll() {
  for (const item of document.querySelectorAll('details')) item.open = reveal.checked;
}

const map = (() => {
  const view = document.querySelector('.mapa-okno');
  const sheet = view.querySelector('.mapa-list');
  const picture = view.querySelector('.mapa-obraz');
  const state = { x: 0, y: 0, scale: 0, least: 1 };
  const pointers = new Map();
  let moved = 0;
  let spread = 0;

  const size = () => ({ width: picture.naturalWidth || 2079, height: picture.naturalHeight || 2178 });

  function draw() {
    const { width, height } = size();
    const wide = width * state.scale;
    const tall = height * state.scale;
    const keep = (value, whole, room) => (whole <= room ? (room - whole) / 2 : Math.min(0, Math.max(room - whole, value)));
    state.x = keep(state.x, wide, view.clientWidth);
    state.y = keep(state.y, tall, view.clientHeight);
    sheet.style.width = `${wide}px`;
    sheet.style.height = `${tall}px`;
    sheet.style.transform = `translate(${state.x}px, ${state.y}px)`;
    view.classList.toggle('je-blizko', state.scale > state.least * 1.9);
  }

  function zoom(factor, x = view.clientWidth / 2, y = view.clientHeight / 2) {
    const next = Math.min(2, Math.max(state.least, state.scale * factor));
    const ratio = next / state.scale;
    state.x = x - (x - state.x) * ratio;
    state.y = y - (y - state.y) * ratio;
    state.scale = next;
    draw();
  }

  function fit() {
    const { width, height } = size();
    if (!view.clientWidth) return;
    state.least = Math.min(view.clientWidth / width, view.clientHeight / height);
    if (state.scale < state.least) state.scale = state.least;
    draw();
  }

  const at = (event) => {
    const box = view.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const gap = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  view.addEventListener('wheel', (event) => {
    event.preventDefault();
    const { x, y } = at(event);
    zoom(event.deltaY < 0 ? 1.2 : 1 / 1.2, x, y);
  }, { passive: false });
  view.addEventListener('pointerdown', (event) => {
    if (!pointers.size) moved = 0;
    pointers.set(event.pointerId, at(event));
    if (pointers.size === 2) spread = gap();
  });
  window.addEventListener('pointermove', (event) => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    const now = at(event);
    pointers.set(event.pointerId, now);
    if (pointers.size === 1) {
      state.x += now.x - last.x;
      state.y += now.y - last.y;
      moved += Math.abs(now.x - last.x) + Math.abs(now.y - last.y);
      draw();
    } else {
      const next = gap();
      const [a, b] = [...pointers.values()];
      zoom(next / spread, (a.x + b.x) / 2, (a.y + b.y) / 2);
      spread = next;
      moved = 99;
    }
  });
  for (const name of ['pointerup', 'pointercancel']) window.addEventListener(name, (event) => pointers.delete(event.pointerId));
  view.addEventListener('click', (event) => {
    if (moved > 6) event.preventDefault();
  }, true);
  view.addEventListener('dragstart', (event) => event.preventDefault());
  view.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[event.key];
    if (step) {
      state.x += step[0];
      state.y += step[1];
      draw();
    } else if (event.key === '+' || event.key === '-') zoom(event.key === '+' ? 1.2 : 1 / 1.2);
    else return;
    event.preventDefault();
  });
  for (const button of view.querySelectorAll('[data-zoom]')) button.addEventListener('click', () => zoom(Number(button.dataset.zoom)));
  picture.addEventListener('load', fit);
  window.addEventListener('resize', fit);

  const pins = [...view.querySelectorAll('.znacka')];
  for (const box of document.querySelectorAll('.vrstvy input')) {
    const apply = () => {
      for (const pin of pins) if (pin.dataset.vrstva === box.dataset.vrstva) pin.hidden = !box.checked;
    };
    box.addEventListener('change', apply);
    apply();
  }
  return { fit };
})();

search.addEventListener('input', filter);
reveal.addEventListener('change', revealAll);
navButton.addEventListener('click', () => openMenu(!document.body.classList.contains('je-obsah')));
window.addEventListener('hashchange', show);
show();
