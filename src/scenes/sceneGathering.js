// Část herní scény: sběr, kácení a těžba — načasování úderu, výnos a obnova sebraných věcí, vybírání truhel (s `keyLock` jen s klíčem; věc s `reading` jde rovnou do zápisků).
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { PLAYER_BASE } from '../data/catalogs/player.js';
import { levelOfEntry } from '../data/maps/areaShape.js';
import { ITEM_TYPES } from '../data/catalogs/items.js';
import { decoRadius } from '../data/catalogs/decorations.js';
import { AUTO_WALK_DONE } from '../systems/player/playerSystem.js';

const IMPACT_DELAY = 0.28;
const LOOT_LEAVE_MARGIN = 1.2;
const LOOT_LEAVE_DISTANCE = PLAYER_BASE.handReach.distance + LOOT_LEAVE_MARGIN;
const REACH = PLAYER_BASE.handReach;
const HAND_RADIUS = 0.06;
const CORPSE_SOUND = 'corpseSearch';
const MISSING_TOOL = { rock: 'Potřebuješ krumpáč', tree: 'Potřebuješ sekeru' };

function staysTaken(def) {
  return Boolean(def.byHand || def.once);
}

function pickedName(def) {
  return def.byHand && def.pickedPart ? ITEM_TYPES[Object.keys(def.gather)[0]].displayName : def.displayName;
}

export default {
  updateGathering(dt) {
    const active = this.loaded && !this.editor.active && !this.dying;
    this.gatherSystem.setPlayer(active ? this.playerSystem : null);
    this.gatherSystem.setTool(this.harvestTool());
    this.gatherSystem.update(dt, active ? this.inputSystem.lastCell : null);
    if (active && this.inputSystem.leftDown) this.holdStrikeReady();
    else this.heldGather = null;
    this.updateGatherImpact(dt);
    this.updateLootPickup(dt);
    this.updateLootWindow();
    this.updateStashWindow();
    this.playerSystem.kneeling = Boolean(this.picking) || (Boolean(this.lootSource) && this.lootWindow.open);
    this.pickupSparkles.update([...this.decoHighlight.pickupCues(), ...this.creatureSystem.corpseCues(), ...this.bundleSystem.pickupCues()]);
  },

  inHandReach(target) {
    const player = this.playerSystem;
    const from = player.root?.position;
    const level = target.level ?? levelOfEntry(target.entry);
    if (!from || level !== player.level || Math.abs(target.y - from.y) > REACH.heightLimit) return false;
    const middle = target.center || target;
    const dx = middle.x - from.x;
    const dz = middle.z - from.z;
    const distance = Math.hypot(dx, dz);
    if (distance > REACH.distance) return false;
    const steps = Math.ceil(distance / (2 * HAND_RADIUS));
    for (let i = 1; i < steps; i++) {
      const x = from.x + dx * i / steps;
      const z = from.z + dz * i / steps;
      if (this.navigation.buildingGapAt(x, z, from.y, level) < HAND_RADIUS) return false;
      if (this.standHeightAt(x, z, level) > from.y + REACH.heightLimit) return false;
      if (this.decoSystem.overlaps(x, z, HAND_RADIUS, level, from.y, target.entry)) return false;
    }
    return true;
  },

  approachByHand(target, distance, act, allowWalk = true) {
    const player = this.playerSystem;
    if (!this.inHandReach(target)) return false;
    const from = player.root.position;
    const { x, z } = target.center || target;
    const away = Math.hypot(from.x - x, from.z - z);
    if (away <= distance + AUTO_WALK_DONE) {
      player.autoWalk = null;
      return act() !== false;
    }
    if (!allowWalk || player.wantsMove()) return false;
    this.approachLoot(x, z, distance, (arrived) => {
      if (!arrived || !this.loaded || this.dying || this.editor.active || !this.inHandReach(target)) return;
      const pos = player.root.position;
      const middle = target.center || target;
      if (Math.hypot(pos.x - middle.x, pos.z - middle.z) > distance + AUTO_WALK_DONE) return;
      act();
    });
    return true;
  },

  lootDistance(target) {
    const from = this.playerSystem.root.position;
    const middle = target.center || target;
    const dx = Math.abs(from.x - middle.x);
    const dz = Math.abs(from.z - middle.z);
    const length = Math.hypot(dx, dz);
    if (!length || !target.halfWidth || !target.halfDepth) return REACH.pickup;
    const edge = length / Math.max(dx / target.halfWidth, dz / target.halfDepth);
    return Math.max(REACH.pickup, Math.max(edge, target.def?.radius || 0) + REACH.standGap);
  },

  openLoot(box) {
    if (this.lootSource && this.lootSource.ref === box) return true;
    if (this.lootSystem.isEmpty(box)) return false;
    return this.approachByHand(box, this.lootDistance(box), () => {
      if (!this.lootSystem.boxes.includes(box) || this.lootSystem.isEmpty(box)) return false;
      return this.lootSystem.isLocked(box) && !this.unlockWithKey(box) ? this.tryLock(box) : this.openBox(box);
    });
  },

  boxKeyReady({ def }) {
    return Boolean(def.keyLock) && this.inventorySystem.count(def.keyLock.key) > 0;
  },

  unlockWithKey(box) {
    if (!this.boxKeyReady(box)) return false;
    const { key } = box.def.keyLock;
    this.inventorySystem.remove(key, 1);
    this.log.add(`Použito: ${ITEM_TYPES[key].displayName}`, 'info');
    this.refreshInventory();
    return true;
  },

  approachLoot(x, z, distance, onArrive) {
    const from = this.playerSystem.root.position;
    const away = Math.hypot(from.x - x, from.z - z);
    if (away <= distance || away < 1e-3) {
      onArrive(true);
      return;
    }
    const share = distance / away;
    this.playerSystem.walkTo(x + (from.x - x) * share, z + (from.z - z) * share, onArrive);
  },

  openBox(box) {
    if (!this.lootSystem.open(box)) return false;
    const middle = box.center || box;
    this.beginLootPickup(middle.x, middle.z, () => this.revealBox(box), this.boxSound(box, 'open'));
    return true;
  },

  revealBox(box) {
    this.lootSystem.swing(box);
    this.showLoot({ kind: 'box', ref: box, x: box.x, z: box.z, title: box.def.displayName });
  },

  lootContents(source) {
    if (source.kind === 'box') return this.lootSystem.contentsOf(source.ref);
    if (source.kind === 'bundle') return this.bundleSystem.contentsOf(source.ref);
    return this.creatureSystem.loot(source.ref) || [];
  },

  takeFromSource(source, itemKey) {
    if (source.kind === 'box') return this.lootSystem.take(source.ref, itemKey);
    if (source.kind === 'bundle') return this.takeBundleItem(source.ref, itemKey);
    return this.creatureSystem.takeLoot(source.ref, itemKey);
  },

  showLoot(source) {
    const root = this.playerSystem.root;
    const opensAt = root ? Math.hypot(root.position.x - source.x, root.position.z - source.z) : 0;
    this.lootSource = { ...source, leaveAt: Math.max(LOOT_LEAVE_DISTANCE, opensAt + LOOT_LEAVE_MARGIN) };
    this.lootWindow.show(source.title, this.lootContents(source));
  },

  boxSound(box, moment) {
    const sounds = box && box.def ? box.def.lootSounds : null;
    return sounds ? sounds[moment] || null : null;
  },

  lootSound(source) {
    if (source.kind === 'box') return this.boxSound(source.ref, 'take');
    return source.kind === 'bundle' ? 'bundleSearch' : CORPSE_SOUND;
  },

  takeLoot(itemKey) {
    const source = this.lootSource;
    if (!source) return;
    const taken = this.takeFromSource(source, itemKey);
    if (taken) {
      this.audioSystem.play(this.lootSound(source));
      this.keepLoot([taken]);
    }
    this.refreshLootWindow();
  },

  takeAllLoot() {
    const source = this.lootSource;
    if (!source) return;
    const taken = [];
    for (const { itemKey } of this.lootContents(source)) {
      const item = this.takeFromSource(source, itemKey);
      if (item) taken.push(item);
    }
    if (taken.length) {
      this.audioSystem.play(this.lootSound(source));
      this.keepLoot(taken);
    }
    this.refreshLootWindow();
  },

  keepLoot(taken) {
    const pages = taken.filter(({ itemKey }) => ITEM_TYPES[itemKey].reading);
    const items = taken.filter((item) => !pages.includes(item));
    if (items.length) this.receiveItems(items);
    if (this.lootSource?.kind === 'box') this.announceNamed(items.map(({ itemKey }) => itemKey));
    for (const { itemKey } of pages) this.readFind(ITEM_TYPES[itemKey].reading);
  },

  refreshLootWindow() {
    const source = this.lootSource;
    if (!source) return;
    const items = this.lootContents(source);
    if (items.length) {
      this.lootWindow.update(items);
      return;
    }
    if (source.kind === 'box') this.syncLootHighlights();
    this.log.add(`Vybráno: ${source.title}`, 'action');
    this.closeLoot();
  },

  closeLoot() {
    const source = this.lootSource;
    this.lootSource = null;
    if (source && source.kind === 'box') {
      const close = this.boxSound(source.ref, 'close');
      if (close && !this.lootSystem.isEmpty(source.ref)) this.audioSystem.play(close);
      this.lootSystem.shut(source.ref);
    }
    if (this.lootWindow.open) this.lootWindow.close();
  },

  updateLootWindow() {
    const source = this.lootSource;
    if (!source) return;
    const root = this.playerSystem.root;
    const away = !root || Math.hypot(root.position.x - source.x, root.position.z - source.z) > source.leaveAt;
    if (away || this.playerSystem.wantsMove() || this.dying || this.editor.active || !this.lootContents(source).length) this.closeLoot();
  },

  beginLootPickup(x, z, onImpact, sound) {
    if (this.lootPickup) this.finishLootPickup();
    this.sheathWeapon('instant');
    this.playerSystem.faceTo(x, z);
    this.playerSystem.pickUp('lootDown');
    this.lootPickup = { left: this.playerSystem.pickupImpactTime(), onImpact, sound };
  },

  updateLootPickup(dt) {
    if (!this.lootPickup) return;
    if (this.playerSystem.wantsMove()) {
      this.lootPickup = null;
      return;
    }
    this.lootPickup.left -= dt;
    if (this.lootPickup.left <= 0) this.finishLootPickup();
  },

  finishLootPickup() {
    const pickup = this.lootPickup;
    this.lootPickup = null;
    this.audioSystem.play(pickup.sound);
    pickup.onImpact();
  },

  syncLootHighlights() {
    for (const box of this.lootSystem.boxes) {
      if (!this.lootSystem.isEmpty(box) || !box.node || !box.node.parent) continue;
      this.decoHighlight.remove(box.cx, box.cz, box.node.parent);
    }
  },

  updateGatherImpact(dt) {
    const pending = this.gatherSystem.pending;
    if (!pending) {
      this.impactTimer = 0;
      return;
    }
    this.impactTimer += dt;
    if (this.impactTimer < (pending.delay || IMPACT_DELAY)) return;
    this.impactTimer = 0;
    const impact = this.gatherSystem.resolvePending();
    if (impact) this.onGatherImpact(impact);
  },

  describeGatherTarget(target) {
    if (target.def.byHand) {
      const count = Object.values(target.def.gather).reduce((sum, n) => sum + n, 0);
      const label = `${target.def.pickedPart ? 'Natrhat' : 'Sebrat'} ${pickedName(target.def)}`;
      return count > 1 ? `${label} (${count} ks)` : label;
    }
    const verb = target.def.kind === 'tree' ? 'Kácet' : 'Těžit';
    return `${verb} ${target.def.displayName} (${target.left}/${target.total})`;
  },

  missingToolHint(cell) {
    if (!cell || this.editor.active || this.playerSystem.weaponDrawn || !this.cellInSight(cell)) return null;
    const item = this.gatherSystem.itemAtCell(cell.cx, cell.cz, cell.point, true);
    const detail = item ? MISSING_TOOL[item.def.kind] : null;
    if (!detail) return null;
    return { detail, inReach: this.inHandReach(item), note: true };
  },

  strikeGather(item, allowWalk = true) {
    const gather = this.gatherSystem;
    if (allowWalk) this.heldGather = null;
    if (gather.pending || gather.cooldown > 0 || !gather.canHarvest(item) || item.left <= 0) return false;
    const distance = Math.max(item.def.byHand ? REACH.pickup : REACH.harvest, decoRadius(item.def) + REACH.standGap);
    return this.approachByHand(item, distance, () => {
      if (!gather.entries.includes(item) || gather.covered(item.entry) || !gather.hitItem(item)) return false;
      this.heldGather = item;
      this.playerStats.spendGather();
      return true;
    }, allowWalk);
  },

  holdStrikeReady() {
    if (!this.heldGather || this.playerSystem.autoWalk) return false;
    if (this.campfireSystem.pending) return false;
    if (this.attackHeld) return false;
    if (this.creatureSystem.hovered || this.creatureSystem.hoveredNpc || this.creatureSystem.hoveredCorpse) return false;
    const gather = this.gatherSystem;
    if (gather.target !== this.heldGather || gather.cooldown > 0 || gather.pending) return false;
    return this.strikeGather(gather.target, false);
  },

  onGatherImpact(result) {
    this.audioSystem.play(result.sound);
    this.wearHarvestTool(result.item);
    if (!result.exhausted) return;
    const isTree = result.item.def.kind === 'tree';
    const cell = { cx: result.item.entry.cx, cz: result.item.entry.cz };
    const yields = this.gatherSystem.takeYield(result.item, !isTree && !result.item.def.pickedPart);
    if (!yields) return;
    if (isTree) {
      const root = this.playerSystem ? this.playerSystem.root : null;
      const fromX = root ? root.position.x : result.item.x + 1;
      const fromZ = root ? root.position.z : result.item.z;
      this.gatherSystem.beginFall(result.item, fromX, fromZ);
    } else {
      this.releaseGatherCell(result.item.anchor, cell, result.item.def);
      const entry = result.item.entry;
      if (staysTaken(result.item.def)) this.harvestSystem.record(cell.cx, cell.cz, entry.key, this.simSystem.time, entry.offsetX, entry.offsetZ);
      if (result.item.def.nestEgg) this.onEggTaken(cell);
    }
    this.refreshGatherTargets();
    this.receiveItems(yields);
  },

  finishFelling(item) {
    const anchor = item ? item.anchor : null;
    if (!anchor || anchor.isDisposed()) return;
    const fall = item.fall || { dirX: 1, dirZ: 0 };
    this.applyFelling(item.entry.cx, item.entry.cz, anchor, item.def, fall, true);
    this.log.add(`Pokáceno: ${item.def.displayName}`, 'action');
    this.refreshGatherTargets();
  },

  applyFelling(cx, cz, anchor, def, dir, record) {
    if (!anchor || anchor.isDisposed() || !def) return;
    if (anchor.metadata && anchor.metadata.stump) return;
    const model = anchor.metadata ? anchor.metadata.model : null;
    if (model && !model.isDisposed()) {
      for (const child of model.getChildMeshes()) this.removeShadowCaster(child);
      model.setEnabled(false);
    }
    const parts = [
      ...this.decoSystem.showStump(anchor, def),
      ...this.decoSystem.showLogs(anchor, def, dir.dirX, dir.dirZ),
    ];
    if (def.tree && def.tree.startsWith('palm')) {
      parts.push(...this.decoSystem.showFronds(anchor, def, dir.dirX, dir.dirZ));
    }
    for (const node of parts) {
      for (const child of node.getChildMeshes()) {
        child.isPickable = false;
        if (def.castsShadow) this.addShadowCaster(child, anchor.parent);
      }
    }
    this.decoHighlight.remove(cx, cz, anchor);
    this.decoSystem.releaseCell(cx, cz, anchor);
    this.gatherSystem.markTaken(anchor);
    if (record) this.fellingSystem.record(cx, cz, def, dir);
  },

  syncFelling() {
    for (const cell of this.fellingSystem.list()) {
      const found = this.decoSystem.entryAt(cell.cx, cell.cz, (def) => def.tree === cell.tree);
      if (!found) {
        this.fellingSystem.drop(cell.cx, cell.cz);
        continue;
      }
      this.applyFelling(cell.cx, cell.cz, found.anchor, found.def, cell, false);
    }
  },

  releaseGatherCell(anchor, cell, def) {
    if (def.pickedPart) {
      this.decoSystem.showPickedPart(anchor, def, false);
    } else {
      if (anchor && !anchor.isDisposed()) anchor.setEnabled(false);
      this.decoSystem.releaseCell(cell.cx, cell.cz, anchor);
    }
    this.decoHighlight.remove(cell.cx, cell.cz, anchor);
    if (this.inputSystem.lastCell && this.inputSystem.lastCell.cx === cell.cx && this.inputSystem.lastCell.cz === cell.cz) {
      this.decoHighlight.setHover(null);
    }
  },

  refreshGatherTargets() {
    this.gatherSystem.setTool(this.harvestTool());
    this.gatherSystem.update(0);
  },

  harvestedEntry(cell) {
    return this.decoSystem.entryAt(cell.cx, cell.cz, (def, entry) => staysTaken(def) && entry && entry.key === cell.key
      && (entry.offsetX || 0) === (cell.offsetX || 0) && (entry.offsetZ || 0) === (cell.offsetZ || 0));
  },

  onEggTaken(cell) {
    if (this.creatureSystem.provoke(cell.cx, cell.cz)) this.log.combat("Koa'tiki si všimli, že jim bereš vejce!", 'warn');
  },

  syncHarvest() {
    for (const cell of this.harvestSystem.list()) {
      const found = this.harvestedEntry(cell);
      if (!found) {
        this.harvestSystem.drop(cell);
        continue;
      }
      this.releaseGatherCell(found.anchor, cell, found.def);
      this.gatherSystem.markTaken(found.anchor);
    }
  },

  updateHarvestRespawns() {
    const ripe = this.harvestSystem.ripe(this.simSystem.time);
    if (!ripe.length) return;
    const names = [];
    for (const cell of ripe) {
      const found = this.harvestedEntry(cell);
      if (found && found.def.once) continue;
      this.harvestSystem.drop(cell);
      if (!found) continue;
      this.restoreHarvested(found, cell);
      names.push(pickedName(found.def));
    }
    if (!names.length) return;
    this.refreshGatherTargets();
    if (names.length === 1) this.log.add(`Znovu vyrostlo: ${names[0]}`, 'info');
    else this.log.add(`Znovu vyrostlo ${names.length} věcí na sběr`, 'info');
  },

  restoreHarvested(found, cell) {
    const anchor = found.anchor;
    if (!anchor || anchor.isDisposed()) return;
    anchor.setEnabled(true);
    const model = anchor.metadata ? anchor.metadata.model : null;
    if (model && !model.isDisposed()) model.setEnabled(true);
    this.decoSystem.showPickedPart(anchor, found.def, true);
    this.gatherSystem.ensureEntry(anchor, true);
    this.decoHighlight.add(found.entry, model, found.def);
  },
};
