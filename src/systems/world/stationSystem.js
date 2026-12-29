// Pracovní místa z dekorací — ponk (otevře výrobu), truhla se skrýší hráče, pec a kovárnu (hoří, jen když se v nich pracuje), lucerny a pochodně v zemi (klik je rozsvítí). Drží, kde stojí,
// zvýrazní kus pod myší a světlům řídí záři, plamen, blikání a teplé světlo (přidělí ho systém světel ohně).
// V přístavu je rozsvěcí a zhasíná lampář podle denní doby; co svítí jinde, se ukládá. Lucerna ve stavbě svítí jen do místnosti.
// Kus s `use.only` je vidět a jde použít, jen když platí jeho podmínka (stejný zápis jako `when` v rozhovorech, ptá se scény).
// Otevřený plamen venku bez střechy (pochodeň v zemi) v bouřce ztlumí; střechu zjistí scéna.
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { levelOfEntry } from '../../data/maps/areaShape.js';
import { FURNITURE_STYLES } from '../../data/catalogs/furniture.js';
import { lampLift } from '../../utils/furnitureFactory.js';
import { fireParticleTexture, fireLayer } from '../../effects/fireParticles.js';
import { torchFlameLayers } from '../../effects/torchFire.js';
import { createFlicker, stepFlicker } from '../../utils/flicker.js';
import { hash01, between } from '../../utils/noise.js';
import { WEATHER_FIRE } from '../../data/catalogs/weather.js';
import {
  OUTLINE_GOLD, OUTLINE_PULSE, OUTLINE_PULSE_SPEED, USE_OUTLINE, USE_PICK_RADIUS, USE_PICK_HEIGHT, USE_REACH, USE_REACH_HEIGHT,
} from '../../utils/outlineStyle.js';

const FLICKER_SECONDS = 0.15;
const LAMP_FADE_SECONDS = 0.3;

function stationId(entry) {
  return [entry.cx, entry.cz, levelOfEntry(entry), entry.deck || '', entry.offsetX || 0, entry.offsetZ || 0].join('|');
}

export default class StationSystem {

  constructor(scene) {
    this.s = scene;
    this.stations = [];
    this.litIds = new Set();
    this.openDoors = new Set();
    this.unlitIds = new Set();
    this.onDoorsChanged = null;
    this.hasKey = null;
    this.runeLit = null;
    this.allowed = null;
    this.hovered = null;
    this.dayness = 1;
    this.time = 0;
    this.onLightSource = null;
    this.roomOf = null;
    this.lamplighterAt = null;
    this.roomBoxOf = null;
    this.shelterAt = null;
    this.storm = 0;
  }

  setRain(rain) {
    this.storm = Math.max(0, Math.min(1, (rain - WEATHER_FIRE.fullRain) / (1 - WEATHER_FIRE.fullRain)));
  }

  stormDim(station) {
    const lamp = station.lamp;
    if (!lamp.fire || station.level < 0 || this.storm <= 0) return 1;
    if (lamp.roofed === undefined) lamp.roofed = Boolean(this.shelterAt && this.shelterAt(station));
    return lamp.roofed ? 1 : 1 - WEATHER_FIRE.stormDim * this.storm;
  }

  dimFlame(lamp, dim) {
    if (!lamp.fire || lamp.fire.dim === dim) return;
    lamp.fire.dim = dim;
    lamp.fire.layers.forEach((layer, index) => {
      layer.emitRate = lamp.fire.rates[index] * dim;
    });
  }

  add(anchor, node, def, entry) {
    if (!def || !def.use) return;
    const id = stationId(entry);
    const old = this.stations.find((station) => station.id === id);
    if (old) this.drop(old);
    const station = { id, use: def.use, anchor, node, work: null, meshes: [], outline: [], rune: null, lamp: null, x: 0, y: 0, z: 0, level: levelOfEntry(entry) };
    for (const mesh of node.getChildMeshes()) {
      mesh.isPickable = true;
      mesh.metadata = { ...(mesh.metadata || {}), station };
      station.meshes.push(mesh);
      if (mesh.name.endsWith('_rune')) station.rune = mesh;
      else station.outline.push(mesh);
    }
    if (def.use.kind === 'barredDoor') this.setDoorPose(station);
    if (def.use.kind === 'lamp' && entry.lit && !this.unlitIds.has(id)) this.litIds.add(id);
    if (def.use.kind === 'lamp' || def.lamp) this.addLamp(station, node, def.furniture ? def.furniture.kind : 'lantern', def.lamp);
    this.place(station);
    this.refreshShown(station);
    this.stations.push(station);
  }

  shown(station) {
    return !station.use.only || !this.allowed || this.allowed(station.use.only);
  }

  refreshShown(station) {
    if (!station.use.only) return;
    const shown = this.shown(station);
    if (station.node.isEnabled(false) !== shown) station.node.setEnabled(shown);
  }

  addLamp(station, node, kind, height) {
    const style = FURNITURE_STYLES[kind];
    const lift = height || lampLift(kind);
    const scale = node.scaling.y || 1;
    const lamp = { style, glow: 0, lit: this.litIds.has(station.id), lift: lift.light * scale, flameLift: lift.flame * scale, at: lift.at || null, fire: null, lighter: undefined, wanted: false };
    if (style.fire) lamp.fire = this.makeFire(station, 'stationFlame', (name, emitter, texture) => torchFlameLayers(this.s, name, emitter, texture));
    if (style.candleFlame) {
      const cfg = style.candleFlame;
      lamp.candle = this.makeFire(station, 'stationCandle', (name, emitter, texture) => [fireLayer(this.s, name, emitter, texture, cfg, new Vector3(0, cfg.lift, 0))]);
    }
    lamp.glow = lamp.lit ? 1 : 0;
    lamp.flicker = createFlicker(1 - style.light.flicker, 1, FLICKER_SECONDS);
    lamp.source = {
      x: 0, y: 0, z: 0, intensity: 0, color: Color3.FromArray(style.light.color), range: style.light.range,
      shadow: style.light.shadow || 'need', level: station.level, refresh: 0, dirty: true, own: station.meshes, far: false, room: null,
      halo: style.halo ? { ...style.halo, full: style.light.night } : null,
    };
    station.lamp = lamp;
    if (this.onLightSource) this.onLightSource(lamp.source, true);
  }

  makeFire(station, prefix, layersOf) {
    if (!this.fireTexture) this.fireTexture = fireParticleTexture(this.s, 'stationFireTexture');
    const emitter = new TransformNode(`${prefix}_${station.id}`, this.s);
    emitter.metadata = { particleLevel: station.level, staysInPlace: true };
    const layers = layersOf(`${prefix}_${station.id}`, emitter, this.fireTexture);
    return { emitter, layers, rates: layers.map((layer) => layer.emitRate), dim: 1, burning: false };
  }

  flamesOf(lamp) {
    return [lamp.fire, lamp.candle].filter(Boolean);
  }

  setFire(lamp, on) {
    for (const fire of this.flamesOf(lamp)) {
      if (fire.burning === on) continue;
      fire.burning = on;
      for (const layer of fire.layers) {
        if (on) layer.start();
        else layer.stop();
      }
    }
  }

  partSpot(station, at) {
    if (!at) return { x: station.x, z: station.z };
    station.anchor.computeWorldMatrix(true);
    const spot = Vector3.TransformCoordinates(new Vector3(at[0], 0, at[1]), station.node.computeWorldMatrix(true));
    return { x: spot.x, z: spot.z };
  }

  place(station) {
    const at = station.anchor.position;
    if (station.x === at.x && station.y === at.y && station.z === at.z) return;
    station.x = at.x;
    station.y = at.y;
    station.z = at.z;
    station.work = this.partSpot(station, station.use.at);
    if (!station.lamp) return;
    const fireAt = this.partSpot(station, station.lamp.at);
    station.lamp.source.x = fireAt.x;
    station.lamp.source.y = at.y + station.lamp.lift;
    station.lamp.source.z = fireAt.z;
    station.lamp.source.dirty = true;
    station.lamp.roofed = undefined;
    for (const fire of this.flamesOf(station.lamp)) fire.emitter.position = new Vector3(fireAt.x, at.y + station.lamp.flameLift, fireAt.z);
  }

  drop(station) {
    if (station.lamp) {
      if (this.onLightSource) this.onLightSource(station.lamp.source, false);
      for (const fire of this.flamesOf(station.lamp)) {
        for (const layer of fire.layers) layer.dispose(false);
        fire.emitter.dispose();
      }
    }
    if (this.hovered === station) this.hovered = null;
    this.stations = this.stations.filter((other) => other !== station);
  }

  sync() {
    for (const station of this.stations.slice()) {
      if (station.anchor.isDisposed()) this.drop(station);
    }
  }

  doorOpen(entry) {
    return this.openDoors.has(stationId(entry));
  }

  setDoorPose(station) {
    const open = this.openDoors.has(station.id);
    const scale = station.node.scaling.x;
    station.node.rotation.y = open ? -Math.PI / 2 : 0;
    station.node.position.set(open ? -0.94 * scale : 0, 0, open ? scale : 0);
  }

  canUnbar(station, position) {
    if (station.use.key) return Boolean(this.hasKey?.(station.use.key));
    const yaw = station.anchor.rotation.y;
    return (position.x - station.x) * Math.sin(yaw) + (position.z - station.z) * Math.cos(yaw) < 0;
  }

  unbar(station, position) {
    if (this.openDoors.has(station.id) || !this.canUnbar(station, position)) return false;
    this.openDoors.add(station.id);
    this.setDoorPose(station);
    if (this.onDoorsChanged) this.onDoorsChanged();
    return true;
  }

  at(pointerX, pointerY, point, level) {
    const list = this.stations.filter(station => station.level === level && this.shown(station) && !this.openDoors.has(station.id) && !station.anchor.metadata.entry.keepLit);
    if (!list.length) return null;
    const hit = this.s.pick(pointerX, pointerY, (mesh) => Boolean(mesh.metadata && mesh.metadata.station) && mesh.isEnabled());
    if (hit && hit.hit && hit.pickedMesh && list.includes(hit.pickedMesh.metadata.station)) return hit.pickedMesh.metadata.station;
    if (!point) return null;
    let best = null;
    let bestGap = USE_PICK_RADIUS;
    for (const station of list) {
      if (!station.anchor.isEnabled() || Math.abs(point.y - station.y) > USE_PICK_HEIGHT) continue;
      const gap = Math.hypot(point.x - station.x, point.z - station.z);
      if (gap > bestGap) continue;
      best = station;
      bestGap = gap;
    }
    return best;
  }

  inReach(station, position) {
    return Boolean(station && position)
      && Math.hypot(position.x - station.x, position.z - station.z) <= USE_REACH
      && Math.abs(position.y - station.y) <= USE_REACH_HEIGHT
      && (!this.roomOf || this.roomOf(station) === this.roomOf(position));
  }

  nearestUse(kind, position) {
    let best = null;
    let bestDist = Infinity;
    for (const station of this.stations) {
      if (station.use.kind !== kind || !this.inReach(station, position)) continue;
      const dist = Math.hypot(position.x - station.x, position.z - station.z);
      if (dist < bestDist) {
        best = station;
        bestDist = dist;
      }
    }
    return best;
  }

  hint(station, position) {
    if (station.use.kind === 'barredDoor' && !this.canUnbar(station, position)) {
      return station.use.key ? 'zamčeno · chybí klíč od krysí mříže' : 'zavřeno z druhé strany';
    }
    if (!station.lamp || !station.use.onHint) return station.use.hint;
    return station.lamp.lit ? station.use.offHint : station.use.onHint;
  }

  toggleLamp(station) {
    const lamp = station && station.lamp;
    if (!lamp) return false;
    lamp.lit = !lamp.lit;
    lamp.source.dirty = true;
    if (lamp.lighter) return lamp.lit;
    if (station.anchor.metadata.entry.lit) {
      if (lamp.lit) this.unlitIds.delete(station.id);
      else this.unlitIds.add(station.id);
    }
    if (lamp.lit) this.litIds.add(station.id);
    else this.litIds.delete(station.id);
    return lamp.lit;
  }

  setWorkFire(active) {
    for (const station of this.stations) {
      if (!station.lamp || station.use.kind === 'lamp' || station.use.kind === 'rune' || station.lamp.lit === (station === active)) continue;
      station.lamp.lit = station === active;
      station.lamp.source.dirty = true;
    }
  }

  nearestFire(x, z, level) {
    let best = Infinity;
    for (const station of this.stations) {
      const fire = station.lamp && station.lamp.fire;
      if (!fire || !fire.burning || station.level !== level) continue;
      best = Math.min(best, Math.hypot(station.x - x, station.z - z));
    }
    return best;
  }

  setHover(station) {
    this.hovered = station || null;
  }

  setDayness(value) {
    this.dayness = Math.max(0, Math.min(1, value));
  }

  update(dt, shadowsMoved = false) {
    this.time += dt;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * OUTLINE_PULSE_SPEED);
    for (const station of this.stations) {
      if (station.anchor.isDisposed()) continue;
      this.refreshShown(station);
      this.place(station);
      const lit = station === this.hovered;
      for (const mesh of station.outline) {
        mesh.renderOutline = lit;
        if (!lit) continue;
        mesh.outlineColor = OUTLINE_GOLD;
        mesh.outlineWidth = USE_OUTLINE + OUTLINE_PULSE * pulse;
      }
      if (station.lamp) this.updateLamp(station, dt, shadowsMoved);
    }
  }

  lightRune(station) {
    const lit = Boolean(this.runeLit && this.runeLit(station.use.place));
    if (station.rune && station.rune.isEnabled(false) !== lit) station.rune.setEnabled(lit);
    if (station.lamp.lit === lit) return;
    station.lamp.lit = lit;
    station.lamp.source.dirty = true;
  }

  planLamp(station) {
    const lamp = station.lamp;
    const room = this.roomOf ? this.roomOf(station) : null;
    lamp.source.room = room && this.roomBoxOf ? this.roomBoxOf(room) : null;
    lamp.source.far = station.level >= 0 && (!room || Boolean(lamp.source.room));
    const plan = this.lamplighterAt && station.use.kind === 'lamp' ? this.lamplighterAt(station) : null;
    lamp.lighter = plan ? between(plan.dayness, hash01(station.x, station.z)) : null;
    if (!lamp.lighter) return;
    this.litIds.delete(station.id);
    lamp.wanted = this.dayness < lamp.lighter;
    lamp.lit = lamp.wanted;
    lamp.glow = lamp.lit ? 1 : 0;
    lamp.source.dirty = true;
  }

  updateLamp(station, dt, shadowsMoved) {
    const lamp = station.lamp;
    if (station.use.kind === 'rune') this.lightRune(station);
    const light = lamp.style.light;
    if (shadowsMoved) lamp.source.dirty = true;
    if (lamp.lighter === undefined) this.planLamp(station);
    if (lamp.lighter && (this.dayness < lamp.lighter) !== lamp.wanted) {
      lamp.wanted = !lamp.wanted;
      lamp.lit = lamp.wanted;
      lamp.source.dirty = true;
    }
    const target = lamp.lit ? 1 : 0;
    const step = Math.max(0, dt) / LAMP_FADE_SECONDS;
    lamp.glow = target > lamp.glow ? Math.min(target, lamp.glow + step) : Math.max(target, lamp.glow - step);
    const flicker = stepFlicker(lamp.flicker, dt);
    const night = station.level < 0 ? 1 : 1 - this.dayness;
    const dim = this.stormDim(station);
    this.dimFlame(lamp, dim);
    lamp.source.intensity = (light.day + (light.night - light.day) * night) * lamp.glow * flicker * dim;    this.setFire(lamp, lamp.lit && station.anchor.isEnabled());
  }

  serialize() {
    return { lit: [...this.litIds], unlit: [...this.unlitIds], openDoors: [...this.openDoors] };
  }

  defaultState() {
    return { lit: [], unlit: [], openDoors: [] };
  }

  apply(data) {
    const ids = list => new Set(Array.isArray(list) ? list.filter(id => typeof id === 'string') : []);
    this.litIds = ids(data?.lit);
    this.unlitIds = ids(data?.unlit);
    this.openDoors = ids(data?.openDoors);
    if (this.onDoorsChanged) this.onDoorsChanged();
    for (const station of this.stations) {
      if (station.use.kind === 'barredDoor') this.setDoorPose(station);
      if (station.anchor.metadata.entry.lit && !this.unlitIds.has(station.id)) this.litIds.add(station.id);
      if (!station.lamp || station.lamp.lighter) continue;
      station.lamp.lit = this.litIds.has(station.id);
      station.lamp.glow = station.lamp.lit ? 1 : 0;
      station.lamp.source.dirty = true;
    }
  }
}
