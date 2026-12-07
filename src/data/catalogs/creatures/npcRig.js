// Společný rig lidských postav z Meshy (pirát a další): chůze, stání se střídáním klidových animací, sednutí na lavičku
// či židli, spánek na zemi a mluvení. Postava si pošle jména svých animací; o kolik se pánev při sednutí posune dozadu
// nad sedátko, si rig přečte z animace sednutí samotné.
import { randomIn } from '../../../utils/rng.js';
import { findBone, nodeOf, approach, worldScale } from '../../../utils/proceduralRig.js';
import { extractClips, restPose, blendPose } from '../../../utils/clipSampler.js';

const BONES = { hips: 'Hips', feet: ['LeftToeBase', 'RightToeBase'] };
const FEET_MIRROR = [false, true];
const SPEED_FOLLOW = 8;
const LOCO_FOLLOW = 7;
const TURN_SWING = 0.5;
const TURN_CYCLE = 1.2;
const FIDGET_GAP = [6, 16];
const FIDGET_FADE = 0.8;
const SIT_FADE = 0.45;
const SLEEP_FOLLOW = 1.4;
const SLEEP_DOWN = 0.95;
const COUGH_GAP = [12, 30];
const COUGH_FADE = 0.3;
const TALK_FOLLOW = 3;
const TALK_FADE = 0.6;

function smoothStep(value) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

function loopTime(clip, time) {
  return clip ? time % clip.duration : 0;
}

function pick(list) {
  return list.length ? list[Math.floor(Math.random() * list.length)] : null;
}

function flatNames(clips) {
  const names = {};
  for (const [key, value] of Object.entries(clips)) {
    if (Array.isArray(value)) value.forEach((name, index) => { names[`${key}${index}`] = name; });
    else names[key] = value;
  }
  return names;
}

function listOf(clips, spec, key) {
  return (spec.clips[key] || []).map((_, index) => clips[`${key}${index}`]).filter(Boolean);
}

function hipsEnds(clip, hips) {
  const track = clip && hips ? clip.tracks.get(hips) : null;
  const values = track && track.position ? track.position.values : null;
  if (!values || !values.length) return null;
  const first = values[0];
  const last = values[values.length - 1];
  return { first: { x: first.x, z: first.z }, last: { x: last.x, z: last.z } };
}

function build(spec, mesh, skeleton, animationGroups) {
  if (!mesh || !skeleton || !Array.isArray(skeleton.bones)) return null;
  const bones = skeleton.bones;
  const clips = extractClips(animationGroups, flatNames(spec.clips));
  skeleton.returnToRest();
  const wanted = Object.keys(flatNames(spec.clips));
  const missing = wanted.filter((key) => !clips[key]);
  if (missing.length) console.warn(`[${spec.kind}] v modelu chybí animace: ${missing.map((key) => flatNames(spec.clips)[key]).join(', ')}`);
  const node = (name) => nodeOf(findBone(bones, name));
  const nodes = bones.map((bone) => nodeOf(bone)).filter(Boolean);
  const hips = node(BONES.hips);
  const rest = restPose(nodes);
  const base = hips ? rest.get(hips).position : null;
  const down = hipsEnds(clips.sitDown, hips);
  const up = hipsEnds(clips.standUp, hips);
  const seat = base && down ? { x: base.x + down.last.x - down.first.x, z: base.z + down.last.z - down.first.z } : null;
  const shift = (x, z) => ({ node: hips, x, z });
  const scale = worldScale(mesh);
  return {
    spec,
    clips,
    rest,
    pose: restPose(nodes),
    fidgets: listOf(clips, spec, 'fidgets'),
    sitLoops: listOf(clips, spec, 'sitLoops'),
    talks: listOf(clips, spec, 'talks'),
    seatShift: seat && base ? shift(seat.x - base.x, seat.z - base.z) : null,
    downShift: down && base ? shift(base.x - down.first.x, base.z - down.first.z) : null,
    upFrom: up && seat ? { x: seat.x - up.first.x, z: seat.z - up.first.z } : null,
    upTo: up && base ? { x: base.x - up.last.x, z: base.z - up.last.z } : null,
    hips,
    walkCycle: spec.walkCycle * scale,
    feet: BONES.feet.map(node),
    feetMirror: FEET_MIRROR,
    time: Math.random() * 10,
    phase: Math.random(),
    speed: 0,
    loco: 0,
    fidget: null,
    fidgetIn: randomIn(FIDGET_GAP),
    seat: null,
    sleepWeight: 0,
    coughIn: randomIn(COUGH_GAP),
    cough: null,
    talkWeight: 0,
    talkClip: null,
    talkTime: 0,
  };
}

function updateFidget(rig, seconds, calm) {
  if (rig.fidget) {
    rig.fidget.time += seconds;
    if (rig.fidget.time >= rig.fidget.clip.duration || !calm) rig.fidget = null;
    return;
  }
  rig.fidgetIn -= seconds;
  if (!calm || rig.fidgetIn > 0) return;
  rig.fidgetIn = randomIn(FIDGET_GAP);
  const clip = pick(rig.fidgets);
  if (clip) rig.fidget = { clip, time: 0 };
}

function fidgetLayer(rig) {
  const fidget = rig.fidget;
  if (!fidget) return null;
  const weight = smoothStep(Math.min(fidget.time, fidget.clip.duration - fidget.time) / FIDGET_FADE);
  return { clip: fidget.clip, time: fidget.time, weight };
}

function updateSeat(rig, seconds, wantSit, turning) {
  const { clips } = rig;
  if (!rig.seat) {
    if (wantSit && !turning && clips.sitDown && rig.sitLoops.length) rig.seat = { phase: 'down', time: 0, loop: pick(rig.sitLoops) };
    return;
  }
  const seat = rig.seat;
  seat.time += seconds;
  if (seat.phase === 'down' && seat.time >= clips.sitDown.duration) {
    seat.phase = 'loop';
    seat.time = 0;
  }
  if (!wantSit && seat.phase !== 'up') {
    seat.phase = clips.standUp ? 'up' : 'gone';
    seat.time = 0;
  }
  if (seat.phase === 'gone' || (seat.phase === 'up' && seat.time >= clips.standUp.duration)) rig.seat = null;
}

function seatLayers(rig) {
  const seat = rig.seat;
  if (!seat) return [];
  const { clips } = rig;
  if (seat.phase === 'down') {
    const into = smoothStep((seat.time - (clips.sitDown.duration - SIT_FADE)) / SIT_FADE);
    return [
      { clip: clips.sitDown, time: seat.time, weight: 1, shift: rig.downShift },
      { clip: seat.loop, time: 0, weight: into, inPlace: true, shift: rig.seatShift },
    ];
  }
  if (seat.phase === 'loop') return [{ clip: seat.loop, time: loopTime(seat.loop, seat.time), weight: 1, inPlace: true, shift: rig.seatShift }];
  const length = clips.standUp.duration;
  const share = smoothStep(seat.time / length);
  const shift = rig.upFrom && rig.upTo
    ? { node: rig.hips, x: rig.upFrom.x + (rig.upTo.x - rig.upFrom.x) * share, z: rig.upFrom.z + (rig.upTo.z - rig.upFrom.z) * share }
    : null;
  return [
    { clip: clips.standUp, time: seat.time, weight: 1 - smoothStep((seat.time - (length - SIT_FADE)) / SIT_FADE), shift },
    { clip: seat.loop, time: 0, weight: 1 - smoothStep(seat.time / SIT_FADE), inPlace: true, shift: rig.seatShift },
  ];
}

function updateCough(rig, seconds, asleep) {
  if (rig.cough) {
    rig.cough.time += seconds;
    if (rig.cough.time >= rig.clips.cough.duration) rig.cough = null;
    return;
  }
  rig.coughIn -= seconds;
  if (!asleep || rig.coughIn > 0 || !rig.clips.cough || rig.sleepWeight < SLEEP_DOWN) return;
  rig.coughIn = randomIn(COUGH_GAP);
  rig.cough = { time: 0 };
}

function sleepLayers(rig) {
  const { clips } = rig;
  if (rig.sleepWeight < 0.001 || !clips.sleep) return [];
  const layers = [{ clip: clips.sleep, time: loopTime(clips.sleep, rig.time), weight: rig.sleepWeight, inPlace: true }];
  if (rig.cough && clips.cough) {
    const left = clips.cough.duration - rig.cough.time;
    layers.push({ clip: clips.cough, time: rig.cough.time, weight: rig.sleepWeight * smoothStep(Math.min(rig.cough.time, left) / COUGH_FADE), inPlace: true });
  }
  return layers;
}

function updateTalk(rig, seconds, talking) {
  rig.talkWeight = approach(rig.talkWeight, talking ? 1 : 0, seconds, TALK_FOLLOW);
  if (rig.talkWeight < 0.001) {
    rig.talkClip = null;
    return;
  }
  rig.talkTime += seconds;
  if (!rig.talkClip || rig.talkTime >= rig.talkClip.duration) {
    rig.talkClip = pick(rig.talks);
    rig.talkTime = 0;
  }
}

function talkLayer(rig) {
  const clip = rig.talkClip;
  if (!clip) return null;
  const edges = smoothStep(Math.min(rig.talkTime, clip.duration - rig.talkTime) / TALK_FADE);
  return { clip, time: rig.talkTime, weight: rig.talkWeight * edges };
}

function pose(rig, dt, info) {
  if (!rig) return { bob: 0 };
  const mode = info && info.mode ? info.mode : 'idle';
  const moving = Boolean(info && info.moving);
  const turning = Boolean(info && info.turning);
  const seconds = Number.isFinite(dt) && dt > 0 ? dt : 0;
  const asleep = mode === 'sleep';
  rig.time += seconds;

  const travelled = moving && Number.isFinite(info && info.moved) ? Math.max(0, info.moved) : 0;
  rig.speed = approach(rig.speed, seconds > 0 ? travelled / seconds : 0, seconds, SPEED_FOLLOW);
  const stepping = !asleep && !rig.seat && (moving || turning);
  rig.loco = approach(rig.loco, stepping ? (moving ? 1 : TURN_SWING) : 0, seconds, LOCO_FOLLOW);
  const turnStep = !moving && stepping ? TURN_CYCLE * seconds : 0;
  rig.phase = (rig.phase + (rig.speed * seconds) / Math.max(0.01, rig.walkCycle) + turnStep) % 1;

  const wantSit = Boolean(info && info.sit) && !moving && !asleep;
  updateSeat(rig, seconds, wantSit, turning);
  rig.sleepWeight = approach(rig.sleepWeight, asleep && !rig.seat ? 1 : 0, seconds, SLEEP_FOLLOW);
  updateCough(rig, seconds, asleep);
  const standing = !rig.seat && rig.sleepWeight < 0.001;
  const talking = Boolean(info && info.talking) && standing;
  updateTalk(rig, seconds, talking);
  updateFidget(rig, seconds, standing && !talking && !moving && !turning);

  const { clips } = rig;
  blendPose(rig.rest, rig.pose, [
    { clip: clips.stand, time: loopTime(clips.stand, rig.time), weight: 1 },
    fidgetLayer(rig),
    talkLayer(rig),
    { clip: clips.walk, time: loopTime(clips.walk, rig.phase * (clips.walk ? clips.walk.duration : 0)), weight: rig.loco, inPlace: true },
    ...seatLayers(rig),
    ...sleepLayers(rig),
  ].filter(Boolean));
  for (const [node, state] of rig.pose) {
    if (node.rotationQuaternion) node.rotationQuaternion.copyFrom(state.rotation);
    else node.rotationQuaternion = state.rotation.clone();
    node.position.copyFrom(state.position);
  }
  return { bob: 0 };
}

export function createNpcRig(spec) {
  return {
    build: (mesh, skeleton, animationGroups) => build(spec, mesh, skeleton, animationGroups),
    pose,
    busy: (rig) => Boolean(rig && rig.seat),
    dozing: (rig) => Boolean(rig) && rig.sleepWeight >= SLEEP_DOWN,
    summary(rig) {
      if (!rig) return 'bez kostry';
      return `animací ${Object.keys(rig.clips).length}/${Object.keys(flatNames(spec.clips)).length}, sedání ${rig.seatShift ? 'ano' : 'chybí'}`;
    },
  };
}
