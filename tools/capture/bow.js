// Ladička luku: postava ze hry drží luk v ruce, stojí, jde, běží nebo střílí, a posuvníky mění, jak ho drží
// (kde je ruka, jak je luk natočený a sevření prstů). Výsledek jde zkopírovat do katalogu. Otevírá se na běžícím dev serveru.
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
import { TOOL_TYPES } from '../../src/data/catalogs/items.js';

const STEP = 1 / 60;
const SHOT_TAIL = 0.4;
const MODES = [
  { key: 'idle', label: 'Stání s lukem' },
  { key: 'walk', label: 'Chůze s lukem' },
  { key: 'run', label: 'Běh s lukem' },
  { key: 'bowShot', label: 'Výstřel' },
];
const CARRY = [
  { key: 'hand', index: 1, label: 'Ruka níž / výš (od ramene, m)', min: -0.7, max: 0, step: 0.01 },
  { key: 'hand', index: 2, label: 'Ruka dozadu / dopředu (m)', min: -0.2, max: 0.5, step: 0.01 },
  { key: 'hand', index: 0, label: 'Ruka k tělu / od těla (m)', min: -0.2, max: 0.3, step: 0.01 },
  { key: 'elbowOut', label: 'Loket ven od těla', min: -1, max: 1.5, step: 0.01 },
  { key: 'hold', label: 'Jak pevně drží polohu (1 = vůbec se nehoupe)', min: 0.05, max: 1, step: 0.01 },
  { key: 'lean', label: 'Náklon luku dopředu (0 = svisle)', min: -1.2, max: 1.6, step: 0.01 },
];
const GRIP = [
  { key: 'curl', label: 'Sevření prstů', min: 0, max: 2.2, step: 0.01 },
  { key: 'slide', label: 'Posun luku v pěsti (m, + = luk výš)', min: -0.25, max: 0.25, step: 0.005 },
  { key: 'twist', label: 'Pootočení luku kolem své osy', min: -3.14, max: 3.14, step: 0.01 },
];

const canvas = document.getElementById('view');
const status = document.getElementById('status');
const modeSelect = document.getElementById('mode');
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
const camera = new ArcRotateCamera('camera', Math.PI / 2 - 0.6, 1.3, 2.6, new Vector3(0, 1.0, 0), scene);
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

const bow = TOOL_TYPES.bow.bow;
const original = { carry: structuredClone(bow.carry), grip: structuredClone(bow.grip) };
const state = { mode: 'idle', time: 0, clock: 0, total: 1, playing: false, live: false };
let player = null;

const round = (value) => Number(Number(value).toFixed(3));
const shooting = () => state.mode === 'bowShot';

function stepOnce() {
  state.live = true;
  if (state.mode === 'idle' || shooting()) player.update(STEP);
  scene.render();
  state.live = false;
  state.clock += STEP;
}

function restart() {
  player.strikeTimer = 0;
  player.pickupTimer = 0;
  player.flinchTimer = 0;
  player.bowCarry = 1;
  player.play(shooting() ? player.idleAnim() : state.mode, true);
  if (shooting()) player.strike('bowShot');
  state.clock = 0;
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

function text(values) {
  return Object.entries(values).map(([key, value]) => (Array.isArray(value) ? `${key}: [${value.map(round).join(', ')}]` : `${key}: ${round(value)}`)).join(', ');
}

function writeOut() {
  out.value = `grip: { ${text(bow.grip)} },\ncarry: { ${text(bow.carry)} },`;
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

function heading(textValue) {
  const h = document.createElement('h2');
  h.textContent = textValue;
  return h;
}

function group(title, target, params) {
  paramsBox.append(heading(title));
  for (const param of params) {
    const current = Number.isInteger(param.index) ? target[param.key][param.index] : target[param.key] ?? 0;
    paramsBox.append(slider(param.label, current, param.min, param.max, param.step, (next) => {
      if (Number.isInteger(param.index)) target[param.key][param.index] = next;
      else target[param.key] = next;
      refresh();
    }));
  }
}

function buildParams() {
  paramsBox.replaceChildren();
  group('Úchop (platí i při střelbě)', bow.grip, GRIP);
  group('Nošení (stání, chůze, běh)', bow.carry, CARRY);
}

function chooseMode(key) {
  state.mode = key;
  state.total = shooting() ? player.animLength('bowShot', 1) + SHOT_TAIL : player.animLength(key, 1);
  timeSlider.max = String(state.total);
  status.textContent = MODES.find((mode) => mode.key === key).label;
  showAt(Math.min(state.time, state.total));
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
  player.weaponDrawn = true;
  player.setBow('hand', 'bow');
  player.play(player.idleAnim(), true);
  await scene.whenReadyAsync();
  for (const mode of MODES) modeSelect.append(new Option(mode.label, mode.key));
  modeSelect.addEventListener('change', () => chooseMode(modeSelect.value));
  buildParams();
  writeOut();
  chooseMode('idle');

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
  document.getElementById('toHand').addEventListener('click', () => aimAt(player.leftArm && player.leftArm.hand, 0.7));
  document.getElementById('toBody').addEventListener('click', () => {
    camera.setTarget(new Vector3(0, 1.0, 0));
    camera.radius = 2.6;
  });
  document.getElementById('copy').addEventListener('click', () => {
    out.select();
    if (navigator.clipboard) navigator.clipboard.writeText(out.value);
    status.textContent = 'Zkopírováno — vlož to do chatu.';
  });
  document.getElementById('reset').addEventListener('click', () => {
    Object.assign(bow.carry, structuredClone(original.carry));
    Object.assign(bow.grip, structuredClone(original.grip));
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
