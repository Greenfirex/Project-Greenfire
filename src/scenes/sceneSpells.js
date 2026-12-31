// Část herní scény: kouzla hráče — postava chvíli čte svitek na místě (kolem rukou jiskří i u dvojníka v okně postavy, pod nohama se točí kruh s runami), svitek se spotřebuje, zvedne ruku a kouzlo naskočí.
// Pohyb nebo zásah čtení přeruší a svitek zůstane v batohu; přečtené kouzlo už naskočí, i když se gesto nedokončí.
// Dokud zbroj z kouzla platí, kolem postavy krouží světélka, ztlumená rána problikne skořápkou a po vyprchání zazní zhasnutí.
// Kouzelné světlo vede vedle postavy svítící kouli, šestý smysl zvýrazní věci k sebrání a tvory v okolí.
// Svitky útočných kouzel (oheň, led, blesk) se nečtou, hned se s nimi míří; stará se o ně sceneBolt.js.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { ITEM_TYPES, itemSpell } from '../data/catalogs/items.js';
import { getSpell, playerSpellSeconds, spellSummary, empowerSpell } from '../data/catalogs/spells.js';
import { PLAYER_BASE_HEIGHT } from '../data/catalogs/modelCatalog.js';
import { createArcaneWard } from '../effects/arcaneWard.js';
import { createSpellCasting } from '../effects/spellCasting.js';
import { createLightOrb } from '../effects/lightOrb.js';
import { createSenseMarks } from '../effects/senseMarks.js';
import { createSpellFlash } from '../effects/spellFlash.js';
import { createSpellCircle } from '../effects/spellCircle.js';
import { PORTRAIT_LAYER } from '../systems/player/portraitSystem.js';

const SENSE_ENDING_SECONDS = 5;
const SENSE_ENDING_BLINK = 9;
const HIDE_AT_ONCE_SECONDS = 10;

function together(...effects) {
  return {
    update: (seconds, progress) => effects.forEach((effect) => effect.update(seconds, progress)),
    stop: () => effects.forEach((effect) => effect.stop()),
    done: () => effects.every((effect) => effect.done()),
    dispose: () => effects.forEach((effect) => effect.dispose()),
  };
}

export default {
  readScroll(itemKey) {
    if (!this.loaded || this.dying || this.paused || this.editor.active) return false;
    const spellKey = itemSpell(itemKey);
    const spell = getSpell(spellKey);
    if (!spell || this.inventorySystem.count(itemKey) <= 0) return false;
    if (this.scrollRead || this.castGesture || this.meal || this.drink || this.craftJob || this.drawStrike || this.playerAttackSystem.pending) return false;
    if (this.playerSystem.seat) {
      this.playerSystem.standUp();
      return false;
    }
    if (spell.bolt) return this.aimBolt(itemKey, spellKey);
    if (this.playerSystem.weaponDrawn) this.sheathWeapon();
    if (!this.playerSystem.startCraftPose('scroll')) return false;
    const read = ITEM_TYPES[itemKey].read || {};
    const seconds = Math.max(0.1, Number(read.seconds) || 0);
    this.playerSystem.holdScroll(read.hold, spellKey);
    const casting = together(this.spellCasting(spell), this.spellCircle(spell.ink));
    this.audioSystem.play('scrollRead');
    this.scrollRead = { itemKey, spellKey, left: seconds, total: seconds, casting };
    this.log.add(`Čteš: ${ITEM_TYPES[itemKey].displayName} (pohyb nebo zásah to přeruší)`, 'action');
    return true;
  },

  spellCircle(ink) {
    const { root, level } = this.playerSystem;
    const { x, y, z } = root.position;
    return createSpellCircle(this.s, { x, y, z }, (px, pz) => this.creatureGroundAt(px, pz, level || 0, y), ink.color);
  },

  spellCasting(spell) {
    const player = this.playerSystem;
    const portrait = this.portraitSystem;
    const hands = [player.handSlot, player.leftSlot].filter(Boolean);
    return createSpellCasting(this.s, [
      { holder: player.root, hands },
      { holder: () => portrait.copyOf(player.root), hands: hands.map((hand) => () => portrait.copyOf(hand)), layerMask: PORTRAIT_LAYER },
    ], spell.sparks);
  },

  updateScrollRead(dt) {
    this.spellOrigin = null;
    this.updateCastFades(dt);
    this.updateCastGesture(dt);
    const read = this.scrollRead;
    if (!read) return;
    if (!this.playerSystem.craftPose || this.dying) {
      this.interruptScroll('čtení přerušeno');
      return;
    }
    read.left -= dt;
    const progress = 1 - read.left / read.total;
    read.casting.update(dt, progress);
    this.playerSystem.lightScroll(progress);
    if (read.left > 0) return;
    this.scrollRead = null;
    this.playerSystem.dropScroll();
    this.playerSystem.endCraftPose();
    if (!this.inventorySystem.remove(read.itemKey, 1)) {
      this.fadeCasting(read.casting);
      return;
    }
    this.log.add(`Přečteno: ${ITEM_TYPES[read.itemKey].displayName}`, 'action');
    this.refreshInventory();
    const peak = this.playerSystem.playCastGesture(getSpell(read.spellKey).gesture);
    this.castGesture = { spellKey: read.spellKey, casting: read.casting, left: peak, pose: this.playerSystem.craftPose };
    if (!peak) this.releaseSpell();
  },

  updateCastGesture(dt) {
    const gesture = this.castGesture;
    if (!gesture) return;
    if (this.dying) {
      this.dropCastGesture();
      return;
    }
    gesture.left -= dt;
    gesture.casting.update(dt, 1);
    if (gesture.left > 0 && this.playerSystem.craftPose === gesture.pose) return;
    this.releaseSpell();
  },

  releaseSpell() {
    const { spellKey } = this.castGesture;
    this.dropCastGesture();
    const spell = empowerSpell(getSpell(spellKey), this.playerStats.spellBonus);
    const hand = this.playerSystem.handSlot;
    this.spellOrigin = hand ? hand.getAbsolutePosition().clone() : null;
    this.playerStats.castSpell(spellKey);
    this.spellSound(spellKey, 'up');
    this.flashSpellSign(spellKey);
    this.log.add(`${spell.label}: ${spellSummary(spell)} na ${playerSpellSeconds(spell)} s`, 'gain');
  },

  flashSpellSign(spellKey) {
    const { root } = this.playerSystem;
    if (root) this.castFades.push(createSpellFlash(root, spellKey, getSpell(spellKey).ink));
  },

  dropCastGesture() {
    if (!this.castGesture) return;
    this.fadeCasting(this.castGesture.casting);
    this.castGesture = null;
  },

  fadeCasting(casting) {
    casting.stop();
    this.castFades.push(casting);
  },

  interruptScroll(reason) {
    const read = this.scrollRead;
    if (!read) return;
    this.endScrollRead();
    this.playerSystem.endCraftPose();
    this.log.add(`${ITEM_TYPES[read.itemKey].displayName}: ${reason}`, 'warn');
  },

  endScrollRead() {
    const read = this.scrollRead;
    this.scrollRead = null;
    this.playerSystem.dropScroll();
    this.fadeCasting(read.casting);
  },

  updateCastFades(dt) {
    if (!this.castFades.length) return;
    this.castFades = this.castFades.filter((casting) => {
      casting.update(dt, 0);
      if (!casting.done()) return true;
      casting.dispose();
      return false;
    });
  },

  spellSound(spellKey, kind) {
    const spell = getSpell(spellKey);
    const key = spell && spell.sounds ? spell.sounds[kind] : null;
    if (key) this.audioSystem.play(key);
  },

  wardSpellKey() {
    const active = this.playerStats.spellStates().find((state) => getSpell(state.key).armor > 0);
    return active ? active.key : null;
  },

  updatePlayerWard(dt) {
    const root = this.playerSystem.root;
    const spellKey = this.dying ? null : this.wardSpellKey();
    let ward = this.playerWard;
    if (ward && ward.holder !== root) {
      ward.effect.dispose();
      ward = null;
      this.playerWard = null;
    }
    if (!ward) {
      if (!spellKey || !root) return;
      ward = { holder: root, effect: createArcaneWard(root, PLAYER_BASE_HEIGHT), spellKey, shown: false };
      this.playerWard = ward;
    }
    const on = Boolean(spellKey);
    if (ward.shown && !on) this.spellSound(ward.spellKey, 'fade');
    if (on) ward.spellKey = spellKey;
    ward.shown = on;
    if (on && this.spellOrigin) ward.effect.launch(this.spellOrigin);
    ward.effect.update(dt, on);
  },

  activeSpell(field) {
    if (this.dying || this.editor.active) return null;
    return this.playerStats.spellStates().find((state) => getSpell(state.key)[field]) || null;
  },

  updateSpellLight(dt) {
    const active = this.activeSpell('light');
    if (!this.lightOrb) {
      if (!active) return;
      this.lightOrb = createLightOrb(this.s);
    }
    if (this.lightSpellKey && !active) this.spellSound(this.lightSpellKey, 'fade');
    this.lightSpellKey = active ? active.key : null;
    const root = this.playerSystem.root;
    const covered = this.playerSystem.level < 0 || this.sheltered > 0.5;
    const shown = this.lightOrb.update(dt, root ? root.position : null, covered ? 0 : this.waterDayness(), Boolean(active), this.spellOrigin);
    if (shown) this.fireLights.add(this.lightOrb.source);
    else this.fireLights.remove(this.lightOrb.source);
  },

  updateSpellSense(dt) {
    const active = this.activeSpell('senseRange');
    if (!this.senseMarks) {
      if (!active) return;
      this.senseMarks = createSenseMarks(this.s);
    }
    if (this.senseSpellKey && !active) {
      this.spellSound(this.senseSpellKey, 'fade');
      this.clearSensed();
    }
    this.senseSpellKey = active ? active.key : null;
    if (active) this.senseTargets = this.sensedTargets(getSpell(active.key).senseRange, active.left);
    this.senseMarks.update(dt, this.senseTargets, Boolean(active));
  },

  sensedTargets(range, left) {
    const root = this.playerSystem.root;
    if (!root) return [];
    const strength = left > SENSE_ENDING_SECONDS ? 1 : 0.65 + 0.35 * Math.cos(left * SENSE_ENDING_BLINK);
    const found = [
      ...this.decoHighlight.takeableAround(root.position, range),
      ...this.creatureSystem.senseSpots(root.position, range),
      ...this.bundleSystem.senseAround(root.position, range),
    ];
    return found.map((target) => ({ ...target, strength }));
  },

  clearSensed() {
    this.decoHighlight.clearSense();
    this.creatureSystem.clearSense();
    this.bundleSystem.clearSense();
  },

  clearSpellVisuals() {
    this.hideNightGlow();
    this.clearBolts();
    this.clearSensed();
    if (this.lightOrb) {
      this.lightOrb.update(HIDE_AT_ONCE_SECONDS, null, 0, false);
      this.fireLights.remove(this.lightOrb.source);
    }
    if (this.senseMarks) this.senseMarks.update(HIDE_AT_ONCE_SECONDS, [], false);
  },

  wardStruck(from = null) {
    const ward = this.playerWard;
    if (!ward || !ward.shown) return;
    ward.effect.flash(from);
    this.spellSound(ward.spellKey, 'hit');
  },
};
