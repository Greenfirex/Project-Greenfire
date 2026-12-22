// Část herní scény: úvod nové hry — postava leží, probouzí se, vsedě se drží za hlavu a rozhlíží, vstane, otočí se k ohni a ukáže na něj,
// nakonec karta prologu. Kamera začne zblízka a od rozhlížení odjíždí. Klávesa nebo kliknutí úvod zkrátí rovnou na kartu.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { INTRO } from '../data/catalogs/intro.js';
import { CELL_SIZE } from '../utils/gridMath.js';
import { angleGap } from '../utils/angles.js';

const NO_SKIP_KEYS = ['Shift', 'Control', 'Alt', 'Meta'];
const LYING = ['rest', 'rise', 'sit'];
const TURN_DONE = 0.08;

export default {
  prepareIntro() {
    this.intro = { phase: 'rest', time: 0, clock: 0, pullAt: null, chapter: null, zoom: this.cameraSystem.zoom, said: new Set() };
    this.setIntroZoom(INTRO.zoom);
  },

  updateIntro(dt) {
    const intro = this.intro;
    if (!intro) return;
    const player = this.playerSystem;
    if (LYING.includes(intro.phase) && !player.lying) {
      this.endIntro();
      return;
    }
    intro.time += dt;
    intro.clock += dt;
    this.pullIntroCamera();
    const step = this.introSteps[intro.phase];
    if (step) step.call(this, intro, player);
  },

  introSteps: {
    rest(intro, player) {
      if (intro.time < INTRO.restSeconds) return;
      player.wake();
      this.introPhase('rise');
    },

    rise(intro, player) {
      const at = player.wakeSeconds();
      if (at >= INTRO.wake.at) this.introSay(INTRO.wake.text);
      if (at < INTRO.sitAt) return;
      player.holdWake(true);
      player.introGoal = { hand: 'head' };
      this.introPhase('sit');
    },

    sit(intro, player) {
      const { rubSeconds, text, look, lookSeconds } = INTRO.sit;
      if (intro.time < rubSeconds) return;
      this.introSay(text);
      if (intro.pullAt === null) intro.pullAt = intro.clock;
      const glance = Math.floor((intro.time - rubSeconds) / lookSeconds);
      if (glance < look.length) {
        player.introGoal = { hand: 'knee', look: look[glance] };
        return;
      }
      player.introGoal = null;
      player.holdWake(false);
      this.introPhase('stand');
    },

    stand(intro, player) {
      if (player.lying) return;
      const place = this.questPlace({ type: 'talk', target: INTRO.point.at });
      if (!place) {
        this.introCard();
        return;
      }
      intro.target = { x: place.cx * CELL_SIZE, z: place.cz * CELL_SIZE };
      player.faceTo(intro.target.x, intro.target.z);
      this.introPhase('turn');
    },

    turn(intro, player) {
      if (player.turning() || Math.abs(angleGap(player.bodyFacing, player.facing)) > TURN_DONE) return;
      player.introGoal = { hand: 'point', point: intro.target };
      this.introSay(INTRO.point.text);
      this.introPhase('point');
    },

    point(intro, player) {
      if (intro.time < INTRO.point.seconds) return;
      player.introGoal = null;
      if (!this.speechBubble.speaking()) this.introCard();
    },
  },

  introPhase(phase) {
    this.intro.phase = phase;
    this.intro.time = 0;
  },

  introSay(text) {
    if (this.intro.said.has(text)) return;
    this.intro.said.add(text);
    this.playerSay(text);
  },

  logUnsaidIntro() {
    const texts = [INTRO.wake.text, INTRO.sit.text];
    if (this.questPlace({ type: 'talk', target: INTRO.point.at })) texts.push(INTRO.point.text);
    for (const text of texts) {
      if (this.intro.said.has(text)) continue;
      this.intro.said.add(text);
      this.logPlayerSay(text);
    }
  },

  pullIntroCamera() {
    const intro = this.intro;
    if (intro.pullAt === null) return;
    const share = Math.min(1, (intro.clock - intro.pullAt) / INTRO.pullSeconds);
    this.setIntroZoom(INTRO.zoom + (intro.zoom - INTRO.zoom) * share * share * (3 - 2 * share));
  },

  introHoldsChapter(key) {
    if (!this.intro || this.intro.phase === 'card') return false;
    this.intro.chapter = key;
    return true;
  },

  introCard() {
    const intro = this.intro;
    this.introPhase('card');
    this.setIntroZoom(intro.zoom);
    intro.pullAt = null;
    if (intro.chapter) this.showChapter(intro.chapter);
    else this.endIntro();
  },

  introCardClosed() {
    if (this.intro && this.intro.phase === 'card') this.endIntro();
  },

  skipIntro() {
    const intro = this.intro;
    if (!intro || intro.phase === 'card') return false;
    const player = this.playerSystem;
    if (player.lying) {
      player.wake();
      player.holdWake(false);
      player.jumpWake(Infinity);
    }
    player.introGoal = null;
    this.speechBubble.clear();
    this.logUnsaidIntro();
    this.introCard();
    return true;
  },

  introKey(evt) {
    if (!this.intro || evt.repeat || NO_SKIP_KEYS.includes(evt.key)) return false;
    evt.preventDefault();
    this.skipIntro();
    return true;
  },

  endIntro() {
    const intro = this.intro;
    this.intro = null;
    this.playerSystem.introGoal = null;
    this.setIntroZoom(intro.zoom);
  },

  setIntroZoom(zoom) {
    if (Math.abs(this.cameraSystem.zoom - zoom) < 1e-3) return;
    this.cameraSystem.setZoom(zoom);
    this.refreshShadowDepth();
  },
};
