// Část herní scény: sezení hráče na lavičkách a židlích — klik vybere nejbližší volné místo na kusu nábytku,
// hráč k němu dojde a sedne si. Hlídá, aby si na jedno místo nesedl hráč i pirát zároveň.
const SEAT_ARRIVE = 0.5;
const SEAT_APPROACH = 0.25;

export default {
  seatPieceOf(mesh) {
    for (let node = mesh; node; node = node.parent) {
      const piece = this.seatPieces.get(node);
      if (piece) return piece;
    }
    return null;
  },

  seatTarget() {
    const player = this.playerSystem;
    if (!player.root || (player.level || 0) !== 0 || !this.seatPieces.size) return null;
    const hit = this.s.pick(this.s.pointerX, this.s.pointerY, (mesh) => mesh.isEnabled() && mesh.isVisible && Boolean(this.seatPieceOf(mesh)));
    const piece = hit && hit.hit ? this.seatPieceOf(hit.pickedMesh) : null;
    if (!piece || piece.level !== 0) return null;
    const point = hit.pickedPoint;
    const prefix = `${piece.id}|`;
    const own = player.seatKey();
    const seats = this.furnitureSeats().filter((spot) => spot.key.startsWith(prefix));
    if (own && seats.some((spot) => spot.key === own)) return null;
    const free = seats.filter((spot) => !this.creatureSystem.spotTaken(spot.key));
    if (!free.length) return { ref: null, detail: 'Obsazeno', inReach: false };
    const spot = free.reduce((best, item) => (Math.hypot(item.x - point.x, item.z - point.z) < Math.hypot(best.x - point.x, best.z - point.z) ? item : best));
    return { ref: spot, detail: 'Sednout si', inReach: true };
  },

  goSit(spot) {
    const player = this.playerSystem;
    if (player.seat) {
      player.standUp();
      return true;
    }
    if (!player.canSit()) {
      this.audioSystem.play('denied');
      return false;
    }
    const reach = player.seatReach() + SEAT_APPROACH;
    const stand = { x: spot.x + Math.sin(spot.facing) * reach, z: spot.z + Math.cos(spot.facing) * reach };
    this.seatWanted = spot;
    player.walkTo(stand.x, stand.z, () => this.arriveAtSeat(spot, stand));
    return true;
  },

  arriveAtSeat(spot, stand) {
    this.seatWanted = null;
    const root = this.playerSystem.root;
    if (!root || Math.hypot(root.position.x - stand.x, root.position.z - stand.z) > SEAT_ARRIVE) {
      this.log.add('K tomu místu se nedá dojít.', 'info');
      return;
    }
    if (this.creatureSystem.spotTaken(spot.key)) {
      this.log.add('Místo už někdo obsadil.', 'info');
      return;
    }
    this.playerSystem.sitOn(spot);
  },

  playerSeatKeys() {
    const keys = new Set();
    const own = this.playerSystem.seatKey();
    if (own) keys.add(own);
    if (this.seatWanted && this.playerSystem.autoWalk) keys.add(this.seatWanted.key);
    if (this.sleep?.key) keys.add(this.sleep.key);
    return keys;
  },
};
