// Část herní scény: rozcestníky — co se ukáže u myši nad šipkou a jak se cíl po kliknutí zapíše do mapy.
// Zapsané místo je na mapě otazník, dokud ho hráč sám neobjeví. Patří ke GameScene (sdílí její this).
import { SIGN_PLACES } from '../data/catalogs/signposts.js';

const SIDES = ['sever', 'severovýchod', 'východ', 'jihovýchod', 'jih', 'jihozápad', 'západ', 'severozápad'];

function sideOf(toward) {
  return SIDES[((Math.round(toward / 45) % 8) + 8) % 8];
}

export default {
  registerSigns() {
    this.interaction.register('signpost', {
      priority: 47,
      pick: () => {
        const root = this.playerSystem.root;
        const board = root && this.signpostSystem.boardAt(this.s.pointerX, this.s.pointerY, root.position, this.playerSystem.level);
        if (!board) return null;
        const fresh = this.signIsNews(board.to);
        const text = this.signText(board);
        return { ref: board, detail: fresh ? `${text} · zapsat do mapy` : text, note: !fresh, inReach: true };
      },
      act: (target) => this.noteSign(target.ref),
    });
  },

  signText(board) {
    return `${SIGN_PLACES[board.to].label} — ${sideOf(board.toward)}`;
  },

  signSpot(key) {
    const place = SIGN_PLACES[key];
    if (place.at) return { cx: place.at[0], cz: place.at[1], known: this.exploration.isRevealed(...place.at) };
    const site = this.siteBoxes(this.mapLayout || {}).find((box) => (box.group || box.key) === place.building);
    if (!site) return null;
    return { cx: (site.minCx + site.maxCx) / 2, cz: (site.minCz + site.maxCz) / 2, known: this.exploration.revealAll || this.exploration.discovered(site.id) };
  },

  signIsNews(key) {
    const spot = this.signSpot(key);
    return Boolean(spot) && !spot.known && !this.exploration.discovered(`heard:${key}`);
  },

  noteSign(board) {
    const { x, z } = board.mesh.getAbsolutePosition();
    this.playerSystem.useToward(x, z);
    if (!this.signIsNews(board.to)) return true;
    this.exploration.discover(`heard:${board.to}`);
    this.audioSystem.play('tabSwitch');
    this.log.add(`Zapsáno do mapy: ${SIGN_PLACES[board.to].label}`, 'info');
    return true;
  },

  heardMarkers() {
    const markers = [];
    for (const [key, place] of Object.entries(SIGN_PLACES)) {
      if (!this.exploration.discovered(`heard:${key}`)) continue;
      const spot = this.signSpot(key);
      if (!spot || spot.known) continue;
      if (markers.some((marker) => marker.cx === spot.cx && marker.cz === spot.cz)) continue;
      markers.push({ kind: 'heard', cx: spot.cx, cz: spot.cz, label: `${place.label} — podle rozcestníku` });
    }
    return markers;
  },
};
