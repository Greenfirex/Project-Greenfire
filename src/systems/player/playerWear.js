// Část hratelné postavy: co má na sobě. Klobouk sedí na kosti hlavy; oblečení připravené
// v Blenderu (kabát, kalhoty, boty) se napojí na kostru postavy a ohýbá se s ní.
// Po promoknutí tělo i oblečení ztmavnou a víc se lesknou.
// Patří k PlayerSystem (sdílí jeho this); jen ho dělí, aby hlavní soubor zůstal přehledný.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { PLAYER_HEAD_BONES, PLAYER_HEAD_TOP, PLAYER_HEAD_FRONT } from '../../data/catalogs/modelCatalog.js';
import { loadModel, instantiateModel, loadImported } from '../../utils/assetLoader.js';
import { smoothstep } from '../../utils/noise.js';

const WET_DARKEN = 0.38;
const WET_GLOSS = 0.55;

function wetMaterial(material, wet) {
  if (!material || !material.albedoColor) return;
  const meta = material.metadata || (material.metadata = {});
  if (!meta.dry) {
    if (!wet) return;
    meta.dry = { color: material.albedoColor.clone(), roughness: Number.isFinite(material.roughness) ? material.roughness : 1 };
  }
  if (meta.wet === wet) return;
  meta.wet = wet;
  material.albedoColor = meta.dry.color.scale(1 - WET_DARKEN * wet);
  material.roughness = meta.dry.roughness * (1 - WET_GLOSS * wet);
}

function boneSlots(skeleton) {
  return new Map(skeleton.bones.map((bone) => [bone.name, bone.getIndex()]));
}

export default {
  setWet(wetness) {
    const wet = Math.round(wetness * 100) / 100;
    for (const mesh of [this.mesh, ...Object.values(this.fittedShown)]) wetMaterial(mesh && mesh.material, wet);
  },

  attachHeadSlot() {
    const skeleton = this.mesh && this.mesh.skeleton;
    const bone = skeleton ? skeleton.bones.find((item) => PLAYER_HEAD_BONES.includes(item.name)) : null;
    const head = bone && bone.getTransformNode();
    if (!head || !this.root) return;
    const nodes = this.root.getDescendants(false);
    const find = (names) => nodes.find((node) => names.includes(node.name)) || null;
    head.computeWorldMatrix(true);
    const toHead = head.getWorldMatrix().clone().invert();
    const local = (node, fallback) => {
      if (!node) return fallback;
      node.computeWorldMatrix(true);
      return Vector3.TransformCoordinates(node.getAbsolutePosition(), toHead);
    };
    const top = local(find(PLAYER_HEAD_TOP), new Vector3(0, 1, 0));
    const ahead = local(find(PLAYER_HEAD_FRONT), new Vector3(0, 0, 1));
    const up = top.normalizeToNew();
    const forward = ahead.subtract(up.scale(Vector3.Dot(ahead, up))).normalize();
    const right = Vector3.Cross(up, forward);
    this.headSlot = new TransformNode('playerHeadSlot', this.s);
    this.headSlot.parent = head;
    this.headSlot.position = Vector3.Zero();
    this.headSlot.rotationQuaternion = Quaternion.RotationQuaternionFromAxis(right, up, forward);
    this.headTop = top.length();
  },

  wear(slot, wear) {
    if ((this.worn[slot] || null) === (wear || null)) return;
    const hip = this.wornSum('hipGap') + this.wornSum('hipTilt');
    this.worn[slot] = wear || null;
    if (slot === 'head') this.refreshWorn();
    else if (slot === 'hands') this.refreshBracers();
    else this.refreshFitted(slot);
    if (this.wornSum('hipGap') + this.wornSum('hipTilt') !== hip) this.refreshSheathNode();
    this.refreshQuiver();
    this.refreshAmulet();
  },

  wornSum(key) {
    let total = 0;
    for (const wear of Object.values(this.worn)) total += (wear && wear[key]) || 0;
    return total;
  },

  refreshBracers() {
    for (const node of this.bracers) node.dispose(false, false);
    this.bracers.length = 0;
    const wear = this.worn.hands;
    if (!wear?.forearms || !this.armNodes || !this.idleNodes) return;
    loadModel(this.s, wear.model).then((template) => {
      if (!template || this.worn.hands !== wear || this.bracers.length) return;
      const towardWrist = new Vector3(0.471, -0.845, -0.253).normalize();
      const outer = new Vector3(0.015, -0.279, 0.96).normalize();
      const across = Vector3.Cross(outer, towardWrist).normalize();
      const alignment = Quaternion.RotationQuaternionFromAxis(outer, towardWrist, across).conjugate();
      for (const [forearm, hand, side] of [
        [this.armNodes.fore, this.armNodes.hand, 1],
        [this.idleNodes.leftFore, this.idleNodes.leftHand, -1],
      ]) {
        if (!forearm || !hand) continue;
        const node = instantiateModel(this.s, template, 'playerBracer' + side);
        if (!node) continue;
        const length = hand.position.length();
        const fit = new TransformNode('bracerFit' + side, this.s);
        fit.parent = forearm;
        fit.setEnabled(!this.worn.chest?.longSleeves);
        fit.position.copyFrom(hand.position).scaleInPlace(0.49);
        fit.scaling.set(1.95, 1, 1.95);
        node.parent = fit;
        node.scaling.setAll(length * 0.42);
        node.rotationQuaternion = Quaternion.FromEulerAngles(0, 1.25, 0).multiply(alignment);
        this.bracers.push(fit);
      }
    });
  },

  refreshGreaves() {
    for (const node of this.greaves) node.dispose(false, false);
    this.greaves.length = 0;
    const wear = this.worn.feet;
    if (!wear?.shins || !this.mesh) return;
    loadModel(this.s, wear.model).then((template) => {
      if (!template || this.worn.feet !== wear || this.greaves.length) return;
      for (const [side, foot] of Object.entries(this.footBones)) {
        if (!foot?.parent) continue;
        const node = instantiateModel(this.s, template, 'playerGreave' + side);
        if (!node) continue;
        node.parent = foot.parent;
        const length = foot.position.length();
        node.position.copyFrom(foot.position).scaleInPlace(0.53);
        node.position.z += length * 0.035;
        node.scaling.set(0.45 * length, 0.39 * length, 0.46 * length);
        node.rotation.x = Math.PI + 0.21;
        this.greaves.push(node);
      }
    });
  },

  refreshWorn() {
    if (this.wornNode) {
      this.wornNode.dispose(false, false);
      this.wornNode = null;
    }
    const wear = this.worn.head;
    if (!this.headSlot || !wear) return;
    loadModel(this.s, wear.model).then((template) => {
      if (!template || this.worn.head !== wear || this.wornNode) return;
      const meshes = template.getChildMeshes();
      if (!meshes.length) return;
      const min = new Vector3(Infinity, Infinity, Infinity);
      const max = new Vector3(-Infinity, -Infinity, -Infinity);
      for (const mesh of meshes) {
        const box = mesh.getBoundingInfo().boundingBox;
        min.minimizeInPlace(box.minimum);
        max.maximizeInPlace(box.maximum);
      }
      const node = instantiateModel(this.s, template, 'playerWorn_head');
      if (!node) return;
      this.headSlot.computeWorldMatrix(true);
      const slotScale = Math.abs(this.headSlot.absoluteScaling.x) || 1;
      const scale = wear.width / (Math.max(max.x - min.x, 0.001) * slotScale);
      node.parent = this.headSlot;
      node.scaling = new Vector3(scale, scale, scale);
      node.rotation = new Vector3(0, wear.yaw || 0, 0);
      node.position = new Vector3(
        -(min.x + max.x) / 2 * scale,
        this.headTop * wear.seat - min.y * scale,
        -(min.z + max.z) / 2 * scale + (wear.forward || 0) / slotScale,
      );
      for (const mesh of node.getChildMeshes()) {
        mesh.receiveShadows = true;
        mesh.isPickable = false;
      }
      this.wornNode = node;
    });
  },

  refreshAllFitted() {
    for (const slot of Object.keys(this.worn)) {
      if (slot !== 'head') this.refreshFitted(slot);
    }
  },

  tuckBeltUnderCoat() {
    const belt = this.fittedShown.legs;
    const fit = this.worn.legs?.underCoat;
    const covered = this.fittedShown.chest && this.worn.chest?.coversBelt;
    if (!belt || !fit || !covered) {
      if (this.tuckedBelt) {
        const { mesh, positions } = this.tuckedBelt;
        mesh.setVerticesData(VertexBuffer.PositionKind, positions);
        this.tuckedBelt = null;
      }
      return;
    }
    if (this.tuckedBelt) return;
    const positions = belt.getVerticesData(VertexBuffer.PositionKind);
    this.tuckedBelt = { mesh: belt, positions };
    const adjusted = new Float32Array(positions);
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i];
      const y = positions[i + 1];
      const z = positions[i + 2];
      const plate = 1 - smoothstep(fit.plateTop - 0.05, fit.plateTop, y);
      const coveredWidth = z > 0 ? smoothstep(fit.buckle, fit.buckle * 2, Math.abs(x)) : 1;
      const inset = fit.waist * coveredWidth / Math.hypot(x, z);
      adjusted[i] -= x * inset;
      adjusted[i + 2] -= z * inset + fit.plates * plate;
    }
    belt.setVerticesData(VertexBuffer.PositionKind, adjusted);
  },

  refreshFitted(slot) {
    if (slot === 'feet') this.refreshGreaves();
    if (slot === 'chest') {
      for (const bracer of this.bracers) bracer.setEnabled(!this.worn.chest?.longSleeves);
    }
    const shown = this.fittedShown[slot];
    if (shown) {
      shown.parent = null;
      shown.setEnabled(false);
      this.fittedShown[slot] = null;
      if (slot === 'chest' || slot === 'legs') this.tuckBeltUnderCoat();
      if (slot === 'chest') this.refreshBackStraps();
    }
    const wear = this.worn[slot];
    if (!wear || !wear.fitted || !this.mesh) return;
    this.fittedMesh(wear.fitted).then((mesh) => {
      if (!mesh || this.worn[slot] !== wear || this.fittedShown[slot]) return;
      mesh.parent = this.mesh.parent;
      mesh.setEnabled(true);
      this.fittedShown[slot] = mesh;
      if (slot === 'chest' || slot === 'legs') this.tuckBeltUnderCoat();
      if (slot === 'chest') this.refreshBackStraps();
      if (this.onWornMesh) this.onWornMesh(mesh);
    });
  },

  fittedMesh(url) {
    if (!this.fittedCache[url]) {
      this.fittedCache[url] = loadImported(this.s, url).then((result) => {
        const mesh = result ? result.meshes.find((item) => item.skeleton && item.getTotalVertices() > 0) : null;
        const body = this.mesh;
        if (!mesh || !body || !body.skeleton) return null;
        const slots = boneSlots(body.skeleton);
        const remap = new Map(mesh.skeleton.bones.map((bone) => [bone.getIndex(), slots.get(bone.name) ?? 0]));
        const joints = mesh.getVerticesData(VertexBuffer.MatricesIndicesKind);
        if (joints) {
          mesh.setVerticesData(VertexBuffer.MatricesIndicesKind, Float32Array.from(joints, (joint) => remap.get(joint) ?? 0), false, 4);
        }
        const own = mesh.skeleton;
        mesh.skeleton = body.skeleton;
        own.dispose();
        mesh.position.copyFrom(body.position);
        if (body.rotationQuaternion) mesh.rotationQuaternion = body.rotationQuaternion.clone();
        else mesh.rotation.copyFrom(body.rotation);
        mesh.scaling.copyFrom(body.scaling);
        mesh.isPickable = false;
        mesh.receiveShadows = true;
        return mesh;
      });
    }
    return this.fittedCache[url];
  },
};
