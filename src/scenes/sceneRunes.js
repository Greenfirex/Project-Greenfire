// Část herní scény: runový kámen — dotyk runového kamene v krajině ho naučí nové místo, použití kamene nabídne cíl a po chvíli soustředění tam hráče přenese.
// Pohyb nebo zásah soustředění přeruší a kámen zůstane připravený; po cestě musí půl herního dne odpočívat.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { RUNE_INK, RUNE_ITEM, RUNE_PLACES, RUNE_SPARKS, RUNE_TRAVEL } from '../data/catalogs/runes.js';
import { getDecoration } from '../data/catalogs/decorations.js';
import { ITEM_TYPES } from '../data/catalogs/items.js';
import { createSpellFlash } from '../effects/spellFlash.js';
import { createRunePassage } from '../effects/runePassage.js';
import { PLAYER_SCALE } from '../systems/player/playerSystem.js';
import { decoPlacement } from '../utils/decoPlacement.js';
import { CELL_SIZE } from '../utils/gridMath.js';

const UNKNOWN_SIGN = 'V kameni je vytesaný nějaký znak. Nic mi neříká.';
const BODY_LEAVES = { from: 0.3, seconds: 0.45, tall: 2.4, thin: 0.03 };
const VEIL_CLOSES = { from: 0.7, seconds: 0.5 };
const BODY_LANDS = { from: 0.25, seconds: 0.5 };
const VEIL_OPENS = 0.7;
const REST_UNITS = ['hodina', 'hodiny', 'hodin'];

function restText(hours) {
  const whole = Math.max(1, Math.ceil(hours));
  const unit = whole === 1 ? REST_UNITS[0] : whole < 5 ? REST_UNITS[1] : REST_UNITS[2];
  return `${whole} ${unit}`;
}

export default {
  refuseRune(text) {
    this.audioSystem.play('denied');
    this.log.add(text, 'info');
    return false;
  },

  touchRune(place) {
    if (this.inventorySystem.count(RUNE_ITEM) < 1) {
      this.playerSay(UNKNOWN_SIGN);
      return;
    }
    if (!this.runes.attune(place)) {
      this.openRuneTravel();
      return;
    }
    this.audioSystem.play('magicLightUp');
    this.castFades.push(createSpellFlash(this.playerSystem.root, 'rune', RUNE_INK));
    this.log.add(`Runový kámen teď zná místo: ${RUNE_PLACES[place].label}`, 'gain');
    this.toasts.push({ caption: 'Znak se rozsvítil', title: RUNE_PLACES[place].label, tone: 'minor' });
    this.settleQuests();
  },

  runeSpot(place) {
    const entry = ((this.mapLayout && this.mapLayout.decorations) || []).find((item) => {
      const use = item ? getDecoration(item.key)?.use : null;
      return Boolean(use) && use.kind === 'rune' && use.place === place;
    });
    if (!entry) return null;
    const { offsetX, offsetZ, yaw } = decoPlacement(getDecoration(entry.key), entry);
    return { x: entry.cx * CELL_SIZE + offsetX, z: entry.cz * CELL_SIZE + offsetZ, facing: yaw };
  },

  runeHere() {
    const { position } = this.playerSystem.root;
    const station = this.stationSystem.nearestUse('rune', position);
    return station ? station.use.place : null;
  },

  runeRefusal() {
    const player = this.playerSystem;
    if (player.inCombat() || this.creatureSystem.hunterNear(player.root.position, player.level || 0, RUNE_TRAVEL.dangerReach)) return 'Teď se nesoustředíš, poblíž je nepřítel.';
    const wait = this.runes.waitLeft(this.simSystem.time);
    if (wait > 0) return `Runový kámen je vyčerpaný. Znovu ho použiješ za ${restText(wait / this.hourSeconds())}.`;
    if (this.busyForRune()) return 'Nejdřív dokonči, co děláš.';
    return null;
  },

  busyForRune() {
    const player = this.playerSystem;
    return Boolean(this.craftJob || this.meal || this.drink || this.scrollRead || this.castGesture || this.heldBolt || this.drawStrike
      || this.runeCast || this.runeTrip || this.sleep || this.talk || this.playerAttackSystem.pending || player.climb || player.craftPose || player.bed || player.lying);
  },

  openRuneTravel() {
    if (!this.loaded || this.dying || this.paused || this.editor.active || this.inventorySystem.count(RUNE_ITEM) < 1) return false;
    if (!this.runes.places.size) return this.refuseRune('Otáčíš kámen v ruce, ale nic se neděje.');
    if (this.playerSystem.seat) {
      this.playerSystem.standUp();
      return false;
    }
    const refusal = this.runeRefusal();
    if (refusal) return this.refuseRune(refusal);
    const here = this.runeHere();
    const places = Object.keys(RUNE_PLACES).filter((place) => this.runes.knows(place) && this.runeSpot(place));
    if (!places.some((place) => place !== here)) return this.refuseRune('Kámen zatím zná jen tohle místo. Najdi další runové kameny.');
    this.closeOpenWindows();
    this.playerSystem.releaseKeys();
    this.audioSystem.play('windowOpen');
    const cellOf = ({ x, z }) => ({ cx: x / CELL_SIZE, cz: z / CELL_SIZE });
    this.runeWindow.ask({
      island: this.islandPicture(),
      player: cellOf(this.playerSystem.root.position),
      places: places.map((place) => ({ key: place, label: RUNE_PLACES[place].label, here: place === here, ...cellOf(this.runeSpot(place)) })),
      rest: `Potom musí kámen ${restText(RUNE_TRAVEL.cooldownHours)} odpočívat.`,
      onPick: (place) => this.startRuneCast(place),
    });
    return true;
  },

  startRuneCast(place) {
    const refusal = this.runeRefusal();
    if (refusal) return this.refuseRune(refusal);
    if (this.playerSystem.weaponDrawn) this.sheathWeapon();
    if (!this.playerSystem.startCraftPose('scroll')) return false;
    this.audioSystem.play('sixthSenseUp');
    this.runeCast = {
      place,
      left: RUNE_TRAVEL.castSeconds,
      casting: this.spellCasting({ sparks: RUNE_SPARKS }),
      passage: this.openRunePassage(false),
      pose: this.playerSystem.craftPose,
    };
    this.log.add(`Soustředíš se na místo: ${RUNE_PLACES[place].label} (pohyb nebo zásah to přeruší)`, 'action');
    return true;
  },

  openRunePassage(arriving) {
    const { root, level } = this.playerSystem;
    return createRunePassage(this.s, root.position, {
      arriving,
      level: level || 0,
      dayness: this.waterDayness(),
      groundAt: (x, z) => this.standHeightAt(x, z, level || 0),
      onLight: (source, on) => (on ? this.fireLights.add(source) : this.fireLights.remove(source)),
    });
  },

  stretchPlayer(share) {
    const { root } = this.playerSystem;
    if (!root) return;
    const t = Math.max(0, Math.min(1, share));
    const wide = PLAYER_SCALE * (1 - (1 - BODY_LEAVES.thin) * t * t);
    root.scaling.set(wide, PLAYER_SCALE * (1 + BODY_LEAVES.tall * t * t * t), wide);
  },

  shakeForRune(strength) {
    if (this.options.cameraShake) this.cameraSystem.shake(strength, 0.45);
  },

  showRuneRest() {
    const hours = this.runes.waitLeft(this.simSystem.time) / this.hourSeconds();
    this.hotbar.setCooldown(RUNE_ITEM, hours / RUNE_TRAVEL.cooldownHours, `${Math.ceil(hours)} h`);
  },

  updateRuneCast(dt) {
    this.showRuneRest();
    if (this.runes.wake(this.simSystem.time) && this.inventorySystem.count(RUNE_ITEM) > 0) this.log.add('Runový kámen je zase připravený.', 'gain');
    const cast = this.runeCast;
    if (!cast) return;
    if (this.dying || this.playerSystem.craftPose !== cast.pose) {
      this.interruptRune('soustředění přerušeno');
      return;
    }
    cast.left -= dt;
    cast.casting.update(dt, 1 - cast.left / RUNE_TRAVEL.castSeconds);
    cast.passage.update(dt, 1 - cast.left / RUNE_TRAVEL.castSeconds);
    if (cast.left > 0) return;
    cast.passage.strike();
    this.dropRuneCast();
    this.shakeForRune(0.16);
    this.playerSystem.playCastGesture('summon');
    this.audioSystem.play('magicArmorUp');
    this.runeTrip = { place: cast.place, phase: 'leave', age: 0 };
    this.simSystem.setHalted(true);
    this.closeOpenWindows();
    this.playerSystem.releaseKeys();
    this.setHoverHint(null);
    this.runeVeil.start();
  },

  dropRuneCast() {
    if (!this.runeCast) return;
    this.fadeCasting(this.runeCast.casting);
    this.fadeCasting(this.runeCast.passage);
    this.runeCast = null;
  },

  interruptRune(reason) {
    if (!this.runeCast) return;
    const { pose } = this.runeCast;
    this.dropRuneCast();
    if (this.playerSystem.craftPose === pose) this.playerSystem.endCraftPose();
    this.log.add(`${ITEM_TYPES[RUNE_ITEM].displayName}: ${reason}`, 'warn');
  },

  updateRuneTrip(dt) {
    const trip = this.runeTrip;
    if (!trip) return;
    trip.age += dt;
    if (trip.phase === 'leave') {
      this.stretchPlayer((trip.age - BODY_LEAVES.from) / BODY_LEAVES.seconds);
      this.runeVeil.draw(dt, (trip.age - VEIL_CLOSES.from) / VEIL_CLOSES.seconds, 0);
      if (trip.age < RUNE_TRAVEL.leaveSeconds) return;
      this.arriveByRune(trip.place);
      Object.assign(trip, { phase: 'flight', age: 0 });
      return;
    }
    if (trip.phase === 'flight') {
      this.runeVeil.draw(dt, 1, 0);
      if (trip.age < RUNE_TRAVEL.flightSeconds) return;
      Object.assign(trip, { phase: 'land', age: 0 });
      this.castFades.push(this.openRunePassage(true));
      this.shakeForRune(0.12);
      this.audioSystem.play('magicLightUp');
      return;
    }
    this.stretchPlayer(1 - (trip.age - BODY_LANDS.from) / BODY_LANDS.seconds);
    this.runeVeil.draw(dt, 1, trip.age / VEIL_OPENS);
    if (trip.age < RUNE_TRAVEL.landSeconds) return;
    this.endRuneTrip();
    if (this.canAutosave()) this.autosave();
  },

  arriveByRune(place) {
    const spot = this.runeSpot(place);
    if (!spot) return;
    const player = this.playerSystem;
    const x = spot.x + Math.sin(spot.facing) * RUNE_TRAVEL.arriveAhead;
    const z = spot.z + Math.cos(spot.facing) * RUNE_TRAVEL.arriveAhead;
    player.apply({ x, y: this.standHeightAt(x, z, 0, Infinity), z, level: 0, facing: spot.facing, weaponDrawn: false });
    this.refreshShadowDepth();
    this.runes.spend(this.simSystem.time, RUNE_TRAVEL.cooldownHours * this.hourSeconds());
    this.log.add(`Runový kámen tě přenesl: ${RUNE_PLACES[place].label}`, 'action');
  },

  endRuneTrip() {
    if (!this.runeTrip) return;
    this.runeTrip = null;
    this.stretchPlayer(0);
    this.runeVeil.hide();
    this.simSystem.setHalted(this.paused || this.dying);
  },
};
