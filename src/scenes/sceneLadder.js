// Část herní scény: lezení po žebříku mezi jeskyní a poklopem — klik na žebřík nebo do otevřeného poklopu,
// hráč dojde na místo a vyleze nebo sleze. Patří ke GameScene (sdílí její this).
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PLAYER_CLIMB } from '../data/catalogs/modelCatalog.js';
import { PLAYER_SCALE } from '../systems/player/playerSystem.js';
import { OUTLINE_GOLD, OUTLINE_PULSE, OUTLINE_PULSE_SPEED, USE_OUTLINE } from '../utils/outlineStyle.js';

const LADDER_REACH = 4.5;
const LADDER_ARRIVE = 0.4;
const FOOT_STAND_BACK = [0.4, 0.9];
const HATCH_PASS = 0.55;
const RUNG_GAIN = 0.45;

export default {
  buildLadders() {
    const step = Object.fromEntries(Object.entries(PLAYER_CLIMB).map(([key, value]) => [key, value * PLAYER_SCALE]));
    this.ladderSystem.build(this.buildingSystem.hatches(), step);
  },

  ladderTarget({ cell }) {
    const player = this.playerSystem;
    if (!player.root || player.climb) return null;
    const point = cell ? cell.point : null;
    const down = player.level === 0;
    const ladder = down ? this.ladderSystem.hatchAt(point) : this.ladderSystem.footAt(this.s.pointerX, this.s.pointerY, point, player.level);
    if (!ladder || (down && ladder.hatch.door.goal === 0)) return null;
    const inReach = this.nearLadder(down ? ladder.hatch : ladder.route.foot);
    return { ref: ladder, down, detail: down ? 'Slézt po žebříku' : 'Vylézt po žebříku', inReach };
  },

  nearLadder(place) {
    const { x, y, z } = this.playerSystem.root.position;
    return Math.hypot(x - place.x, z - place.z) <= LADDER_REACH && Math.abs(y - place.y) < 1;
  },

  throughMeshes() {
    const player = this.playerSystem;
    if (!player?.root) return null;
    if (player.climb) return [...player.root.getChildMeshes(false), ...this.ladderSystem.meshes()];
    const near = this.ladderSystem.ladders.filter(({ route }) => route.level.foot === player.level && this.nearLadder(route.foot));
    return near.length ? near.map(({ mesh }) => mesh) : null;
  },

  useLadder({ ref: ladder, down }) {
    const player = this.playerSystem;
    if (player.seat || !player.canClimb()) {
      this.audioSystem.play('denied');
      return false;
    }
    if (this.refusePinned()) return false;
    if (player.weaponDrawn) this.sheathWeapon();
    const { route } = ladder;
    const back = Vector3.Dot(route.foot.subtract(player.root.position), route.ahead);
    const stand = down ? route.edge : route.foot.subtract(route.ahead.scale(Math.max(FOOT_STAND_BACK[0], Math.min(FOOT_STAND_BACK[1], back))));
    const go = () => player.walkTo(stand.x, stand.z, () => this.arriveAtLadder(ladder, stand, down), true);
    const around = down ? this.wayAroundHatch(ladder) : null;
    if (around) player.walkTo(around.x, around.z, go, true);
    else go();
    return true;
  },

  wayAroundHatch({ hatch, route }) {
    const { x, z } = this.playerSystem.root.position;
    const right = new Vector3(route.ahead.z, 0, -route.ahead.x);
    const along = (x - hatch.x) * route.ahead.x + (z - hatch.z) * route.ahead.z;
    const side = (x - hatch.x) * right.x + (z - hatch.z) * right.z;
    const clear = hatch.size / 2 + HATCH_PASS;
    if (along > hatch.size / 2 || Math.abs(side) > clear + 1) return null;
    return right.scale(side < 0 ? -clear : clear).add(new Vector3(hatch.x, 0, hatch.z));
  },

  arriveAtLadder(ladder, stand, down) {
    const player = this.playerSystem;
    if (Math.hypot(player.root.position.x - stand.x, player.root.position.z - stand.z) > LADDER_ARRIVE) {
      this.log.add('K žebříku se nedá dojít.', 'info');
      return;
    }
    if (!down && this.hatchHeld(ladder.hatch)) return;
    const { door, push } = ladder.hatch;
    const gate = {
      share: () => door.open,
      push: () => {
        if (door.goal === 0 && this.buildingSystem.toggleDoor(door)) this.audioSystem.play('doorOpen');
      },
      point: () => Vector3.TransformCoordinates(push, door.node.computeWorldMatrix(true)),
    };
    player.startClimb({ ...ladder.route, gate }, down);
  },

  playRung() {
    this.audioSystem.play('stepWood', { gain: RUNG_GAIN });
  },

  updateLadderOutline() {
    const aimed = this.pointerAction?.id === 'ladder' ? this.pointerAction.ref.mesh : null;
    for (const { mesh } of this.ladderSystem.ladders) {
      const lit = aimed === mesh;
      if (mesh.renderOutline !== lit) mesh.renderOutline = lit;
      if (!lit) continue;
      mesh.outlineColor = OUTLINE_GOLD;
      mesh.outlineWidth = USE_OUTLINE + OUTLINE_PULSE * (0.5 + 0.5 * Math.sin(performance.now() * 0.001 * OUTLINE_PULSE_SPEED));
    }
  },

  viewSpot() {
    const player = this.playerSystem;
    if (!player.root) return null;
    const { position } = player.root;
    if (!player.climb) return position;
    const { foot, exit } = player.climb.route;
    return new Vector3(position.x, player.level < 0 ? foot.y : Math.max(position.y, exit.y), position.z);
  },
};
