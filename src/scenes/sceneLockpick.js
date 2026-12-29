// Část herní scény: páčení zamčených truhel — kdo to neumí nebo nemá čím, jen to v bublině okomentuje, ostatním se u truhly ukáže visací zámek zblízka.
// Svět kolem běží dál: pohyb, zásah nebo Esc páčení ukončí. Povolený zámek truhlu rovnou otevře, a tím zůstane odemčená.
// Pravidla drží LockpickSystem, kreslí LockpickPanel. Patří ke GameScene (sdílí její this).
import { LOCKPICK_ITEM, LOCK_REMARKS, getLock } from '../data/catalogs/locks.js';
import { SKILL_MAX_LEVEL, skillStage, skillStageName } from '../data/catalogs/skills.js';

const LOCK_SKILL = 'lockpicking';
const OPEN_DELAY = 1;
const TEST_PICKS = 10;

export default {
  setupLockpick() {
    this.lockpicking.onEvent = (type) => this.onLockEvent(type);
    this.lockpickPanel.onAim = (angle) => this.lockpicking.aim(angle);
    this.lockpickPanel.onPress = () => this.lockpicking.press();
    this.lockpickPanel.onRelease = () => this.lockpicking.release();
    this.lockpickPanel.onLeave = () => this.endLockpick();
  },

  previewLockpick() {
    const level = (this.skills.levelOf(LOCK_SKILL) + 1) % (SKILL_MAX_LEVEL + 1);
    this.skills.levels[LOCK_SKILL] = level;
    const missing = TEST_PICKS - this.inventorySystem.count(LOCKPICK_ITEM);
    if (missing > 0) this.receiveItems([{ itemKey: LOCKPICK_ITEM, amount: missing }]);
    this.closeLoot();
    this.lootSystem.relock();
    this.refreshSkills();
    this.log.add(`Test · Páčení zámků – ${skillStageName(LOCK_SKILL, level)}, truhly znovu zamčené`, 'info');
  },

  lockRefusal(lock) {
    const level = this.skills.levelOf(LOCK_SKILL);
    if (level < 1) return 'untrained';
    if (level < lock.level) return 'tooHeavy';
    return this.inventorySystem.count(LOCKPICK_ITEM) < 1 ? 'noPicks' : null;
  },

  sayAboutLock(refusal) {
    const lines = LOCK_REMARKS[refusal].filter((text) => text !== this.lastLockRemark);
    this.lastLockRemark = lines[Math.floor(Math.random() * lines.length)];
    this.audioSystem.play('denied');
    this.playerSay(this.lastLockRemark);
  },

  tryLock(box) {
    if (box.def.keyLock) {
      this.playerSystem.faceTo(box.x, box.z);
      this.audioSystem.play('denied');
      this.log.add(box.def.keyLock.note, 'warn');
      return true;
    }
    const lock = getLock(box.entry.lock);
    const { x, z } = box.center || box;
    const refusal = this.lockRefusal(lock);
    if (refusal) {
      this.playerSystem.faceTo(x, z);
      this.sayAboutLock(refusal);
      return true;
    }
    this.beginLootPickup(x, z, () => this.startLockpick(box, lock), null);
    return true;
  },

  startLockpick(box, lock) {
    this.closeOpenWindows();
    this.inputSystem.leftDown = false;
    this.picking = { box, openIn: null };
    const { pickMistakes, pickEase = 0 } = skillStage(LOCK_SKILL, this.skills.levelOf(LOCK_SKILL));
    this.lockpicking.begin(lock, { mistakes: pickMistakes, ease: pickEase });
    this.lockpickPanel.show(box.entry.lock, lock.label);
  },

  endLockpick() {
    if (!this.picking) return false;
    this.picking = null;
    this.lockpicking.end();
    this.lockpickPanel.hide();
    return true;
  },

  onLockEvent(type) {
    this.lockpickPanel.burst(type);
    if (type === 'open') this.picking.openIn = OPEN_DELAY;
    if (type !== 'break') return;
    this.inventorySystem.remove(LOCKPICK_ITEM, 1);
    this.refreshInventory();
    const left = this.inventorySystem.count(LOCKPICK_ITEM);
    this.log.add(left ? `Paklíč se zlomil. Zbývá: ${left}` : 'Zlomil se ti poslední paklíč', 'warn');
  },

  updateLockpick(dt) {
    const { picking } = this;
    if (!picking || this.paused) return;
    const player = this.playerSystem;
    if (player.wantsMove() || player.pickupTimer <= 0 || this.dying || this.editor.active) {
      this.endLockpick();
      return;
    }
    this.lockpicking.update(dt);
    const view = this.lockpicking.view();
    const picks = this.inventorySystem.count(LOCKPICK_ITEM);
    this.lockpickPanel.update(view, picks);
    if (!picks && !view.broken) {
      this.endLockpick();
      return;
    }
    if (picking.openIn === null) return;
    picking.openIn -= dt;
    if (picking.openIn > 0) return;
    this.endLockpick();
    this.log.add('Zámek povolil', 'gain');
    this.lootSystem.open(picking.box);
    this.audioSystem.play(this.boxSound(picking.box, 'open'));
    this.revealBox(picking.box);
  },
};
