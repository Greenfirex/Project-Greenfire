// Společný rig lidských postav z Meshy (pirát a další): chůze (s `run: { cycle, from, full }` a animací `run` přejde od rychlosti `from` do běhu), stání se střídáním klidových animací, sednutí na lavičku
// či židli, spánek na zemi nebo v posteli (lehnutí, spánek, vstávání) a mluvení. Postava si pošle jména svých animací;
// o kolik se pánev při sednutí posune nad sedátko a jak navázat lehnutí, spánek a vstávání, si rig přečte z animací samotných.
// Ve spánku ohlásí zvuky `snore` a `cough` (zazní, jen když je postava má v `sounds`). Práci u ohně (`chore`: `feed` přiložení,
// `light` zapálení) přehraje jednou celou; kdy oheň opravdu chytne, hlídá systém tvorů podle délky animace (`choreLength`).
// Boj (`weapon`, animace `draw`, `stance`, útoky z `fight.attacks`, `kneel`, `flinch`) popisuje pole `fight` v README tvorů; kopí v ruce míří kód (`aimSpear`).
// `standUpEnd` (sekundy) utne vstávání ze sedu dřív, když animace na konci zbytečně dlouho stojí.
// `lean` (předklon, rozteč rukou, zápěstí nad deskou) opře postavu na místě u pultu oběma rukama o desku; při řeči zůstane opřená levou a pravou gestikuluje.
// `fish` (pohyb s prutem a jeho čas) postaví postavu k rybaření; kde prut prochází pěstí a kam míří, si scéna přečte z `rig.rod`.
// `hands` (bez vlastních animací) umožní bušit kladivem a nést bednu, ruce počítá workHold.js; předměty kreslí `sceneCampLife.js` podle `rig.hammer` a `rig.load`. `belly` je, o kolik metrů dál od těla ji drží postava s břichem.
// `drink` dá při pití vsedě do ruky předmět z `held` (láhev); systém tvorů pití vypne, dokud postava nesmí pít (`info.drink`).
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { randomIn } from '../../../utils/rng.js';
import { findBone, nodeOf, approach, worldScale, reachLimb, turnNodeToward } from '../../../utils/proceduralRig.js';
import { holdRod, rodArms } from '../../../utils/rodHold.js';
import { carryLoad, hammerBeat, swingHammer } from '../../../utils/workHold.js';
import { ROD_MOTIONS, rodAim } from '../fishing.js';
import { extractClips, restPose, blendPose } from '../../../utils/clipSampler.js';

const REVEAL_SECONDS = 10;
const BONES = { hips: 'Hips', head: 'Head', forearm: 'RightForeArm', feet: ['LeftToeBase', 'RightToeBase'], limbs: [
    { upper: 'LeftArm', tips: ['LeftHandMiddle3'], margin: 0.04 },
    { upper: 'RightArm', tips: ['RightHandMiddle3'], margin: 0.04 },
    { upper: 'LeftUpLeg', tips: ['LeftFoot', 'LeftToe_end'], margin: 0.12, onlyUp: true },
    { upper: 'RightUpLeg', tips: ['RightFoot', 'RightToe_end'], margin: 0.12, onlyUp: true },
  ],
};
const LEAN_ARMS = [{ name: 'Left', side: -1 }, { name: 'Right', side: 1 }];
const LEAN_SPINE = ['Spine02', 'Spine01', 'Spine'];
const LEAN_FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'];
const LEAN_FOLLOW = 3;
const LEAN_NOD = 0.7;
const FEET_MIRROR = [false, true];
const SPEED_FOLLOW = 8;
const LOCO_FOLLOW = 7;
const TURN_SWING = 0.5;
const TURN_CYCLE = 1.2;
const FIDGET_GAP = [6, 16];
const FIDGET_FADE = 0.8;
const LOOK_DELAY = [0.2, 0.6];
const LOOK_HOLD = [1.4, 3];
const LOOK_BREAK = [4, 9];
const LOOK_LIMIT = Math.PI / 3;
const LOOK_PITCH = 25 * Math.PI / 180;
const SIT_FADE = 0.45;
const SLEEP_FOLLOW = 1.4;
const SLEEP_DOWN = 0.95;
const COUGH_GAP = [12, 30];
const SNORE_GAP = [9, 16];
const COUGH_FADE = 0.3;
const TALK_FOLLOW = 3;
const TALK_FADE = 0.6;
const BED_FADE = 0.5;
const CHORE_FADE = 0.35;
const FISH_FOLLOW = 4;
const FISH_FADE = 0.25;
const FISH_AIM_FOLLOW = 14;
const HAMMER_FOLLOW = 5;
const LOAD_FOLLOW = 6;
const HAMMER_REST = { swing: 1, first: 0, struck: 0 };
const STANCE_FOLLOW = 5;
const DRAW_FADE = 0.25;
const DRAW_HOLD = 0.5;
const FLINCH_FADE = 0.1;
const STRIKE_FADE = 0.12;
const SPEAR_FOLLOW = 12;
const SPEAR_CARRY_RISE = 0.9;
const SPEAR_STRIKE_FOLLOW = 25;
const SPEAR_WINDUP = 0.35;
const SPEAR_SWEEP_PITCH = -0.15;
const SPEAR_THRUST_PITCH = -0.05;
const SPEAR_DRAW_FOLLOW = 5;
const BED_REACH_FROM = { down: 0.2, up: 0.05 };
const UP = Vector3.Up();
const armVector = new Vector3();
const armUp = new Vector3();
const armAxis = new Vector3();
const armTurn = new Quaternion();
const armTest = new Vector3();
const spearTarget = new Vector3();
const spearLocal = new Vector3();
const spearInverse = new Matrix();
const spearTurn = new Quaternion();
const spearBase = new Vector3();
const spearBack = new Vector3();
const spearArm = new Vector3();
const spearFree = new Vector3();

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

function hipsKey(clip, hips, last) {
  const track = clip && hips ? clip.tracks.get(hips) : null;
  if (!track || !track.position || !track.rotation) return null;
  const pick = (values) => values[last ? values.length - 1 : 0];
  return { position: pick(track.position.values), rotation: pick(track.rotation.values) };
}

function axisYaw(rotation, axis) {
  const out = new Vector3();
  axis.rotateByQuaternionToRef(rotation, out);
  return Math.atan2(out.x, out.z);
}

function turnFlat(x, z, yaw) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: x * c + z * s, z: -x * s + z * c };
}

function lyingPose(key, goalYaw, goal) {
  const yaw = goalYaw - axisYaw(key.rotation, Vector3.Up());
  const turned = turnFlat(key.position.x, key.position.z, yaw);
  return { yaw, x: goal.x - turned.x, z: goal.z - turned.z, raise: goal.y - key.position.y };
}

function bedPlan(spec, clips, hips, base) {
  const lieEnd = hipsKey(clips.lieDown, hips, true);
  const sleepStart = hipsKey(clips.sleep, hips, false);
  const wakeStart = hipsKey(clips.wakeUp, hips, false);
  const wakeEnd = hipsKey(clips.wakeUp, hips, true);
  const stand = hipsKey(clips.stand, hips, false);
  if (!spec.bed || !lieEnd || !sleepStart || !wakeStart || !wakeEnd || !stand || !base) return null;
  const { turn, slide } = spec.bed;
  const goal = { x: lieEnd.position.x + slide[0], y: lieEnd.position.y + spec.bed.lift, z: lieEnd.position.z + slide[1] };
  const headYaw = axisYaw(lieEnd.rotation, Vector3.Up()) + turn;
  const wake = lyingPose(wakeStart, headYaw, goal);
  const risePivot = { x: wakeEnd.position.x, z: wakeEnd.position.z };
  const end = riseShift(wake, risePivot, spec.bed.rise, 1);
  const yaw = axisYaw(wakeEnd.rotation, Vector3.Forward()) + end.yaw - axisYaw(stand.rotation, Vector3.Forward());
  const rest = turnFlat(base.x, base.z, yaw);
  const stood = turnFlat(risePivot.x, risePivot.z, end.yaw);
  return {
    floor: null,
    clips: { down: clips.lieDown, up: clips.wakeUp },
    lieY: lieEnd.position.y,
    pivot: { x: lieEnd.position.x, z: lieEnd.position.z },
    risePivot,
    sleep: lyingPose(sleepStart, headYaw, goal),
    wake,
    leave: { x: stood.x + end.x - rest.x, z: stood.z + end.z - rest.z, yaw },
  };
}

function floorPlan(spec, clips, hips, base) {
  const floor = spec.bed && spec.bed.floor;
  const lieEnd = hipsKey(clips.lieFloor, hips, true);
  const sleepStart = hipsKey(clips.sleep, hips, false);
  const riseStart = hipsKey(clips.riseFloor, hips, false);
  const riseEnd = hipsKey(clips.riseFloor, hips, true);
  const stand = hipsKey(clips.stand, hips, false);
  if (!floor || !lieEnd || !sleepStart || !riseStart || !riseEnd || !stand || !base) return null;
  const goal = { x: lieEnd.position.x, y: lieEnd.position.y, z: lieEnd.position.z - floor.slide };
  const headYaw = axisYaw(lieEnd.rotation, Vector3.Up());
  const wake = lyingPose(riseStart, headYaw, goal);
  const end = turnFlat(riseEnd.position.x, riseEnd.position.z, wake.yaw);
  const yaw = axisYaw(riseEnd.rotation, Vector3.Forward()) + wake.yaw - axisYaw(stand.rotation, Vector3.Forward());
  const rest = turnFlat(base.x, base.z, yaw);
  return {
    floor,
    clips: { down: clips.lieFloor, up: clips.riseFloor },
    lieY: 0,
    sleep: lyingPose(sleepStart, headYaw, goal),
    wake,
    leave: { x: end.x + wake.x - rest.x, z: end.z + wake.z + floor.riseSlide - rest.z, yaw },
  };
}

function riseShift(wake, pivot, rise, share) {
  const yaw = wake.yaw + rise.turn * share;
  const moved = turnFlat(pivot.x + rise.slide[0] * share, pivot.z + rise.slide[1] * share, wake.yaw);
  const turned = turnFlat(pivot.x, pivot.z, yaw);
  return { x: wake.x + moved.x - turned.x, z: wake.z + moved.z - turned.z, yaw };
}

function hipsEnds(clip, hips) {
  const track = clip && hips ? clip.tracks.get(hips) : null;
  const values = track && track.position ? track.position.values : null;
  if (!values || !values.length) return null;
  const first = values[0];
  const last = values[values.length - 1];
  return { first: { x: first.x, z: first.z }, last: { x: last.x, z: last.z } };
}

function drinkProp(spec, clips, node, held) {
  const drink = spec.drink;
  if (!drink) return null;
  const index = (spec.clips.sitLoops || []).indexOf(drink.clip);
  const clip = index >= 0 ? clips[`sitLoops${index}`] : null;
  const prop = held[drink.prop] || null;
  const hand = node(drink.bone);
  if (!clip || !prop || !hand) {
    console.warn(`[${spec.kind}] pití bez ${!clip ? `animace ${drink.clip}` : !prop ? `předmětu ${drink.prop}` : `kosti ${drink.bone}`}`);
    return clip ? { clip, prop: null, shown: false } : null;
  }
  prop.computeWorldMatrix(true);
  const bounds = prop.getHierarchyBoundingVectors(true);
  const size = drink.length / Math.max(1e-6, bounds.max.y - bounds.min.y);
  const axis = new Vector3(...drink.axis).normalize();
  const floor = (bounds.min.y - prop.getAbsolutePosition().y) * size;
  const bottom = new Vector3(...drink.at).subtract(axis.scale(drink.grip * drink.length + floor));
  prop.parent = hand;
  prop.position.copyFrom(bottom);
  prop.rotationQuaternion = Quaternion.FromUnitVectorsToRef(Vector3.Up(), axis, new Quaternion());
  prop.scaling.setAll(size);
  prop.setEnabled(false);
  return { clip, prop, shown: false };
}

function showDrink(rig) {
  const drink = rig.drink;
  if (!drink || !drink.prop) return;
  const seat = rig.seat;
  const at = seat && seat.loop === drink.clip && seat.phase === 'loop' ? loopTime(seat.loop, seat.time) : -1;
  const [from, to] = rig.spec.drink.inHand;
  const shown = at >= from && at <= to;
  if (shown === drink.shown) return;
  drink.shown = shown;
  drink.prop.setEnabled(shown);
}

function weaponParts(spec, mesh) {
  if (!spec.weapon) return null;
  let top = mesh;
  while (top.parent) top = top.parent;
  const nodes = top.getDescendants(false);
  const find = (name) => nodes.find((node) => node.name === name) || null;
  const parts = { back: find(spec.weapon.back), hand: find(spec.weapon.hand), inHand: false };
  if (!parts.back || !parts.hand) console.warn(`[${spec.kind}] v modelu chybí zbraň: ${spec.weapon.back}, ${spec.weapon.hand}`);
  if (parts.hand) parts.hand.setEnabled(false);
  return parts;
}

function leanParts(spec, node) {
  if (!spec.lean) return null;
  const arms = LEAN_ARMS.map(({ name, side }) => ({
    side,
    upper: node(`${name}Arm`),
    lower: node(`${name}ForeArm`),
    hand: node(`${name}Hand`),
    fingers: LEAN_FINGERS.map((finger) => [1, 2, 3].map((joint) => node(`${name}Hand${finger}${joint}`))),
  }));
  const spine = LEAN_SPINE.map(node);
  if (spine.some((item) => !item) || arms.some((arm) => !arm.upper || !arm.lower || !arm.hand || arm.fingers.flat().some((item) => !item))) {
    console.warn(`[${spec.kind}] opření o pult: v kostře chybí kosti rukou nebo páteře`);
    return null;
  }
  return { arms, spine, neck: node('neck'), weight: 0, spot: null };
}

function between(from, to) {
  freshWorld(from);
  freshWorld(to);
  return to.getAbsolutePosition().subtract(from.getAbsolutePosition());
}

function restHand(arm, forward, right, weight) {
  const { hand, fingers, side } = arm;
  const reach = forward.subtract(right.scale(0.16 * side)).subtract(UP.scale(0.09)).normalize();
  const [index, middle, , pinky] = fingers;
  turnNodeToward(hand, between(hand, middle[0]), reach, weight);
  const across = between(index[0], pinky[0]);
  const outward = right.scale(side);
  for (const line of [across, outward]) line.subtractInPlace(reach.scale(Vector3.Dot(line, reach)));
  turnNodeToward(hand, across, outward, weight);
  for (const chain of fingers) {
    for (let i = 0; i < 2; i += 1) turnNodeToward(chain[i], between(chain[i], chain[i + 1]), reach, weight * 0.85);
  }
}

function leanOver(rig, seconds, spot) {
  const parts = rig.lean;
  if (!parts) return;
  if (spot) parts.spot = spot;
  parts.weight = approach(parts.weight, spot ? 1 : 0, seconds, LEAN_FOLLOW);
  if (parts.weight < 0.005 || !parts.spot) return;
  const { tilt, apart, wrist } = rig.spec.lean;
  const { facing, hands } = parts.spot;
  const weight = smoothStep(parts.weight);
  const forward = new Vector3(Math.sin(facing), 0, Math.cos(facing));
  const right = new Vector3(forward.z, 0, -forward.x);
  if (Vector3.Dot(between(parts.arms[0].upper, parts.arms[1].upper), right) < 0) right.scaleInPlace(-1);
  const angle = (tilt * Math.PI) / 180;
  const bent = UP.scale(Math.cos(angle)).add(forward.scale(Math.sin(angle)));
  for (const bone of parts.spine) {
    freshWorld(bone);
    turnNodeToward(bone, UP, bent, weight / parts.spine.length);
  }
  if (parts.neck) {
    freshWorld(parts.neck);
    turnNodeToward(parts.neck, bent, UP, weight * LEAN_NOD);
  }
  for (const arm of parts.arms) {
    const hold = arm.side > 0 ? weight * (1 - rig.talkWeight) : weight;
    if (hold < 0.005) continue;
    freshWorld(arm.hand);
    const shoulder = arm.upper.getAbsolutePosition();
    const target = hands.add(right.scale(apart * arm.side)).add(UP.scale(wrist)).add(forward.scale(0.018 * arm.side));
    const elbow = shoulder.add(right.scale(0.27 * arm.side)).subtract(forward.scale(0.35)).subtract(UP.scale(0.48));
    reachLimb(arm.upper, arm.lower, arm.hand, target, elbow, hold);
    restHand(arm, forward, right, hold);
  }
}

function armsOf(spec, node, rest) {
  const arms = spec.clips.fishIdle || spec.hands ? rodArms(node) : null;
  if (arms) for (const arm of [arms.left, arms.right]) arm.restTurn = rest.get(arm.hand).rotation.clone();
  return arms;
}

function build(spec, mesh, skeleton, animationGroups, held = {}) {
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
  const bed = bedPlan(spec, clips, hips, base);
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
    upLength: clips.standUp ? Math.min(spec.standUpEnd || Infinity, clips.standUp.duration) : 0,
    hips,
    head: node(BONES.head),
    glance: { yaw: 0, pitch: 0, start: null, end: 0, neck: node('neck'), chest: node('Spine') },
    forearm: node(BONES.forearm),
    limbs: BONES.limbs.map(({ upper, tips, margin, onlyUp }) => ({ upper: node(upper), tips: tips.map(node).filter(Boolean), margin, onlyUp: Boolean(onlyUp) })).filter((limb) => limb.upper && limb.tips.length),
    bedTop: 0,
    bedPlan: bed,
    floorPlan: floorPlan(spec, clips, hips, base),
    bed: null,
    walkCycle: spec.walkCycle * scale,
    runCycle: spec.run ? spec.run.cycle * scale : 0,
    runPhase: Math.random(),
    run: 0,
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
    snoreIn: randomIn(SNORE_GAP),
    sound: null,
    talkWeight: 0,
    talkClip: null,
    talkTime: 0,
    chore: null,
    weapon: weaponParts(spec, mesh),
    drink: drinkProp(spec, clips, node, held),
    lean: leanParts(spec, node),
    rodArms: armsOf(spec, node, rest),
    fishWeight: 0,
    rod: null,
    hammerWeight: 0,
    hammerSwing: 0,
    hammerStruck: 0,
    hammerReach: 0,
    hammer: null,
    loadWeight: 0,
    load: null,
    stance: 0,
    flinch: null,
  };
}

function watching(rig, info) {
  const glance = rig.glance;
  if (info.talking) return true;
  if (glance.start === null || rig.time >= glance.end) {
    glance.start = rig.time + randomIn(glance.start === null ? LOOK_DELAY : LOOK_BREAK);
    glance.end = info.watchful ? Infinity : glance.start + randomIn(LOOK_HOLD);
  }
  return rig.time >= glance.start;
}

function followPlayer(rig, seconds, info) {
  const { head, glance } = rig;
  if (!head) return;
  const target = info?.lookAt;
  const free = target && !rig.bed && rig.sleepWeight < 0.001 && !rig.chore && !rig.drink?.shown
    && (!rig.seat || rig.seat.phase === 'loop') && !info.hit && !info.strike && !info.draw
    && !info.engaged && !info.moving && !info.fish && !rig.fidget;
  let yaw = 0;
  let pitch = 0;
  if (!free) glance.start = null;
  const looking = free && watching(rig, info);
  if (!looking && !glance.yaw && !glance.pitch) return;
  freshWorld(head);
  if (looking) {
    const origin = head.getAbsolutePosition();
    const dx = target.x - origin.x;
    const dz = target.z - origin.z;
    const angle = Math.atan2(dx, dz) - info.facing;
    const gap = Math.atan2(Math.sin(angle), Math.cos(angle));
    if (Math.abs(gap) < Math.PI * 0.55) {
      const limit = info.hammer || info.carry ? LOOK_LIMIT * 0.5 : LOOK_LIMIT;
      yaw = Math.max(-limit, Math.min(limit, gap));
      pitch = Math.max(-LOOK_PITCH, Math.min(LOOK_PITCH, Math.atan2(target.y - origin.y, Math.hypot(dx, dz))));
    } else {
      glance.start = null;
    }
  }
  const blend = 1 - Math.exp(-7 * seconds);
  glance.yaw += (yaw - glance.yaw) * blend;
  glance.pitch += (pitch - glance.pitch) * blend;
  if (Math.abs(glance.yaw) + Math.abs(glance.pitch) < 0.001) {
    glance.yaw = glance.pitch = 0;
    return;
  }
  const facing = info?.facing ?? 0;
  const aim = facing + glance.yaw;
  const flat = Math.cos(glance.pitch);
  const forward = new Vector3(Math.sin(facing), 0, Math.cos(facing));
  const direction = new Vector3(Math.sin(aim) * flat, Math.sin(glance.pitch), Math.cos(aim) * flat);
  const chest = glance.chest && !rig.lean?.weight && !info?.hammer && !info?.carry && !info?.armed
    && !rig.drink?.shown && !rig.chore && !info?.fish && !info?.strike ? 0.2 : 0;
  const neck = glance.neck ? (1 - chest) * 0.8 : 0;
  if (chest) turnNodeToward(glance.chest, forward, direction, chest);
  if (neck) {
    freshWorld(glance.neck);
    turnNodeToward(glance.neck, forward, direction, neck);
  }
  freshWorld(head);
  turnNodeToward(head, forward, direction, 1 - chest - neck);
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

function updateSeat(rig, seconds, wantSit, turning, mayDrink) {
  const { clips } = rig;
  if (!rig.seat) {
    const loops = mayDrink || !rig.drink ? rig.sitLoops : rig.sitLoops.filter((clip) => clip !== rig.drink.clip);
    if (wantSit && !turning && clips.sitDown && loops.length) rig.seat = { phase: 'down', time: 0, loop: pick(loops) };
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
  if (seat.phase === 'gone' || (seat.phase === 'up' && seat.time >= rig.upLength)) rig.seat = null;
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
  const length = rig.upLength;
  const share = smoothStep(seat.time / length);
  const shift = rig.upFrom && rig.upTo
    ? { node: rig.hips, x: rig.upFrom.x + (rig.upTo.x - rig.upFrom.x) * share, z: rig.upFrom.z + (rig.upTo.z - rig.upFrom.z) * share }
    : null;
  return [
    { clip: clips.standUp, time: seat.time, weight: 1 - smoothStep((seat.time - (length - SIT_FADE)) / SIT_FADE), shift },
    { clip: seat.loop, time: 0, weight: 1 - smoothStep(seat.time / SIT_FADE), inPlace: true, shift: rig.seatShift },
  ];
}

function sleeping(rig) {
  return rig.sleepWeight >= SLEEP_DOWN || Boolean(rig.bed && rig.bed.phase === 'loop');
}

function updateCough(rig, seconds) {
  if (rig.cough) {
    rig.cough.time += seconds;
    if (rig.cough.time >= rig.clips.cough.duration) rig.cough = null;
    return;
  }
  rig.coughIn -= seconds;
  if (rig.coughIn > 0 || !rig.clips.cough || !sleeping(rig)) return;
  rig.coughIn = randomIn(COUGH_GAP);
  rig.cough = { time: 0 };
  rig.sound = 'cough';
}

function updateSnore(rig, seconds) {
  if (!sleeping(rig) || rig.cough) return;
  rig.snoreIn -= seconds;
  if (rig.snoreIn > 0) return;
  rig.snoreIn = randomIn(SNORE_GAP);
  rig.sound = 'snore';
}

function sleepLayers(rig, weight = rig.sleepWeight, place = null, drop = 0) {
  const { clips } = rig;
  if (weight < 0.001 || !clips.sleep) return [];
  const lay = place
    ? { shift: { node: rig.hips, x: place.x, z: place.z, yaw: place.yaw }, raise: place.raise + drop }
    : { inPlace: true };
  const layers = [{ clip: clips.sleep, time: loopTime(clips.sleep, rig.time), weight, ...lay }];
  if (rig.cough && clips.cough) {
    const left = clips.cough.duration - rig.cough.time;
    layers.push({ clip: clips.cough, time: rig.cough.time, weight: weight * smoothStep(Math.min(rig.cough.time, left) / COUGH_FADE), ...lay });
  }
  return layers;
}

function chooseBedPlan(rig) {
  const floor = rig.floorPlan;
  return floor && (rig.bedTop < floor.floor.below || !rig.bedPlan) ? floor : rig.bedPlan;
}

function updateBed(rig, seconds, wantBed, turning) {
  if (!rig.bed) {
    const plan = wantBed && !turning ? chooseBedPlan(rig) : null;
    if (plan) rig.bed = { phase: 'down', time: 0, plan };
    return null;
  }
  const bed = rig.bed;
  const { clips } = bed.plan;
  bed.time += seconds;
  if (bed.phase === 'down' && bed.time >= clips.down.duration) {
    bed.phase = 'loop';
    bed.time = 0;
  }
  if (!wantBed && bed.phase === 'loop') {
    bed.phase = 'up';
    bed.time = 0;
  }
  if (bed.phase !== 'up' || bed.time < clips.up.duration) return null;
  rig.bed = null;
  return bed.plan.leave;
}

function lieShare(rig, time, window = rig.spec.bed.window) {
  return smoothStep((time / rig.clips.lieDown.duration - window[0]) / (window[1] - window[0]));
}

function lieShift(rig, time) {
  const { turn, slide } = rig.spec.bed;
  const share = lieShare(rig, time);
  const yaw = turn * share;
  const { pivot } = rig.bedPlan;
  const turned = turnFlat(pivot.x, pivot.z, yaw);
  return { node: rig.hips, x: pivot.x - turned.x + slide[0] * share, z: pivot.z - turned.z + slide[1] * share, yaw };
}

function bedDrop(rig, plan) {
  const frame = rig.hips.parent;
  if (frame) freshWorld(frame);
  const unit = frame ? Vector3.TransformNormal(Vector3.Up(), frame.getWorldMatrix()).length() : 1;
  return rig.bedTop / (unit > 1e-6 ? unit : 1) - plan.lieY;
}

function windowShare(time, clip, window) {
  return smoothStep((time / clip.duration - window[0]) / (window[1] - window[0]));
}

function floorLayers(rig, bed, plan, drop) {
  const { floor, clips } = plan;
  if (bed.phase === 'down') {
    const length = clips.down.duration;
    const back = floor.slide * windowShare(bed.time, clips.down, floor.slideWindow);
    return [
      { clip: clips.down, time: bed.time, weight: smoothStep(bed.time / BED_FADE), shift: { node: rig.hips, x: 0, z: -back, yaw: 0 }, raise: drop * windowShare(bed.time, clips.down, floor.settle) },
      ...sleepLayers(rig, smoothStep((bed.time - (length - floor.fade)) / floor.fade), plan.sleep, drop),
    ];
  }
  if (bed.phase === 'loop') return sleepLayers(rig, 1, plan.sleep, drop);
  const out = floor.riseSlide * windowShare(bed.time, clips.up, floor.riseWindow);
  const stay = 1 - windowShare(bed.time, clips.up, floor.dropWindow);
  const { wake } = plan;
  return [
    ...sleepLayers(rig, 1, plan.sleep, drop),
    { clip: clips.up, time: bed.time, weight: smoothStep(bed.time / BED_FADE), shift: { node: rig.hips, x: wake.x, z: wake.z + out, yaw: wake.yaw }, raise: (wake.raise + drop) * stay },
  ];
}

function bedLayers(rig) {
  const bed = rig.bed;
  if (!bed) return [];
  const { plan } = bed;
  const drop = bedDrop(rig, plan);
  if (plan.floor) return floorLayers(rig, bed, plan, drop);
  const { clips } = rig;
  if (bed.phase === 'down') {
    const length = clips.lieDown.duration;
    return [
      { clip: clips.lieDown, time: bed.time, weight: smoothStep(bed.time / BED_FADE), shift: lieShift(rig, bed.time), raise: (rig.spec.bed.lift + drop) * lieShare(rig, bed.time, rig.spec.bed.settle) },
      ...sleepLayers(rig, smoothStep((bed.time - (length - BED_FADE)) / BED_FADE), plan.sleep, drop),
    ];
  }
  if (bed.phase === 'loop') return sleepLayers(rig, 1, plan.sleep, drop);
  const { rise } = rig.spec.bed;
  const share = smoothStep((bed.time / clips.wakeUp.duration - rise.window[0]) / (rise.window[1] - rise.window[0]));
  return [
    ...sleepLayers(rig, 1, plan.sleep, drop),
    { clip: clips.wakeUp, time: bed.time, weight: smoothStep(bed.time / BED_FADE), shift: { node: rig.hips, ...riseShift(plan.wake, plan.risePivot, rise, share) }, raise: (plan.wake.raise + drop) * (1 - share) },
  ];
}

function freshWorld(node) {
  if (node.parent) freshWorld(node.parent);
  node.computeWorldMatrix(true);
}

function lowestTip(limb) {
  let low = null;
  for (const tip of limb.tips) {
    freshWorld(tip);
    const at = tip.getAbsolutePosition();
    if (!low || at.y < low.y) low = at.clone();
  }
  return low;
}

function keepLimbsOnBed(rig) {
  const frame = rig.hips.parent;
  if (!frame) return;
  const inverse = frame.getWorldMatrix().clone().invert();
  for (const limb of rig.limbs) {
    if (limb.onlyUp && rig.bed.phase !== 'up') continue;
    const hand = lowestTip(limb);
    if (Vector3.TransformCoordinates(hand, inverse).z < BED_REACH_FROM[rig.bed.phase]) continue;
    const floor = frame.getAbsolutePosition().y + rig.bedTop + limb.margin;
    const missing = floor - hand.y;
    if (missing <= 0) continue;
    const parent = limb.upper.parent;
    const back = parent.getWorldMatrix().clone().invert();
    Vector3.TransformNormalToRef(hand.subtract(limb.upper.getAbsolutePosition()), back, armVector);
    Vector3.TransformNormalToRef(UP, back, armUp);
    const length = armVector.length();
    const upLength = armUp.length();
    if (length < 1e-4 || upLength < 1e-4) continue;
    const scale = Vector3.TransformNormal(UP, back).length();
    Vector3.CrossToRef(armVector, armUp, armAxis);
    if (armAxis.length() < 1e-4) continue;
    armAxis.normalize();
    const height = Vector3.Dot(armVector, armUp) / upLength;
    const before = Math.asin(Math.max(-1, Math.min(1, height / length)));
    const after = Math.asin(Math.max(-1, Math.min(1, (height + missing * scale) / length)));
    let angle = after - before;
    Quaternion.RotationAxisToRef(armAxis, angle, armTurn);
    armVector.rotateByQuaternionToRef(armTurn, armTest);
    if (Vector3.Dot(armTest, armUp) < height * upLength) {
      angle = -angle;
      Quaternion.RotationAxisToRef(armAxis, angle, armTurn);
    }
    armTurn.multiplyToRef(limb.upper.rotationQuaternion, limb.upper.rotationQuaternion);
  }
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

function updateChore(rig, seconds, kind) {
  if (!kind || !rig.clips[kind]) {
    rig.chore = null;
    return;
  }
  if (!rig.chore || rig.chore.kind !== kind) rig.chore = { kind, time: 0 };
  else rig.chore.time = Math.min(rig.clips[kind].duration, rig.chore.time + seconds);
}

function choreLayer(rig) {
  const chore = rig.chore;
  if (!chore) return null;
  const clip = rig.clips[chore.kind];
  return { clip, time: chore.time, weight: smoothStep(Math.min(chore.time, clip.duration - chore.time) / CHORE_FADE) };
}

function fishLayers(rig, fish) {
  if (rig.fishWeight < 0.001) return [];
  const { fishIdle } = rig.clips;
  const layers = [{ clip: fishIdle, time: loopTime(fishIdle, rig.time), weight: smoothStep(rig.fishWeight), inPlace: true }];
  const clip = fish && fish.motion !== 'idle' ? rig.clips[ROD_MOTIONS[fish.motion].anim] : null;
  if (clip) {
    const edge = smoothStep(Math.min(fish.time, fish.length - fish.time) / FISH_FADE);
    layers.push({ clip, time: loopTime(clip, fish.time), weight: edge * smoothStep(rig.fishWeight), inPlace: true });
  }
  return layers;
}

function carryRod(rig, seconds, fish, facing) {
  if (!fish || !rig.rodArms) {
    rig.rod = null;
    return;
  }
  const forward = new Vector3(Math.sin(facing), 0, Math.cos(facing));
  const { ahead, up } = rodAim(fish.motion, fish.time);
  const last = rig.rod || { ahead, up };
  const follow = 1 - Math.exp(-FISH_AIM_FOLLOW * seconds);
  const tilt = { ahead: last.ahead + (ahead - last.ahead) * follow, up: last.up + (up - last.up) * follow };
  const aim = forward.scale(tilt.ahead).add(UP.scale(tilt.up)).normalize();
  const [from, to] = ROD_MOTIONS[fish.motion].oneHand || [Infinity, Infinity];
  const away = Number.isFinite(from) ? smoothStep((fish.time - from) / FISH_FADE + 1) * (1 - smoothStep((fish.time - to) / FISH_FADE)) : 0;
  const grip = holdRod(rig.rodArms, aim, forward, 1 - away, smoothStep(rig.fishWeight));
  rig.rod = { ...tilt, aim, forward, grip };
}

function workHammer(rig, seconds, hammer, facing) {
  if (!rig.rodArms) return;
  rig.hammerWeight = approach(rig.hammerWeight, hammer ? 1 : 0, seconds, HAMMER_FOLLOW);
  rig.hammerSwing = approach(rig.hammerSwing, hammer && hammer.swinging ? 1 : 0, seconds, HAMMER_FOLLOW);
  if (rig.hammerWeight < 0.005) {
    rig.hammer = null;
    return;
  }
  if (hammer) rig.hammerReach = hammer.reach;
  const beat = hammer && hammer.swinging ? hammerBeat(hammer.time) : HAMMER_REST;
  if (beat.struck > rig.hammerStruck && rig.hammerSwing > 0.5) rig.sound = 'hammer';
  rig.hammerStruck = beat.struck;
  const forward = new Vector3(Math.sin(facing), 0, Math.cos(facing));
  const weight = smoothStep(rig.hammerWeight);
  rig.hammer = swingHammer(rig.rodArms, { ...beat, first: beat.first * rig.hammerSwing }, forward, weight, smoothStep(rig.hammerSwing) * weight, rig.hammerReach);
}

function workLoad(rig, seconds, size, facing) {
  if (!rig.rodArms) return;
  rig.loadWeight = approach(rig.loadWeight, size ? 1 : 0, seconds, LOAD_FOLLOW);
  if (size) rig.loadSize = size;
  if (rig.loadWeight < 0.005) {
    rig.load = null;
    return;
  }
  rig.load = carryLoad(rig.rodArms, rig.loadSize, new Vector3(Math.sin(facing), 0, Math.cos(facing)), smoothStep(rig.loadWeight), rig.spec.belly);
}

function holdWeapon(rig, inHand) {
  const parts = rig.weapon;
  if (!parts || parts.inHand === inHand) return;
  parts.inHand = inHand;
  if (parts.back) parts.back.setEnabled(!inHand);
  if (parts.hand) parts.hand.setEnabled(inHand);
  if (inHand) parts.aim = null;
}

function nodeAxis(node, out) {
  freshWorld(node);
  return Vector3.TransformNormalToRef(UP, node.getWorldMatrix(), out).normalize();
}

function strikeWindow(strike) {
  return strike.to - strike.from;
}

function sweeping(strike) {
  return Boolean(strike && strike.sweep && strike.time < strikeWindow(strike));
}

function chestYaw(rig) {
  const [left, right] = rig.limbs;
  if (!left || !right) return 0;
  freshWorld(left.upper);
  freshWorld(right.upper);
  const a = left.upper.getAbsolutePosition();
  const b = right.upper.getAbsolutePosition();
  return Math.atan2(b.x - a.x, b.z - a.z);
}

function sweepGoal(rig, info, out) {
  if (!sweeping(info.strike)) {
    rig.sweep = null;
    return null;
  }
  const yaw = chestYaw(rig);
  if (!rig.sweep || info.strike.time < rig.sweep.time) rig.sweep = { yaw, dir: rig.weapon.aim ? rig.weapon.aim.clone() : null, time: 0 };
  rig.sweep.time = info.strike.time;
  const dir = rig.sweep.dir;
  if (!dir) return null;
  const turn = Math.atan2(dir.x, dir.z) + yaw - rig.sweep.yaw;
  const time = info.strike.time;
  const level = smoothStep(Math.min(time, strikeWindow(info.strike) - time) / SPEAR_WINDUP);
  const start = Math.asin(Math.max(-1, Math.min(1, dir.y)));
  const pitch = start + (SPEAR_SWEEP_PITCH - start) * level;
  return out.set(Math.sin(turn) * Math.cos(pitch), Math.sin(pitch), Math.cos(turn) * Math.cos(pitch));
}

function spearGoal(rig, info, out) {
  const parts = rig.weapon;
  const grip = parts.hand.parent;
  freshWorld(grip);
  const hand = grip.getAbsolutePosition();
  if (info.draw && info.draw.back && parts.back) return nodeAxis(parts.back, out);
  if (sweepGoal(rig, info, out)) return out;
  const strike = info.strike;
  if (!strike || !strike.along) {
    rig.thrust = null;
    return carryGoal(info, out);
  }
  if (!rig.thrust || strike.time < rig.thrust.time) rig.thrust = { time: 0, hold: null };
  rig.thrust.time = strike.time;
  const window = strikeWindow(strike);
  if (strike.time < window) return thrustGoal(rig, info, hand, out);
  if (!rig.thrust.hold) return carryGoal(info, out);
  const back = smoothStep((strike.time - window) / strike.settle);
  return out.copyFrom(rig.thrust.hold).scaleInPlace(1 - back).addInPlace(carryGoal(info, spearFree).scaleInPlace(back)).normalize();
}

function carryGoal(info, out) {
  const facing = Number.isFinite(info.facing) ? info.facing : 0;
  return out.set(Math.sin(facing), SPEAR_CARRY_RISE, Math.cos(facing)).normalize();
}

function thrustGoal(rig, info, hand, out) {
  const { strike } = info;
  if (rig.thrust.hold) return out.copyFrom(rig.thrust.hold);
  const grip = rig.weapon.hand.parent;
  Vector3.TransformNormalToRef(rig.weapon.rest.axis, grip.getWorldMatrix(), spearFree).normalize();
  const lead = smoothStep(strike.time / SPEAR_WINDUP);
  carryGoal(info, out).scaleInPlace(1 - lead).addInPlace(spearFree.scaleInPlace(lead)).normalize();
  if (!rig.forearm) return out;
  const [from, full] = strike.along;
  const ramp = smoothStep((strike.from + strike.time - from) / (full - from));
  if (ramp <= 0) return out;
  freshWorld(rig.forearm);
  hand.subtractToRef(rig.forearm.getAbsolutePosition(), spearArm);
  if (spearArm.lengthSquared() < 1e-8) return out;
  const flat = Math.hypot(spearArm.x, spearArm.z);
  if (flat < 1e-4) return out;
  spearArm.set(spearArm.x / flat * Math.cos(SPEAR_THRUST_PITCH), Math.sin(SPEAR_THRUST_PITCH), spearArm.z / flat * Math.cos(SPEAR_THRUST_PITCH));
  out.scaleInPlace(1 - ramp).addInPlace(spearArm.scale(ramp)).normalize();
  if (ramp >= 1) rig.thrust.hold = out.clone();
  return out;
}

function aimSpear(rig, seconds, info) {
  const parts = rig.weapon;
  if (!parts || !parts.inHand || !parts.hand || !parts.hand.parent || !info) return;
  const spear = parts.hand;
  if (!parts.rest) {
    if (!spear.rotationQuaternion) spear.rotationQuaternion = Quaternion.FromEulerVector(spear.rotation);
    parts.rest = { position: spear.position.clone(), rotation: spear.rotationQuaternion.clone() };
    parts.rest.axis = Vector3.Up().rotateByQuaternionToRef(parts.rest.rotation, new Vector3()).normalize();
  }
  spearGoal(rig, info, spearTarget);
  const fresh = !parts.aim;
  if (fresh) parts.aim = parts.back ? nodeAxis(parts.back, new Vector3()) : spearTarget.clone();
  const thrusting = Boolean(info.strike && info.strike.along);
  const rate = rig.sweep ? Infinity : info.draw ? SPEAR_DRAW_FOLLOW : thrusting ? SPEAR_STRIKE_FOLLOW : SPEAR_FOLLOW;
  const follow = 1 - Math.exp(-rate * seconds);
  parts.aim.addInPlace(spearTarget.subtract(parts.aim).scaleInPlace(follow)).normalize();
  const grip = spear.parent;
  grip.getWorldMatrix().invertToRef(spearInverse);
  Vector3.TransformNormalToRef(parts.aim, spearInverse, spearLocal);
  if (spearLocal.lengthSquared() < 1e-8) return;
  spearLocal.normalize();
  const { position, rotation, axis } = parts.rest;
  const along = Vector3.Dot(position, axis);
  spearBase.copyFrom(position).subtractInPlace(axis.scale(along)).addInPlace(spearLocal.scale(along));
  const backSlide = parts.back ? backOffset(parts.back, spearBase) : 0;
  if (fresh) parts.slide = backSlide;
  const slideGoal = info.draw && info.draw.back ? backSlide : 0;
  parts.slide = (parts.slide || 0) + (slideGoal - (parts.slide || 0)) * (1 - Math.exp(-SPEAR_DRAW_FOLLOW * seconds));
  Quaternion.FromUnitVectorsToRef(axis, spearLocal, spearTurn);
  spearTurn.multiplyToRef(rotation, spear.rotationQuaternion);
  spear.position.copyFrom(spearBase).addInPlace(spearLocal.scale(parts.slide));
}

function backOffset(back, base) {
  freshWorld(back);
  Vector3.TransformCoordinatesToRef(back.getAbsolutePosition(), spearInverse, spearBack);
  return Vector3.Dot(spearBack.subtractInPlace(base), spearLocal);
}

function drawLength(rig) {
  return rig.clips.draw ? rig.clips.draw.duration + DRAW_HOLD : 0;
}

function drawShare(rig, draw) {
  return draw.back ? drawLength(rig) - draw.time : draw.time;
}

function drawLayer(rig, draw) {
  const clip = rig.clips.draw;
  if (!draw || !clip) return null;
  const done = drawShare(rig, draw);
  const weight = smoothStep(Math.min(done / DRAW_FADE, (drawLength(rig) - done) / DRAW_HOLD));
  return { clip, time: Math.min(clip.duration, Math.max(0, done)), weight };
}

function updateWeapon(rig, seconds, info, standing) {
  if (!rig.weapon) return;
  const draw = info && info.draw;
  const clip = rig.clips.draw;
  const armed = Boolean(info && info.armed);
  rig.stance = approach(rig.stance, armed && standing ? 1 : 0, seconds, STANCE_FOLLOW);
  holdWeapon(rig, draw && clip ? drawShare(rig, draw) >= clip.duration : armed);
}

function strikeLayer(rig, strike) {
  const clip = strike ? rig.clips[strike.clip] : null;
  if (!clip) return null;
  const window = strikeWindow(strike);
  const after = Math.max(0, strike.time - window);
  const weight = smoothStep(strike.time / STRIKE_FADE) * (1 - smoothStep(after / strike.settle));
  return { clip, time: strike.from + Math.min(strike.time, window), weight, inPlace: true };
}

function updateFlinch(rig, seconds, hit, standing) {
  const clip = rig.clips.flinch;
  if (!clip || !standing) {
    rig.flinch = null;
    return;
  }
  if (hit) rig.flinch = { time: 0 };
  else if (rig.flinch) rig.flinch.time += seconds;
  if (rig.flinch && rig.flinch.time >= clip.duration) rig.flinch = null;
}

function flinchLayer(rig) {
  const clip = rig.clips.flinch;
  if (!rig.flinch || !clip) return null;
  const time = rig.flinch.time;
  return { clip, time, weight: smoothStep(Math.min(time, clip.duration - time) / FLINCH_FADE) };
}

function handsBusy(rig, info, fish, armed) {
  return Boolean(fish || armed || info.strike || info.hammer || info.carry || rig.rod || rig.hammer || rig.load);
}

function pose(rig, dt, info) {
  if (!rig) return { bob: 0 };
  const mode = info && info.mode ? info.mode : 'idle';
  const moving = Boolean(info && info.moving);
  const turning = Boolean(info && info.turning);
  const seconds = Number.isFinite(dt) && dt > 0 ? dt : 0;
  const asleep = mode === 'sleep';
  const wantBed = asleep && Number.isFinite(info && info.bed) && Boolean(rig.bedPlan || rig.floorPlan);
  if (wantBed) rig.bedTop = info.bed;
  rig.time += seconds;

  const travelled = moving && Number.isFinite(info && info.moved) ? Math.max(0, info.moved) : 0;
  rig.speed = approach(rig.speed, seconds > 0 ? travelled / seconds : 0, seconds, SPEED_FOLLOW);
  const stepping = !asleep && !rig.seat && !rig.bed && (moving || turning);
  rig.loco = approach(rig.loco, stepping ? (moving ? 1 : TURN_SWING) : 0, seconds, LOCO_FOLLOW);
  const turnStep = !moving && stepping ? TURN_CYCLE * seconds : 0;
  rig.phase = (rig.phase + (rig.speed * seconds) / Math.max(0.01, rig.walkCycle) + turnStep) % 1;
  const run = rig.spec.run;
  rig.run = run && rig.clips.run ? smoothStep((rig.speed - run.from) / (run.full - run.from)) : 0;
  rig.runPhase = (rig.runPhase + (rig.speed * seconds) / Math.max(0.01, rig.runCycle || rig.walkCycle)) % 1;

  const wantSit = Boolean(info && info.sit) && !moving && !asleep && !rig.bed;
  updateSeat(rig, seconds, wantSit, turning, !info || info.drink !== false);
  showDrink(rig);
  const leave = rig.seat ? null : updateBed(rig, seconds, wantBed, turning);
  rig.sleepWeight = approach(rig.sleepWeight, asleep && !wantBed && !rig.seat && !rig.bed ? 1 : 0, seconds, SLEEP_FOLLOW);
  rig.sound = null;
  updateCough(rig, seconds);
  updateSnore(rig, seconds);
  const standing = !rig.seat && !rig.bed && rig.sleepWeight < 0.001;
  updateChore(rig, seconds, standing && info ? info.chore : null);
  updateWeapon(rig, seconds, info, standing);
  updateFlinch(rig, seconds, Boolean(info && info.hit && !info.strike), standing);
  const fish = standing && !moving && info && rig.clips.fishIdle ? info.fish || null : null;
  rig.fishWeight = approach(rig.fishWeight, fish ? 1 : 0, seconds, FISH_FOLLOW);
  const armed = rig.stance > 0.001 || Boolean(info && (info.draw || info.armed));
  const talking = Boolean(info && info.talking) && standing && !rig.chore && !fish;
  updateTalk(rig, seconds, talking);
  updateFidget(rig, seconds, standing && !talking && !rig.chore && !armed && !moving && !turning && !fish && !(info && (info.lean || info.hammer || info.carry)));

  const applyBones = (elapsed) => poseBones(rig, elapsed, info, { standing, fish });
  const deferred = Boolean(info?.unseen) && !handsBusy(rig, info, fish, armed);
  if (!deferred) applyBones(seconds);
  const trail = rig.weapon ? { trailNode: rig.weapon.inHand ? rig.weapon.hand : null, swinging: Boolean(info && info.strike && info.strike.time < strikeWindow(info.strike)) } : {};
  return {
    bob: 0,
    ...trail,
    ...(leave ? { leave } : {}),
    ...(rig.sound ? { sound: rig.sound } : {}),
    ...(deferred ? { applyBones: () => applyBones(REVEAL_SECONDS) } : {}),
  };
}

function poseBones(rig, seconds, info, { standing, fish }) {
  const { clips } = rig;
  blendPose(rig.rest, rig.pose, [
    { clip: clips.stand, time: loopTime(clips.stand, rig.time), weight: 1 },
    fidgetLayer(rig),
    talkLayer(rig),
    rig.stance > 0.001 && clips.stance ? { clip: clips.stance, time: loopTime(clips.stance, rig.time), weight: rig.stance, inPlace: true } : null,
    ...fishLayers(rig, fish),
    choreLayer(rig),
    standing ? drawLayer(rig, info && info.draw) : null,
    flinchLayer(rig),
    standing && info ? strikeLayer(rig, info.strike) : null,
    { clip: clips.walk, time: loopTime(clips.walk, rig.phase * (clips.walk ? clips.walk.duration : 0)), weight: rig.loco * (1 - rig.run), inPlace: true },
    rig.run > 0 ? { clip: clips.run, time: loopTime(clips.run, rig.runPhase * clips.run.duration), weight: rig.loco * rig.run, inPlace: true } : null,
    ...seatLayers(rig),
    ...sleepLayers(rig),
    ...bedLayers(rig),
  ].filter(Boolean));
  for (const [node, state] of rig.pose) {
    if (node.rotationQuaternion) node.rotationQuaternion.copyFrom(state.rotation);
    else node.rotationQuaternion = state.rotation.clone();
    node.position.copyFrom(state.position);
  }
  if (rig.bed && rig.bed.phase !== 'loop' && !rig.bed.plan.floor) keepLimbsOnBed(rig);
  leanOver(rig, seconds, standing && !rig.chore && info ? info.lean : null);
  carryRod(rig, seconds, fish, fish ? info.facing : 0);
  workHammer(rig, seconds, standing && info ? info.hammer : null, info ? info.facing : 0);
  workLoad(rig, seconds, standing && info ? info.carry : null, info ? info.facing : 0);
  aimSpear(rig, seconds, info);
  followPlayer(rig, seconds, info);
}

export function createNpcRig(spec) {
  return {
    build: (mesh, skeleton, animationGroups, held) => build(spec, mesh, skeleton, animationGroups, held),
    pose,
    busy: (rig) => Boolean(rig && (rig.seat || rig.bed)),
    dozing: (rig) => Boolean(rig) && sleeping(rig),
    choreLength: (rig, kind) => {
      if (!rig || !rig.clips[kind]) return 0;
      return kind === 'draw' ? drawLength(rig) : rig.clips[kind].duration;
    },
    sleepHead: (rig) => {
      if (!rig || !rig.bed || !rig.head) return null;
      freshWorld(rig.head);
      return rig.head.getAbsolutePosition();
    },
    summary(rig) {
      if (!rig) return 'bez kostry';
      return `animací ${Object.keys(rig.clips).length}/${Object.keys(flatNames(spec.clips)).length}, sedání ${rig.seatShift ? 'ano' : 'chybí'}, postel ${rig.bedPlan ? 'ano' : 'chybí'}`;
    },
  };
}
