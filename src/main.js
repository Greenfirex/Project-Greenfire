// Vstupní bod hry — nastartuje Babylon engine, plátno a herní scénu.
import '@babylonjs/core/Engines/Extensions/engine.dynamicTexture';
import '@babylonjs/core/Engines/Extensions/engine.rawTexture';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Scene } from '@babylonjs/core/scene';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import GameScene from './scenes/GameScene.js';
import { mergeSavedOptions, OPTIONS_STORAGE_KEY } from './data/catalogs/optionsSchema.js';
import { refreshOnlyOwnMeshes } from './utils/materialRefresh.js';
import { readJSON } from './utils/storage.js';

Effect.PersistentMode = true;
refreshOnlyOwnMeshes();

const sleepingGames = new BroadcastChannel('greenfire-open');
sleepingGames.onmessage = () => {};
sleepingGames.postMessage('open');

let canvas = document.getElementById('render-canvas');
const options = {
  stencil: true,
  adaptToDeviceRatio: true,
  powerPreference: 'high-performance',
};

async function createEngine() {
  const { renderer } = mergeSavedOptions(readJSON(OPTIONS_STORAGE_KEY));
  if (renderer === 'webgpu' && !new URLSearchParams(location.search).has('webgl')) {
    try {
      const { createWebGPU } = await import('./webgpu.js');
      return await createWebGPU(canvas, options);
    } catch (error) {
      console.warn('WebGPU se nepodařilo spustit, používám WebGL.', error);
      const replacement = canvas.cloneNode(false);
      canvas.replaceWith(replacement);
      canvas = replacement;
    }
  }
  document.title += ' · WebGL';
  return new Engine(canvas, false, { ...options, disableWebGL2Support: false });
}

const engine = await createEngine();

const scene = new Scene(engine);
scene.clearColor = new Color4(0.05, 0.06, 0.08, 1);

const game = new GameScene(scene, engine, canvas);
game.start();

window.addEventListener('resize', () => {
  engine.resize();
  game.onResize();
});

window.greenfire = { engine, scene, game };

if (import.meta.env.DEV) {
  let inspectorToken = null;
  const toggleInspector = async () => {
    if (inspectorToken) {
      inspectorToken.dispose();
      inspectorToken = null;
      return;
    }
    const { ShowInspector } = await import('@babylonjs/inspector');
    inspectorToken = ShowInspector(scene, {});
  };
  window.addEventListener('keydown', (event) => {
    if (!event.ctrlKey || !event.altKey || event.code !== 'KeyI') return;
    event.preventDefault();
    toggleInspector();
  });
  if (new URLSearchParams(window.location.search).has('inspector')) toggleInspector();
}
