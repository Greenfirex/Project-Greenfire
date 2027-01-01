// Část herní scény: co je na postavě vidět po lektvaru (vítr za patami, rudá stopa za zbraní, bublinky, jiskření).
// Podobu určuje `look` u efektu lektvaru; léčivý lektvar efekt nemá, ten jen krátce zajiskří.
// Patří ke GameScene (sdílí její this).
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { EFFECTS } from '../data/catalogs/effects.js';

const RAGE_TRAIL = { color: new Color3(1, 0.13, 0.07), alpha: 0.7 };

export default {
  potionLook() {
    return EFFECTS[this.survival.meals.potion?.key]?.look || null;
  },

  updatePotionLook(dt) {
    const { root, handSlot, leftSlot } = this.playerSystem;
    const look = this.dying ? null : this.potionLook();
    this.playerSystem.trailPaint = look === 'rage' ? RAGE_TRAIL : null;
    if (!root || this.paused || this.isLoading || this.editor.active || this.dying) {
      this.potionEffects.rest();
      return;
    }
    const underground = this.playerSystem.level < 0;
    this.potionEffects.update(dt, root.position, {
      look,
      light: underground ? 0.5 : 0.3 + 0.7 * this.waterDayness(),
      hands: [handSlot, leftSlot].filter(Boolean).map((slot) => slot.getAbsolutePosition()),
      striking: this.playerSystem.strikeTimer > 0,
      outdoors: !underground,
    });
  },

  showPotionDrunk(food) {
    if (food.instant) this.potionEffects.burst('heal');
    else if (EFFECTS[food.buff]?.look === 'guard') this.potionEffects.burst('guard');
  },

  showPoisonBlocked() {
    if (this.potionLook() === 'guard') this.potionEffects.burst('blocked');
  },
};
