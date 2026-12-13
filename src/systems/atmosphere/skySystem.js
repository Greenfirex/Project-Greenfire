// Obloha kolem scény — bez textury, slunce se hýbe podle denní doby.
// Dává vodě skutečný odraz nebe a nahrazuje jednobarevné pozadí. Za oblačna zešedne a ztmavne, při blesku se rozsvítí.
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { SkyMaterial } from '@babylonjs/materials/sky/skyMaterial';

const NIGHT_LUMINANCE = 0.14;
const DAY_LUMINANCE = 1.17;
const CLEAR_TURBIDITY = 8;
const CLEAR_RAYLEIGH = 2;
const HORIZON_COLOR = new Color3(0.55, 0.7, 0.92);

export default class SkySystem {

  constructor(scene) {
    this.s = scene;
    this.skybox = null;
    this.material = null;
    this.dayness = 1;
    this.cloud = 0;
    this.look = null;
    this.flash = 0;
  }

  create() {
    if (this.skybox) return this.skybox;
    const material = new SkyMaterial('skyMat', this.s);
    material.backFaceCulling = false;
    material.fogEnabled = false;
    material.useSunPosition = true;
    material.turbidity = CLEAR_TURBIDITY;
    material.rayleigh = CLEAR_RAYLEIGH;
    material.mieCoefficient = 0.012;
    material.mieDirectionalG = 0.85;
    material.luminance = 1;
    material.dithering = true;
    material.distance = 1000;
    const skybox = CreateBox('skyBox', { size: 1200 }, this.s);
    skybox.material = material;
    skybox.infiniteDistance = true;
    skybox.isPickable = false;
    this.skybox = skybox;
    this.material = material;
    return skybox;
  }

  setDayness(value, sunLight = null) {
    if (!this.material) return;
    this.dayness = Math.max(0, Math.min(1, Number(value) || 0));
    this.applyLook();
    const source = sunLight && sunLight.direction
      ? sunLight.direction.scale(-1)
      : sunLight && sunLight.position ? sunLight.position.clone() : null;
    if (source && source.lengthSquared() > 0) {
      this.material.sunPosition = source.normalize().scale(this.material.distance);
    }
  }

  setWeather(cloud, look) {
    this.cloud = Math.max(0, Math.min(1, cloud));
    this.look = look;
    this.applyLook();
  }

  setFlash(amount) {
    this.flash = Math.max(0, Math.min(1, Number(amount) || 0));
    this.applyLook();
  }

  applyLook() {
    if (!this.material) return;
    const cloud = this.look ? this.cloud : 0;
    const dim = 1 - cloud * (this.look ? this.look.skyDim : 0);
    this.material.luminance = (NIGHT_LUMINANCE + (DAY_LUMINANCE - NIGHT_LUMINANCE) * this.dayness) * dim;
    if (!this.look) return;
    this.material.luminance += this.look.flashSky * this.flash;
    this.material.turbidity = CLEAR_TURBIDITY + (this.look.turbidity - CLEAR_TURBIDITY) * cloud;
    this.material.rayleigh = CLEAR_RAYLEIGH + (this.look.rayleigh - CLEAR_RAYLEIGH) * cloud;
  }

  tint() {
    const luminance = this.material ? this.material.luminance : DAY_LUMINANCE;
    const brightness = Math.max(0.12, Math.min(1, luminance / DAY_LUMINANCE));
    return new Color3(
      HORIZON_COLOR.r * brightness,
      HORIZON_COLOR.g * brightness,
      HORIZON_COLOR.b * brightness,
    );
  }
}
