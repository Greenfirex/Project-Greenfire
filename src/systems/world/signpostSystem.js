// Rozcestníky — každému kusu natočí šipky podle katalogu, přebytečné schová a chybějící přidá.
// Pozná, na kterou šipku míří myš, a dá jí zlatý obrys. Co se stane po kliknutí, řeší scéna.
import { levelOfEntry } from '../../data/maps/areaShape.js';
import { PLAIN_SIGNPOST, SIGNPOSTS } from '../../data/catalogs/signposts.js';
import { OUTLINE_GOLD, OUTLINE_PULSE, OUTLINE_PULSE_SPEED } from '../../utils/outlineStyle.js';

const READ_REACH = 7;
const READ_HEIGHT = 3;
const BOARD_GAP = 0.25;
const BOARD_NAME = /board_[a-c]$/;
const BOARD_OUTLINE = 0.012;
const RADIANS = Math.PI / 180;

export default class SignpostSystem {

  constructor(scene) {
    this.s = scene;
    this.posts = [];
    this.hovered = null;
    this.time = 0;
  }

  add(anchor, node, def, entry) {
    if (!def.signpost) return;
    this.sync();
    const models = node.getChildMeshes().filter((mesh) => BOARD_NAME.test(mesh.name)).sort((first, second) => (first.name < second.name ? -1 : 1));
    const signs = SIGNPOSTS[entry.signpost] || PLAIN_SIGNPOST;
    const post = { anchor, level: levelOfEntry(entry), boards: [] };
    signs.forEach((sign, index) => {
      const mesh = index < models.length ? models[index] : this.extraBoard(models[index % models.length], index, models.length);
      mesh.rotationQuaternion = null;
      mesh.rotation.y = sign.toward * RADIANS - Math.PI / 2 - (anchor.metadata.yaw || 0);
      const board = { mesh, to: sign.to || null, toward: sign.toward };
      mesh.isPickable = Boolean(board.to);
      mesh.metadata = { ...(mesh.metadata || {}), signBoard: board };
      post.boards.push(board);
    });
    for (const spare of models.slice(signs.length)) spare.setEnabled(false);
    this.posts.push(post);
  }

  extraBoard(model, index, count) {
    const mesh = model.clone(`${model.name}_${index}`, model.parent);
    mesh.position.y -= BOARD_GAP * count;
    return mesh;
  }

  sync() {
    this.posts = this.posts.filter((post) => !post.anchor.isDisposed());
    if (this.hovered && this.hovered.mesh.isDisposed()) this.hovered = null;
  }

  boardAt(pointerX, pointerY, position, level) {
    const near = this.posts.filter(({ anchor, level: floor }) => floor === level && !anchor.isDisposed() && anchor.isEnabled()
      && (!position || (Math.hypot(anchor.position.x - position.x, anchor.position.z - position.z) <= READ_REACH
        && Math.abs(anchor.position.y - position.y) <= READ_HEIGHT)));
    if (!near.length) return null;
    const boards = new Set(near.flatMap((post) => post.boards));
    const hit = this.s.pick(pointerX, pointerY, (mesh) => mesh.isPickable && boards.has(mesh.metadata?.signBoard));
    return hit && hit.hit ? hit.pickedMesh.metadata.signBoard : null;
  }

  setHover(board) {
    const next = board || null;
    if (next === this.hovered) return;
    if (this.hovered && !this.hovered.mesh.isDisposed()) this.hovered.mesh.renderOutline = false;
    this.hovered = next;
  }

  update(dt) {
    this.time += dt;
    if (!this.hovered || this.hovered.mesh.isDisposed()) return;
    const mesh = this.hovered.mesh;
    mesh.renderOutline = true;
    mesh.outlineColor = OUTLINE_GOLD;
    mesh.outlineWidth = BOARD_OUTLINE + OUTLINE_PULSE * (0.5 + 0.5 * Math.sin(this.time * OUTLINE_PULSE_SPEED));
  }
}
