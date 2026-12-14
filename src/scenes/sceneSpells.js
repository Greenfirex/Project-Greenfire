// Část herní scény: kouzla hráče — postava chvíli čte svitek na místě (kolem rukou jiskří), pak kouzlo naskočí a svitek se spotřebuje.
// Pohyb nebo zásah čtení přeruší a svitek zůstane v batohu.
// Dokud zbroj z kouzla platí, kolem postavy krouží světélka, ztlumená rána problikne skořápkou a po vyprchání zazní zhasnutí.
// Kouzelné světlo vede vedle postavy svítící kouli, šestý smysl zvýrazní věci k sebrání a tvory v okolí.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { ITEM_TYPES, itemSpell } from '../data/catalogs/items.js';
import { getSpell, playerSpellSeconds, spellSummary } from '../data/catalogs/spells.js';
import { PLAYER_BASE_HEIGHT } from '../data/catalogs/modelCatalog.js';
import { createArcaneWard } from '../effects/arcaneWard.js';
import { createSpellCasting } from '../effects/spellCasting.js';
import { createLightOrb } from '../effects/lightOrb.js';
import { createSenseMarks } from '../effects/senseMarks.js';

const SENSE_ENDING_SECONDS = 5;
const SENSE_ENDING_BLINK = 9;
const HIDE_AT_ONCE_SECONDS = 10;

export default {
  readScroll(itemKey) {
    if (!this.loaded || this.dying || this.paused || this.editor.active) return false;
    const spellKey = itemSpell(itemKey);
    const spell = getSpell(spellKey);
    if (!spell || this.inventorySystem.count(itemKey) <= 0) return false;
    if (this.scrollRead || this.meal || this.drink || this.craftJob || this.drawStrike || this.playerAttackSystem.pending) return false;
    if (this.playerSystem.seat) {
      this.playerSystem.standUp();
      return false;
    }
    if (this.playerSystem.weaponDrawn) this.sheathWeapon();
    if (!this.playerSystem.startCraftPose('scroll')) return false;
    const read = ITEM_TYPES[itemKey].read || {};
    const seconds = Math.max(0.1, Number(read.seconds) || 0);
    this.playerSystem.holdScroll(read.hold, spellKey);
    const root = this.playerSystem.root;
    const casting = createSpellCasting(root, [this.playerSystem.handSlot, this.playerSystem.leftSlot]);
    this.scrollRead = { itemKey, spellKey, left: seconds, total: seconds, casting };
    this.log.add(`Čteš: ${ITEM_TYPES[itemKey].displayName} (pohyb nebo zásah to přeruší)`, 'action');
    return true;
  },

  updateScrollRead(dt) {
    this.updateCastFades(dt);
    const read = this.scrollRead;
    if (!read) return;
    if (!this.playerSystem.craftPose || this.dying) {
      this.interruptScroll('čtení přerušeno');
      return;
    }
    read.left -= dt;
    read.casting.update(dt, 1 - read.left / read.total);
    if (read.left > 0) return;
    this.endScrollRead();
    this.playerSystem.endCraftPose();
    if (!this.inventorySystem.remove(read.itemKey, 1)) return;
    const spell = getSpell(read.spellKey);
    this.playerStats.castSpell(read.spellKey);
    this.spellSound(read.spellKey, 'up');
    this.log.add(`Přečteno: ${ITEM_TYPES[read.itemKey].displayName}`, 'action');
    this.log.add(`${spell.label}: ${spellSummary(read.spellKey)} na ${playerSpellSeconds(spell)} s`, 'gain');
    this.refreshInventory();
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
    read.casting.stop();
    this.castFades.push(read.casting);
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
    const shown = this.lightOrb.update(dt, root ? root.position : null, covered ? 0 : this.waterDayness(), Boolean(active));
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
    ];
    return found.map((target) => ({ ...target, strength }));
  },

  clearSensed() {
    this.decoHighlight.clearSense();
    this.creatureSystem.clearSense();
  },

  clearSpellVisuals() {
    this.clearSensed();
    if (this.lightOrb) {
      this.lightOrb.update(HIDE_AT_ONCE_SECONDS, null, 0, false);
      this.fireLights.remove(this.lightOrb.source);
    }
    if (this.senseMarks) this.senseMarks.update(HIDE_AT_ONCE_SECONDS, [], false);
  },

  wardStruck() {
    const ward = this.playerWard;
    if (!ward || !ward.shown) return;
    ward.effect.flash();
    this.spellSound(ward.spellKey, 'hit');
  },
};
