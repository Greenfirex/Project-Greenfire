// Papoušci v hejnech — žijí u stromů, posedávají v korunách, na kamenech a v trávě. Jsou jen pro ozdobu.
// Posedávání, let i vyplašení mají společné s ostatními ptáky (BirdFlocks).
import BirdFlocks from './birdFlocks.js';
import { PARROT } from '../../data/catalogs/parrots.js';

const SITE_RANGE = 34;
const MAX_TREES = 7;
const MAX_PERCHES = 5;
const MEADOWS = 5;
const MEADOW_FROM = 4;
const MEADOW_SPREAD = 20;
const LOW_SHARE = 0.65;
const SCARE_LOW = 6.5;
const SCARE_TREE = 12.5;
const SCARE_FIGHT = 15;
const BRUSH_SPACING = 6;

const KIND = { key: 'parrots', name: 'parrot', pose: 'birdPose', height: 0.55, tiltReach: 0.2 };

export default class ParrotSystem extends BirdFlocks {

  constructor(scene) {
    super(scene, KIND, PARROT);
  }

  create(layout, tools) {
    if (!this.prepare(layout, tools)) return;
    const trees = this.placesOf(layout, PARROT.trees, 'tree');
    const perches = this.placesOf(layout, PARROT.perches, 'perch');
    const homes = [];
    for (const spot of this.brushSpots(layout.parrots, PARROT.brushCount)) this.addHome(homes, spot, BRUSH_SPACING);
    this.spreadHomes(homes, trees, PARROT.flockSpacing, layout.seed);
    this.settleHomes(homes, (home, flock) => [
      ...this.near(trees, home, SITE_RANGE, MAX_TREES),
      ...this.near(perches, home, SITE_RANGE, MAX_PERCHES),
      ...this.meadows(home, flock),
    ]);
  }

  meadows(home, flock) {
    return Array.from({ length: MEADOWS }, () => {
      const angle = this.random(flock) * Math.PI * 2;
      const reach = MEADOW_FROM + this.random(flock) * MEADOW_SPREAD;
      return { kind: 'ground', x: home.x + Math.cos(angle) * reach, z: home.z + Math.sin(angle) * reach };
    });
  }

  siteCost(flock) {
    const low = this.random(flock) < LOW_SHARE && !this.quiet;
    return (site) => ((site.kind !== 'tree') === low ? 0 : 1);
  }

  scareRange(parrot, fight) {
    if (fight) return SCARE_FIGHT;
    return parrot.low ? SCARE_LOW : SCARE_TREE;
  }
}
