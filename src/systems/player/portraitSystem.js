// Živá postava v okně postavy — dvojník hráče v klidové póze, kterého vidí jen kamera okna, zkopírovaný do rámečku.
// Dvojník sdílí model i textury s hráčem; kreslí se jen při otevřeném okně a hlavní kamera ho nevidí. Hráč ho tažením otáčí.
// Když se změní, co postava nese (i výměna zbraně za jinou), dvojník se postaví znovu.
// Nemá mlhu a světlo mu na dobu kreslení nastaví scéna (onLightOn/onLightOff), aby nebyl tmavý v noci ani v jeskyni.
// Kreslí se před hlavní kamerou, která pak jeho stopu na hlavním plátně přemaluje (okna jsou průsvitná).
// Když postava stojí na místě (jí, pije, čte, léčí se), dvojník kopíruje její pózu kost po kosti; při chůzi a boji jen dýchá v klidové póze s rukama, jak je měla postava naposledy ve stoje.
// Věci, které postava nese mimo kostru (luk, jídlo, svitek), se na dobu kreslení dvojníka přesunou k němu a pak zpátky.
// Efekty, které mají být vidět i na dvojníkovi (jiskry při čtení), najdou jeho kopii kosti přes copyOf a kreslí se ve vrstvě PORTRAIT_LAYER.
import '@babylonjs/core/Cameras/targetCamera';
import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import { AnimationPropertiesOverride } from '@babylonjs/core/Animations/animationPropertiesOverride';
import { Viewport } from '@babylonjs/core/Maths/math.viewport';
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Color4 } from '@babylonjs/core/Maths/math.color';

export const PORTRAIT_LAYER = 0x10000000;
const SUPERSAMPLE = 2;
const MIN_SCALE = 0.5;
const FOV = 0.42;
const FRAME_HEIGHT = 2.45;
const LOOK_HEIGHT = 1.08;
const TRANSPARENT = new Color4(0, 0, 0, 0);
const MIRROR_AFTER_MS = 300;
const BLEND_SECONDS = 0.3;
const STILL_DISTANCE = 0.002;
const NO_BLENDING = Object.assign(new AnimationPropertiesOverride(), { enableBlending: false });

function refreshChain(node) {
  const chain = [];
  for (let item = node; item; item = item.parent) chain.unshift(item);
  for (const item of chain) item.computeWorldMatrix(true);
}

export default class PortraitSystem {

  constructor(scene) {
    this.s = scene;
    this.camera = null;
    this.main = null;
    this.canvas = null;
    this.context = null;
    this.region = { x: 0, y: 0, w: 0, h: 0 };
    this.look = new Vector3(0, 0, 0);
    this.candidates = { data: [], length: 0 };
    this.frame = { data: [], length: 0 };
    this.source = null;
    this.view = null;
    this.weight = 0;
    this.lastUpdate = 0;
    this.stillSince = null;
    this.lastSpot = new Vector3();
    this.opened = false;
    this.moved = [];
    this.offsets = new Map();
    this.baseCandidates = null;
    this.drawing = false;
    this.double = null;
    this.turn = 0;
    this.onLightOn = null;
    this.onLightOff = null;
  }

  meshes() {
    return this.drawing && this.double ? this.candidates.data : [];
  }

  copyOf(node) {
    const copies = this.double ? this.double.copies : null;
    for (let item = node; item && copies; item = item.parent) {
      const copy = copies.get(item);
      if (copy && !copy.isDisposed()) return copy;
    }
    return null;
  }

  create() {
    const camera = new TargetCamera('portraitCamera', new Vector3(0, 0, 0), this.s, false);
    camera.fov = FOV;
    camera.minZ = 0.1;
    camera.maxZ = 40;
    camera.layerMask = PORTRAIT_LAYER;
    camera.viewport = new Viewport(0, 0, 0, 0);
    this.s.onBeforeCameraRenderObservable.add((cam) => {
      if (cam !== camera) return;
      this.s.renderTargetsEnabled = false;
      this.mirrorPose();
      this.borrowExtras();
      this.clearRegion();
      if (this.onLightOn) this.onLightOn();
    });
    this.s.onAfterRenderCameraObservable.add((cam) => {
      if (cam !== camera) return;
      if (this.onLightOff) this.onLightOff();
      this.copyRegion();
      this.returnExtras();
      this.s.renderTargetsEnabled = true;
    });
    this.camera = camera;
  }

  show(canvas) {
    if (!canvas) return;
    if (!this.camera) this.create();
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.main = this.s.activeCamera;
  }

  rotate(angle) {
    this.turn += angle;
  }

  hide() {
    this.turn = 0;
    this.setDrawing(false);
    this.canvas = null;
    this.context = null;
  }

  update(root, idle, skip, view = null) {
    if (!this.canvas) return;
    this.source = root;
    this.view = view;
    if (root && idle) this.ensureDouble(root, idle, skip);
    const ready = Boolean(this.double && this.main && this.measure());
    this.setDrawing(ready);
    if (!ready) return;
    const p = root.position;
    const body = this.double.root;
    body.position.copyFrom(p);
    body.rotation.y = this.turn;
    const now = performance.now();
    const dt = this.lastUpdate ? Math.min(0.1, (now - this.lastUpdate) / 1000) : 0;
    this.lastUpdate = now;
    const walked = !this.opened && Vector3.DistanceSquared(this.lastSpot, p) > STILL_DISTANCE * STILL_DISTANCE;
    this.lastSpot.copyFrom(p);
    if (!view || !view.mirror || walked) this.stillSince = null;
    else if (this.stillSince === null) this.stillSince = this.opened ? now - MIRROR_AFTER_MS : now;
    const wanted = this.stillSince !== null && now - this.stillSince >= MIRROR_AFTER_MS ? 1 : 0;
    const step = this.opened ? 1 : dt / BLEND_SECONDS;
    this.weight = wanted ? Math.min(1, this.weight + step) : 0;
    this.opened = false;
    if (this.weight > 0) this.followIdle(idle);
    const distance = (FRAME_HEIGHT / 2) / Math.tan(FOV / 2);
    this.camera.position.set(p.x, p.y + LOOK_HEIGHT, p.z + distance);
    this.camera.setTarget(this.look.set(p.x, p.y + LOOK_HEIGHT, p.z));
  }

  ensureDouble(root, idle, skip) {
    const signature = root.getChildMeshes(false).map((mesh) => mesh.uniqueId).join(',');
    const current = this.double;
    if (current && current.source === root && current.signature === signature && current.idle === idle) return;
    if (!current || current.source !== root) this.offsets.clear();
    this.disposeDouble();
    const nodes = new Map();
    const body = root.instantiateHierarchy(null, { doNotInstantiate: true }, (source, copy) => nodes.set(source, copy));
    if (!body) return;
    if (skip && nodes.has(skip)) nodes.get(skip).dispose(false, false);
    const skeletons = new Map();
    const meshes = body.getChildMeshes(false);
    for (const mesh of meshes) {
      mesh.layerMask = PORTRAIT_LAYER;
      mesh.isPickable = false;
      mesh.receiveShadows = false;
      mesh.applyFog = false;
      mesh.alwaysSelectAsActiveMesh = true;
      const skeleton = mesh.skeleton;
      if (!skeleton) continue;
      if (!skeletons.has(skeleton)) skeletons.set(skeleton, this.copySkeleton(skeleton, nodes));
      mesh.skeleton = skeletons.get(skeleton);
    }
    const group = new AnimationGroup('portraitIdle', this.s);
    const turned = new Map();
    for (const { animation, target } of idle.targetedAnimations) {
      const copy = nodes.get(target);
      if (!copy) continue;
      copy.animationPropertiesOverride = NO_BLENDING;
      group.addTargetedAnimation(animation, copy);
      if (animation.targetProperty === 'rotationQuaternion') turned.set(copy, new Quaternion());
    }
    this.candidates.data = meshes;
    this.candidates.length = meshes.length;
    const pairs = [...nodes].filter(([source, copy]) => source !== root && !copy.isDisposed());
    this.double = { root: body, source: root, signature, idle, group, pairs, turned, copies: nodes, skeletons: [...skeletons.values()] };
    body.setEnabled(this.drawing);
    if (this.drawing) this.startIdle();
  }

  mirrorPose() {
    if (!this.double) return;
    const weight = this.weight;
    const calm = weight >= 1 && this.view && this.view.calm;
    const { turned } = this.double;
    for (const [source, copy] of this.double.pairs) {
      if (copy.isDisposed()) continue;
      const shown = source.isEnabled(false);
      if (copy.isEnabled(false) !== shown) copy.setEnabled(shown);
      const applied = turned.get(copy);
      if (weight <= 0) {
        this.relaxCopy(source, copy, applied);
        continue;
      }
      if (calm && applied && source.rotationQuaternion && copy.rotationQuaternion) {
        if (!this.offsets.has(source)) this.offsets.set(source, new Quaternion());
        source.rotationQuaternion.multiplyToRef(Quaternion.Inverse(copy.rotationQuaternion), this.offsets.get(source));
      }
      Vector3.LerpToRef(copy.position, source.position, weight, copy.position);
      Vector3.LerpToRef(copy.scaling, source.scaling, weight, copy.scaling);
      if (source.rotationQuaternion && copy.rotationQuaternion) {
        Quaternion.SlerpToRef(copy.rotationQuaternion, source.rotationQuaternion, weight, copy.rotationQuaternion);
      } else if (source.rotationQuaternion) {
        if (weight >= 0.5) copy.rotationQuaternion = source.rotationQuaternion.clone();
      } else {
        Vector3.LerpToRef(copy.rotation, source.rotation, weight, copy.rotation);
      }
    }
  }

  borrowExtras() {
    const double = this.double;
    const extras = this.view ? this.view.extras : [];
    const meshes = this.candidates.data.slice();
    this.moved.length = 0;
    if (double && this.source && extras.length) {
      refreshChain(this.source);
      refreshChain(double.root);
      const shift = this.source.getWorldMatrix().clone().invert().multiply(double.root.getWorldMatrix());
      const anchor = this.view.anchor;
      const copy = anchor ? double.copies.get(anchor) : null;
      if (copy && !copy.isDisposed()) {
        refreshChain(anchor);
        refreshChain(copy);
        const moved = Vector3.TransformCoordinates(anchor.getAbsolutePosition(), shift);
        shift.addTranslationFromFloats(...copy.getAbsolutePosition().subtract(moved).asArray());
      }
      for (const node of extras) {
        if (node.parent || node.isDisposed()) continue;
        node.computeWorldMatrix(true);
        const saved = { node, position: node.position.clone(), rotation: node.rotationQuaternion ? node.rotationQuaternion.clone() : null, scaling: node.scaling.clone(), masks: [] };
        const scaling = new Vector3();
        const rotation = new Quaternion();
        const position = new Vector3();
        node.getWorldMatrix().multiply(shift).decompose(scaling, rotation, position);
        node.position.copyFrom(position);
        node.scaling.copyFrom(scaling);
        node.rotationQuaternion = rotation;
        node.computeWorldMatrix(true);
        for (const mesh of node.getChildMeshes(false)) {
          saved.masks.push([mesh, mesh.layerMask]);
          mesh.layerMask |= PORTRAIT_LAYER;
          meshes.push(mesh);
        }
        this.moved.push(saved);
      }
    }
    this.frame.data = meshes;
    this.frame.length = meshes.length;
  }

  returnExtras() {
    for (const saved of this.moved) {
      const { node } = saved;
      if (node.isDisposed()) continue;
      node.position.copyFrom(saved.position);
      node.scaling.copyFrom(saved.scaling);
      node.rotationQuaternion = saved.rotation;
      node.computeWorldMatrix(true);
      for (const [mesh, mask] of saved.masks) mesh.layerMask = mask;
    }
    this.moved.length = 0;
  }

  copySkeleton(skeleton, nodes) {
    const copy = skeleton.clone(`${skeleton.name}_portrait`);
    skeleton.bones.forEach((bone, index) => {
      const node = bone.getTransformNode();
      const target = node ? nodes.get(node) : null;
      if (target) copy.bones[index].linkTransformNode(target);
    });
    return copy;
  }

  relaxCopy(source, copy, applied) {
    const offset = applied ? this.offsets.get(source) : null;
    const rotation = copy.rotationQuaternion;
    if (!offset || !rotation || rotation.equalsWithEpsilon(applied, 1e-6)) return;
    offset.multiplyToRef(rotation, rotation);
    applied.copyFrom(rotation);
  }

  followIdle(idle) {
    const playing = idle && idle.isPlaying ? idle.animatables[0] : null;
    if (playing) this.double.group.goToFrame(playing.masterFrame);
  }

  startIdle() {
    const { group, idle } = this.double;
    group.start(true, idle.speedRatio, idle.from, idle.to);
  }

  disposeDouble() {
    const current = this.double;
    if (!current) return;
    current.group.dispose();
    current.root.dispose(false, false);
    for (const skeleton of current.skeletons) skeleton.dispose();
    this.double = null;
    this.candidates.data = [];
    this.candidates.length = 0;
  }

  measure() {
    const engine = this.s.getEngine();
    const view = engine.getRenderingCanvas().getBoundingClientRect();
    const box = this.canvas.getBoundingClientRect();
    if (box.width < 2 || box.height < 2 || view.width < 2 || view.height < 2) return false;
    const width = engine.getRenderWidth();
    const height = engine.getRenderHeight();
    const toX = width / view.width;
    const toY = height / view.height;
    const x = Math.round((box.left - view.left) * toX);
    const y = Math.round((box.top - view.top) * toY);
    if (x < 0 || y < 0) return false;
    const scale = Math.min(SUPERSAMPLE, (width - x) / (box.width * toX), (height - y) / (box.height * toY));
    if (scale < MIN_SCALE) return false;
    const region = this.region;
    region.x = x;
    region.y = y;
    region.w = Math.max(1, Math.round(box.width * toX * scale));
    region.h = Math.max(1, Math.round(box.height * toY * scale));
    const viewport = this.camera.viewport;
    viewport.x = x / width;
    viewport.y = (height - y - region.h) / height;
    viewport.width = region.w / width;
    viewport.height = region.h / height;
    const ratio = window.devicePixelRatio || 1;
    const canvasWidth = Math.round(box.width * ratio);
    const canvasHeight = Math.round(box.height * ratio);
    if (this.canvas.width !== canvasWidth) this.canvas.width = canvasWidth;
    if (this.canvas.height !== canvasHeight) this.canvas.height = canvasHeight;
    return true;
  }

  setDrawing(on) {
    if (on === this.drawing) return;
    this.drawing = on;
    this.opened = on;
    if (this.double) {
      this.double.root.setEnabled(on);
      if (on) this.startIdle();
      else this.double.group.stop();
    }
    if (on) {
      if (!this.baseCandidates) this.baseCandidates = this.s.getActiveMeshCandidates;
      const base = this.baseCandidates;
      this.s.getActiveMeshCandidates = () => (this.s.activeCamera === this.camera ? this.frame : base());
      this.s.activeCameras = [this.camera, this.main];
      return;
    }
    this.s.activeCameras = [];
    if (this.baseCandidates) this.s.getActiveMeshCandidates = this.baseCandidates;
    if (this.main) this.s.activeCamera = this.main;
    if (this.context) this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  clearRegion() {
    const engine = this.s.getEngine();
    const { x, y, w, h } = this.region;
    engine.enableScissor(x, engine.getRenderHeight() - y - h, w, h);
    engine.clear(TRANSPARENT, true, true, true);
    engine.disableScissor();
  }

  copyRegion() {
    if (this.main) this.s.activeCamera = this.main;
    const ctx = this.context;
    if (!ctx) return;
    const engine = this.s.getEngine();
    engine.flushFramebuffer();
    const { x, y, w, h } = this.region;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(engine.getRenderingCanvas(), x, y, w, h, 0, 0, this.canvas.width, this.canvas.height);
  }
}
