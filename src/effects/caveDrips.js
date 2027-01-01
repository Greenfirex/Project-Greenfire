// Kapka vyroste na špičce krápníku, spadne do kaluže a rozstříkne se.
// Stejné kapičky se používají znovu i při přechodu mezi jeskyněmi.
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { Color3 } from '@babylonjs/core/Maths/math.color';

const GRAVITY = 9.81;
const GROW = 0.95;
const RELEASE = 0.06;
const RANGE = 13;
const WAVE_SECONDS = 0.9;

class DropHighlight extends MaterialPluginBase {
  constructor(material) {
    super(material, 'DropHighlight', 200, {}, true, true);
  }

  getCustomCode(stage) {
    if (stage !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_BEFORE_FOG: `
        float facing = max(dot(normalW, viewDirectionW), 0.0);
        float rim = 1.0 - smoothstep(0.12, 0.78, facing);
        float glint = smoothstep(0.83, 0.99, dot(normalW, normalize(viewDirectionW + vec3(0.0, 0.8, 0.0))));
        vec3 reflected = diffuseBase / (vec3(0.55) + diffuseBase);
        color.rgb = mix(color.rgb, reflected, 0.28 * rim + 0.52 * glint);
      `,
    };
  }
}

export default class CaveDrips {
  constructor(scene, onImpact) {
    this.scene = scene;
    this.onImpact = onImpact;
    this.source = this.makeSource();
    this.drops = [this.addDrop()];
    this.used = 0;
  }

  makeSource() {
    const source = CreateSphere('caveDrop', { diameter: 1, segments: 8 }, this.scene);
    const material = new StandardMaterial('terrainCaveDropMat', this.scene);
    material.diffuseColor = new Color3(0.29, 0.39, 0.44);
    material.specularColor = new Color3(0.34, 0.38, 0.4);
    material.specularPower = 48;
    material.alpha = 0.72;
    new DropHighlight(material);
    source.material = material;
    source.isPickable = false;
    source.metadata = { skipShadow: true, noReflection: true };
    source.setEnabled(false);
    return source;
  }

  addDrop() {
    const drop = this.source.createInstance('caveSpray');
    drop.isPickable = false;
    drop.metadata = { skipShadow: true, noReflection: true };
    drop.setEnabled(false);
    return drop;
  }

  show(x, y, z, width, height) {
    let drop = this.drops[this.used];
    if (!drop) {
      drop = this.addDrop();
      this.drops.push(drop);
    }
    this.used++;
    drop.setEnabled(true);
    drop.position.set(x, y, z);
    const camera = this.scene.activeCamera;
    const pixel = (camera.orthoTop - camera.orthoBottom) / this.scene.getEngine().getRenderHeight();
    const scale = Math.min(1.85, Math.max(1, pixel * 85));
    drop.scaling.set(width * scale, height * Math.sqrt(scale), width * scale);
  }

  splash(pool, x, y, z, sprint) {
    pool.ripple = { x, z, at: performance.now() };
    pool.spray = { x, y, z, age: 0, angle: Math.random() * Math.PI * 2, speed: sprint ? 1.6 : 1.25 };
  }

  showSplash(pool, dt) {
    const spray = pool.spray;
    spray.age += dt;
    const { x, y, z, age, angle, speed } = spray;
    if (age >= 2 * speed / GRAVITY) {
      pool.spray = null;
      return;
    }
    for (let i = 0; i < 7; i++) {
      const rise = age * (speed * (1 - 0.1 * (i % 4)) - GRAVITY * age / 2);
      if (rise <= 0) continue;
      const direction = angle + i * 2.4;
      const radius = 0.085 + age * speed * (0.36 + 0.11 * (i % 3));
      this.show(x + Math.cos(direction) * radius, y + rise, z + Math.sin(direction) * radius, 0.023, 0.035);
    }
  }

  update(dt, position, pools, tips, heightAt) {
    if (this.activePools !== pools) {
      for (const pool of this.activePools || []) {
        pool.wave = 0;
        pool.tip = null;
        pool.spray = null;
      }
      this.activePools = pools;
    }
    const previous = this.used;
    this.used = 0;
    let nearby = false;
    if (pools) for (const pool of pools) {
      pool.wave = 0;
      if (pool.spray && position) this.showSplash(pool, dt);
      if (!pool.drip) continue;
      if (!position || Math.hypot(position.x - pool.x, position.z - pool.z) > RANGE) {
        pool.tip = null;
        continue;
      }
      const tip = tips.get(pool.source);
      if (!tip) continue;
      nearby = true;
      if (pool.tip !== tip) {
        pool.tip = tip;
        pool.surface = heightAt(tip.x, tip.z, pool.level);
        pool.fall = Math.sqrt(2 * Math.max(0, tip.y - RELEASE - pool.surface) / GRAVITY);
        pool.time = -GROW - Math.random() * 2;
        pool.angle = Math.random() * Math.PI * 2;
      }
      const falling = pool.time < pool.fall;
      pool.time += dt;
      if (pool.time < -GROW) continue;
      if (pool.time < 0) {
        const growth = 1 + pool.time / GROW;
        const stretch = growth ** 4;
        this.show(tip.x, tip.y - RELEASE * stretch, tip.z, 0.055 * Math.sqrt(growth), RELEASE * (growth + stretch));
      } else if (pool.time < pool.fall) {
        const distance = GRAVITY * pool.time ** 2 / 2;
        this.show(tip.x, tip.y - RELEASE - distance, tip.z, 0.05, 0.12 + pool.time * 0.1);
      } else {
        if (falling) this.onImpact(tip.x - position.x, tip.z - position.z);
        const age = pool.time - pool.fall;
        if (age < 0.24) {
          for (let i = 0; i < 3; i++) {
            const angle = pool.angle + i * 2.094;
            const radius = (0.32 + i * 0.14) * age;
            const rise = age * (1.16 - i * 0.16 - GRAVITY * age / 2);
            if (rise > 0) this.show(tip.x + Math.cos(angle) * radius, pool.surface + rise, tip.z + Math.sin(angle) * radius, 0.024, 0.034);
          }
        }
        pool.wave = Math.max(0, 1 - age / WAVE_SECONDS);
        if (age >= WAVE_SECONDS) {
          pool.time -= 2 + Math.random() * 7;
          pool.angle = Math.random() * Math.PI * 2;
        }
      }
    }
    for (let i = this.used; i < previous; i++) this.drops[i].setEnabled(false);
    return nearby;
  }
}
