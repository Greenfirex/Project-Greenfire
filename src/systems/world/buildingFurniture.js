// Zabudované vybavení srubu. Červená kniha ovládá posuvnou knihovnu před tajným průchodem.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { createBuffer, pushSheet, roughLog, placeAlongX, placeUpright } from '../../utils/buildingGeometry.js';
import { loadModel, instantiateModel } from '../../utils/assetLoader.js';
import { addModelGlow } from '../../utils/decoTemplate.js';
import { fishingNetTexture } from '../../utils/pirateCloth.js';
import { createRng, seedFor } from '../../utils/rng.js';

export default {
  buildFurniture(plan, furniture) {
    for (const [index, item] of furniture.items.entries()) {
      const upper = item.on === 'upper';
      this.useLayer(plan, upper ? 'upper' : 'lower');
      const base = upper ? plan.upperTop || 0 : item.on === 'ground' ? plan.groundAt(item.at[0], item.at[1]) : 0;
      const rng = createRng(seedFor(0, `${plan.name}:furniture:${item.kind}`, index, 0));
      const style = furniture.styles[item.kind];
      const place = { x: item.at[0], y: base + (item.lift || 0), z: item.at[1], yaw: item.yaw || 0, tilt: item.tilt || 0 };
      if (item.kind === 'shelf') this.pirateShelf(plan, style, item, place);
      else if (item.kind === 'hammock') this.furnitureHammock(plan, style, item, base, rng);
      else if (item.kind === 'bookcase') this.furnitureBookcase(plan, style, item, base);
      else if (item.kind === 'wheel') this.furnitureModel(plan, style, place);
    }
    this.useLayer(plan, 'lower');
  },

  furnitureBlock(plan, place, size, base, height, door = null) {
    const turned = Math.abs(Math.sin(place.yaw || 0)) > 0.7;
    const sx = turned ? size[2] : size[0];
    const sz = turned ? size[0] : size[2];
    const alongX = sx >= sz;
    const length = alongX ? sx : sz;
    plan.blocks.push({
      alongX,
      at: alongX ? place.z : place.x,
      from: (alongX ? place.x : place.z) - length / 2,
      to: (alongX ? place.x : place.z) + length / 2,
      bottom: base,
      top: base + height,
      half: (alongX ? sz : sx) / 2,
      door,
    });
  },

  furnitureHammock(plan, style, item, base, rng) {
    const [x0, x1] = item.span;
    const z = item.at[1];
    const hang = base + style.hang;
    const net = createBuffer();
    const white = (x, y, zz, up) => plan.paint([1, 1, 1], x, y, zz, up);
    const from = x0 + style.rope;
    const to = x1 - style.rope;
    pushSheet(net, 16, 6, (u, v) => {
      const width = style.width * Math.pow(Math.sin(Math.PI * u), 0.6) + 0.04;
      const across = (v - 0.5) * width;
      return [from + (to - from) * u, hang - style.sag * 4 * u * (1 - u) + style.curl * (across / style.width) ** 2, z + across];
    }, white);
    const hammock = { from, to, z, storey: item.on === 'upper' ? 'upper' : 'lower', mesh: null };
    plan.hammocks = [...(plan.hammocks || []), hammock];
    plan.sheets.push({ hammock, suffix: 'hammock', buffer: net, material: this.drawnMaterial(`buildingNetMat_${plan.key}`, () => fishingNetTexture(this.s, `buildingNet_${plan.key}`, plan.netColors), true), part: 'upper' });
    const ropeTint = style.ropeTint;
    for (const [end, anchor, top] of [[from, x0, item.anchorTop[0]], [to, x1, item.anchorTop[1]]]) {
      const rope = roughLog(rng, plan.walls, Math.min(end, anchor), Math.max(end, anchor), 0, style.ropeRadius, 3);
      rope.startLift = end < anchor ? hang : base + top;
      rope.endLift = end < anchor ? base + top : hang;
      this.addLog(plan, rope, placeAlongX(z), ropeTint, false, false);
    }
    if (item.post) {
      const post = roughLog(rng, plan.walls, base - 0.05, base + item.anchorTop[1] + 0.12, 0, style.post, 3);
      post.startLift = 0;
      post.endLift = 0;
      this.addLog(plan, post, placeUpright(x1, z), this.logShade(plan), false, true);
    }
    plan.blocks.push({ alongX: true, at: z, from, to, bottom: base + style.blockFrom, top: base + style.blockTo, half: style.width / 2 });
  },

  furnitureModel(plan, style, place, door = null) {
    const part = plan.layer;
    loadModel(this.s, style.model).then((template) => {
      if (!template || plan.root.isDisposed()) return;
      if (style.glow) addModelGlow(template, style.glow);
      const node = instantiateModel(this.s, template, `${plan.name}_${style.model.split('/').pop().split('.')[0]}`);
      if (!node) return;
      node.parent = door ? door.node : plan.root;
      node.scaling.setAll(1);
      if (place) {
        node.position.set(place.x, place.y, place.z);
        node.rotation.y = place.yaw;
      }
      for (const mesh of node.getChildMeshes()) {
        this.addPartMesh(plan, mesh, part, true);
        const emission = mesh.material?.emissiveColor;
        if (style.light && emission && Math.max(emission.r, emission.g, emission.b) > 0) {
          mesh.computeWorldMatrix(true);
          mesh.metadata.lightPoint = mesh.getBoundingInfo().boundingBox.centerWorld;
          mesh.metadata.def = { light: { ...style.light, color: emission.asArray() } };
          this.furnitureLights.push(mesh);
        }
        if (!door || !mesh.name.endsWith(style.book.name)) continue;
        mesh.isPickable = true;
        mesh.metadata.door = door;
        door.mesh = mesh;
      }
      if (door && !door.mesh) console.error(`Chybí ovládací kniha ${style.book.name} v ${style.model}`);
    });
  },

  furnitureBookcase(plan, style, item, base) {
    const slider = new TransformNode(`${plan.name}_bookcase`, this.s);
    slider.parent = plan.root;
    const home = new Vector3(item.at[0], base, item.at[1]);
    slider.position.copyFrom(home);
    const middle = Vector3.TransformCoordinates(home, plan.world);
    const id = `${plan.name}:${plan.layer}:bookcase:${item.at.join(',')}`;
    const door = {
      id,
      kind: 'slide',
      node: slider,
      home,
      axis: new Vector3(1, 0, 0),
      slide: item.slide,
      style: style.motion,
      part: plan.layer,
      secret: true,
      pieces: [],
      book: style.book,
      press: 0,
      mesh: null,
      open: 0,
      goal: 0,
      x: middle.x,
      y: middle.y,
      z: middle.z,
    };
    plan.doorList.push(door);
    this.furnitureModel(plan, style, null, door);
    this.furnitureBlock(plan, { x: item.at[0], z: item.at[1], yaw: 0 }, style.size, base, style.size[1], door);
  },
};
