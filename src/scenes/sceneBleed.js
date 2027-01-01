// Část herní scény: krvácení hráče po ráně od některých tvorů a kapky krve, které po sobě na zemi nechá hráč i krvácející tvor.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
const DROP_SECONDS = 0.7;
const DROP_SPREAD = 0.22;
const DROP_LIFT = 0.025;
const FRESH_WOUND_SCALE = 1.7;

export default {
  bleedPlayer(damage, seconds) {
    if (this.dying || this.playerStats.health <= 0) return;
    const fresh = !this.playerStats.ailmentState('bleed');
    this.playerStats.bleedOverTime(damage, seconds);
    const { x, y, z } = this.playerSystem.root.position;
    this.dropBlood(x, y, z, this.playerSystem.level, FRESH_WOUND_SCALE);
    this.showFloatingTextOverPlayer('Krvácení', ['bleed', 'tick']);
    if (fresh) this.log.combat('Krvácíš. Zastaví to bylinková pasta nebo kaše.', 'hurt');
  },

  trailBlood(dt) {
    if (!this.playerStats.ailmentState('bleed')) {
      this.bloodWait = 0;
      return;
    }
    this.bloodWait = (this.bloodWait || 0) + dt;
    if (this.bloodWait < DROP_SECONDS) return;
    this.bloodWait = 0;
    const { x, y, z } = this.playerSystem.root.position;
    this.dropBlood(x, y, z, this.playerSystem.level);
  },

  bleedCreature(creature) {
    const y = this.creatureGroundAt(creature.renderX, creature.renderZ, creature.level || 0, creature.y);
    this.dropBlood(creature.renderX, y, creature.renderZ, creature.level || 0);
  },

  dropBlood(x, y, z, level, scale = 1) {
    if (level !== 0 || this.playerStepDepth(x, z) > 0) return;
    const offset = () => (Math.random() - 0.5) * 2 * DROP_SPREAD;
    this.footprintSystem.spawn({
      x: x + offset(),
      y: y + DROP_LIFT,
      z: z + offset(),
      angle: Math.random() * Math.PI * 2,
      scale: scale * (0.7 + Math.random() * 0.6),
      kind: 'blood',
      mirror: Math.random() < 0.5,
    });
  },
};
