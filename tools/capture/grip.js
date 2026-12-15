// Ladička úchopu: postava ze hry drží vybrané jídlo nebo láhev, posuvníky mění, jak ho drží (poloha, natočení,
// sevření prstů), a výsledek jde zkopírovat do katalogu předmětů. Otevírá se v prohlížeči na běžícím dev serveru.
import '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Materials/PBR/pbrMaterial';
import '@babylonjs/core/Materials/Textures/texture';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import PlayerSystem from '../../src/systems/player/playerSystem.js';
import { MEAL_HOLD_DEFAULTS } from '../../src/systems/player/playerGestures.js';
import { ITEM_TYPES } from '../../src/data/catalogs/items.js';

const STEP = 1 / 60;
const EAT_LENGTH = 1.6;
const SWIG_TAIL = 0.3;
const FINGER_NAMES = ['Ukazováček', 'Prostředníček', 'Prsteníček', 'Malíček'];
const FINGER_START = 0.8;
const TILT_NAMES = ['K palci / k malíčku', 'K dlani / od dlaně'];
const WRIST_NAMES = ['Vytočení (jako otočit klíčem)', 'Ohnutí nahoru / dolů', 'Vychýlení do strany'];
const fist = (hold) => !hold.palm;
const palm = (hold) => Boolean(hold.palm);
const auto = (hold) => !Array.isArray(hold.fingers);
const PARAMS = [
  { key: 'scale', label: 'Velikost předmětu', min: 0.05, max: 2, step: 0.01, fallback: 1, when: () => true },
  { key: 'grip', label: 'Kde ho drží (0 = spodek, 1 = vršek)', min: 0, max: 1, step: 0.01, when: fist },
  { key: 'sideBite', label: 'Místo kousnutí z boku (0 = spodek, 1 = vršek)', min: 0, max: 1, step: 0.01, when: (hold) => Number.isFinite(hold.sideBite) },
  { key: 'biteDepth', label: 'Vzdálenost osy od rtů (m)', min: 0, max: 0.1, step: 0.001, when: (hold) => Number.isFinite(hold.sideBite) },
  { key: 'thickness', label: 'Tloušťka v místě úchopu (m)', min: 0, max: 0.1, step: 0.001, when: fist },
  { key: 'neck', label: 'Kde začíná hrdlo (0 = dno, 1 = vršek)', min: 0, max: 1, step: 0.01, when: (hold) => Number.isFinite(hold.neck) },
  { key: 'twist', label: 'Pootočení kolem své osy (u kulaté láhve jen otočí etiketu)', min: -3.14, max: 3.14, step: 0.01, when: fist },
  { key: 'at', label: 'Místo v dlani (0 = zápěstí, 1 = klouby)', min: 0, max: 1.2, step: 0.01, when: palm },
  { key: 'turn', label: 'Pootočení v dlani', min: -3.14, max: 3.14, step: 0.01, when: palm },
  { key: 'thumbward', label: 'Posun k palci (m)', min: -0.05, max: 0.05, step: 0.001, when: palm },
  { key: 'curl', label: 'Nejvíc sevřené prsty (zápornější = víc)', min: -2.5, max: 0.5, step: 0.01, when: auto },
  { key: 'spread', label: 'Jak moc se smí prsty roztáhnout', min: 0, max: 1.5, step: 0.01, when: auto },
  { key: 'ahead', label: 'Ruka před pusou při loku', min: -0.2, max: 0.8, step: 0.01, when: (hold, swig) => swig },
  { key: 'above', label: 'Ruka nad pusou při loku', min: -0.3, max: 0.6, step: 0.01, when: (hold, swig) => swig },
];

const canvas = document.getElementById('view');
const status = document.getElementById('status');
const itemSelect = document.getElementById('item');
const timeSlider = document.getElementById('time');
const timeValue = document.getElementById('timeValue');
const playButton = document.getElementById('play');
const paramsBox = document.getElementById('params');
const out = document.getElementById('out');

const engine = new Engine(canvas, true, { stencil: true });
const scene = new Scene(engine);
scene.clearColor = new Color4(0.55, 0.6, 0.65, 1);
scene.useConstantAnimationDeltaTime = true;
const sky = new HemisphericLight('sky', new Vector3(0, 1, 0), scene);
sky.intensity = 0.9;
sky.groundColor = new Color3(0.35, 0.33, 0.3);
const sun = new DirectionalLight('sun', new Vector3(-0.4, -1, 0.3), scene);
sun.intensity = 1.4;
const camera = new ArcRotateCamera('camera', Math.PI / 2 - 0.6, 1.3, 0.9, new Vector3(0, 1.3, 0), scene);
camera.minZ = 0.01;
camera.lowerRadiusLimit = 0.1;
camera.wheelDeltaPercentage = 0.02;
camera.panningSensibility = 3000;
camera.attachControl(canvas, true);
const ground = CreateGround('ground', { width: 6, height: 6 }, scene);
const groundMaterial = new StandardMaterial('groundMat', scene);
groundMaterial.diffuseColor = new Color3(0.24, 0.22, 0.18);
groundMaterial.specularColor = new Color3(0, 0, 0);
ground.material = groundMaterial;

const state = { key: null, hold: null, original: null, swig: false, bite: 0, time: 0, clock: 0, total: EAT_LENGTH, playing: false, live: false };
let player = null;

const round = (value) => Number(Number(value).toFixed(3));
const foodItems = () => Object.keys(ITEM_TYPES).filter((key) => ITEM_TYPES[key].food && ITEM_TYPES[key].food.hold);

function stepOnce() {
  state.live = true;
  player.update(STEP);
  scene.render();
  state.live = false;
  state.clock += STEP;
}

function restart() {
  player.stopEating();
  player.stopDrinking();
  player.strikeTimer = 0;
  player.pickupTimer = 0;
  player.pickupKey = 'pickup';
  player.flinchTimer = 0;
  player.useTimer = 0;
  player.eatBlend = 0;
  player.swigTilt = 0;
  player.play(player.idleAnim(), true);
  state.clock = 0;
  state.bite = player.eat(state.hold, state.swig);
  if (!state.bite) status.textContent = 'Postava teď nemůže jíst — zkus to znovu.';
}

function showAt(time) {
  state.time = time;
  restart();
  while (state.clock + STEP <= time + 1e-9) stepOnce();
  timeSlider.value = String(time);
  timeValue.textContent = time.toFixed(2);
}

function refresh() {
  writeOut();
  if (state.playing) restart();
  else showAt(state.time);
}

function writeOut() {
  const parts = Object.entries(state.hold).map(([key, value]) => {
    if (typeof value === 'string') return `${key}: '${value}'`;
    if (Array.isArray(value)) return `${key}: [${value.map(round).join(', ')}]`;
    return `${key}: ${round(value)}`;
  });
  out.value = `${state.key}\nhold: { ${parts.join(', ')} }`;
}

function slider(label, value, min, max, step, onInput) {
  const wrap = document.createElement('div');
  const title = document.createElement('label');
  title.textContent = label;
  const row = document.createElement('div');
  row.className = 'row';
  const input = document.createElement('input');
  Object.assign(input, { type: 'range', min, max, step, value });
  const shown = document.createElement('span');
  shown.className = 'value';
  shown.textContent = round(value);
  input.addEventListener('input', () => {
    shown.textContent = round(input.value);
    onInput(Number(input.value));
  });
  row.append(input, shown);
  wrap.append(title, row);
  return wrap;
}

function heading(text) {
  const h = document.createElement('h2');
  h.textContent = text;
  return h;
}

function angleGroup(title, key, names) {
  paramsBox.append(heading(title));
  names.forEach((name, index) => {
    const values = state.hold[key] || MEAL_HOLD_DEFAULTS[key];
    paramsBox.append(slider(name, values[index] || 0, -3.14, 3.14, 0.01, (next) => {
      if (!Array.isArray(state.hold[key])) state.hold[key] = names.map(() => 0);
      state.hold[key][index] = next;
      refresh();
    }));
  });
}

function buildParams() {
  paramsBox.replaceChildren(heading('Poloha a natočení'));
  for (const param of PARAMS) {
    if (!param.when(state.hold, state.swig)) continue;
    const value = state.hold[param.key] ?? MEAL_HOLD_DEFAULTS[param.key] ?? param.fallback ?? 0;
    paramsBox.append(slider(param.label, value, param.min, param.max, param.step, (next) => {
      state.hold[param.key] = next;
      refresh();
    }));
  }
  if (fist(state.hold)) angleGroup('Naklopení v pěsti', 'tilt', TILT_NAMES);
  angleGroup('Zápěstí', 'wrist', WRIST_NAMES);
  paramsBox.append(heading('Prsty'));
  const toggle = document.createElement('button');
  toggle.textContent = auto(state.hold) ? 'Nastavit prsty ručně' : 'Prsty zase samy podle tvaru';
  toggle.addEventListener('click', () => {
    if (auto(state.hold)) state.hold.fingers = FINGER_NAMES.map(() => FINGER_START);
    else delete state.hold.fingers;
    buildParams();
    refresh();
  });
  paramsBox.append(toggle);
  if (auto(state.hold)) return;
  FINGER_NAMES.forEach((name, index) => {
    paramsBox.append(slider(`${name} (víc = sevřenější)`, state.hold.fingers[index], -0.8, 2.5, 0.01, (next) => {
      state.hold.fingers[index] = next;
      refresh();
    }));
  });
}

async function chooseItem(key) {
  const food = ITEM_TYPES[key].food;
  state.key = key;
  state.original = structuredClone(food.hold);
  state.hold = structuredClone(food.hold);
  state.swig = Boolean(food.swig);
  state.total = state.swig ? player.animLength('swig', 0) + SWIG_TAIL : EAT_LENGTH;
  timeSlider.max = String(state.total);
  status.textContent = 'Načítám předmět…';
  await player.prefetchMeal(state.hold);
  status.textContent = `${ITEM_TYPES[key].displayName}${state.swig ? ' — lok z láhve' : ''}`;
  buildParams();
  writeOut();
  restart();
  showAt(state.swig ? state.total * 0.55 : state.bite * 0.9);
}

function aimAt(node, radius) {
  if (!node) return;
  camera.setTarget(node.getAbsolutePosition().clone());
  camera.radius = radius;
}

async function start() {
  player = new PlayerSystem(scene);
  player.groundHeightAt = () => 0;
  const root = await player.create();
  if (!root) {
    status.textContent = 'Postava se nenačetla.';
    return;
  }
  scene.onBeforeRenderObservable.add(() => {
    if (state.live) player.updateFire();
  });
  player.play(player.idleAnim(), true);
  await scene.whenReadyAsync();
  for (const key of foodItems()) itemSelect.append(new Option(`${ITEM_TYPES[key].displayName} (${key})`, key));
  itemSelect.value = foodItems().includes('rum') ? 'rum' : foodItems()[0];
  itemSelect.addEventListener('change', () => chooseItem(itemSelect.value));
  await chooseItem(itemSelect.value);
  aimAt(player.leftSlot, 0.6);

  timeSlider.addEventListener('input', () => {
    state.playing = false;
    playButton.textContent = '▶ Přehrát';
    showAt(Number(timeSlider.value));
  });
  playButton.addEventListener('click', () => {
    state.playing = !state.playing;
    playButton.textContent = state.playing ? '⏸ Zastavit' : '▶ Přehrát';
    if (state.playing) restart();
    else state.time = state.clock;
  });
  document.getElementById('toHand').addEventListener('click', () => aimAt(player.leftSlot, 0.6));
  document.getElementById('toHead').addEventListener('click', () => aimAt(player.idleNodes && player.idleNodes.head, 0.9));
  document.getElementById('copy').addEventListener('click', () => {
    out.select();
    if (navigator.clipboard) navigator.clipboard.writeText(out.value);
    status.textContent = 'Zkopírováno — vlož to do chatu.';
  });
  document.getElementById('reset').addEventListener('click', () => {
    state.hold = structuredClone(state.original);
    buildParams();
    refresh();
  });

  engine.runRenderLoop(() => {
    if (state.playing) {
      stepOnce();
      if (state.clock >= state.total) restart();
      timeSlider.value = String(state.clock);
      timeValue.textContent = state.clock.toFixed(2);
      return;
    }
    scene.animationsEnabled = false;
    scene.render();
    scene.animationsEnabled = true;
  });
}

window.addEventListener('resize', () => engine.resize());
start();
