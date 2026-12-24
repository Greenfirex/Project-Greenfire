// Část herní scény: filmový režim pro natáčení (F6) — schová celé rozhraní, obrysy, třpyt a šeď za dohledem postavy.
// Umí i připravený přelet: kamera plynule přejede z místa na místo a cestou se může měnit denní doba.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
const FILM_CLASS = 'is-filming';

function ease(share) {
  return share * share * (3 - 2 * share);
}

function mix(from, to, share) {
  return from + (to - from) * share;
}

export default {
  toggleFilm() {
    if (this.film) this.closeFilm();
    else this.openFilm();
  },

  openFilm() {
    if (this.film || !this.loaded || this.editor.active) return;
    this.film = { flight: null, clock: 0 };
    document.body.classList.add(FILM_CLASS);
    this.applyOptions();
  },

  closeFilm() {
    if (!this.film) return;
    this.endFilmFlight();
    this.film = null;
    document.body.classList.remove(FILM_CLASS);
    this.applyOptions();
  },

  startFilmFlight(flight) {
    this.openFilm();
    if (!this.film) return false;
    this.endFilmFlight();
    this.film.before = { zoom: this.cameraSystem.zoom, alpha: this.camera.alpha, time: this.dayNightSystem.getTime() };
    this.film.flight = { ...flight, from: this.filmView(flight.from), to: this.filmView(flight.to || flight.from) };
    this.film.clock = 0;
    this.syncZoomLimit();
    this.updateFilmFlight(0);
    return true;
  },

  endFilmFlight() {
    const { flight, before } = this.film || {};
    if (!flight) return;
    this.film.flight = null;
    this.syncZoomLimit();
    this.cameraSystem.setZoom(before.zoom);
    this.camera.alpha = before.alpha;
    this.refreshShadowDepth();
    if (flight.time) this.setFilmTime(before.time);
    const root = this.playerSystem.root;
    if (root) this.cameraSystem.snapTo(root.position.x, root.position.z, root.position.y);
  },

  filmView({ x, z, y, zoom, alpha }) {
    return {
      x,
      z,
      y: Number.isFinite(y) ? y : this.terrainSystem.walkHeightAt(x, z),
      zoom: zoom ?? this.cameraSystem.zoom,
      alpha: alpha ?? this.camera.alpha,
    };
  },

  setFilmTime(time) {
    this.dayNightSystem.setTime(time);
    this.refreshAmbient();
  },

  updateFilmFlight(dt) {
    const flight = this.film?.flight;
    if (!flight) return false;
    this.film.clock += dt;
    const share = Math.min(1, this.film.clock / flight.seconds);
    const { from, to, time } = flight;
    const at = ease(share);
    this.camera.alpha = mix(from.alpha, to.alpha, at);
    this.cameraSystem.setZoom(mix(from.zoom, to.zoom, at));
    this.cameraSystem.snapTo(mix(from.x, to.x, at), mix(from.z, to.z, at), mix(from.y, to.y, at));
    this.refreshShadowDepth();
    if (time) this.setFilmTime(mix(time[0], time[1], share));
    return true;
  },
};
