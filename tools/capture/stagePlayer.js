// Fotoateliér pro hratelnou postavu: stejná postava i úchop nástroje jako ve hře, jen v prázdné scéně.
// Spouští ho stage.js, když se místo tvora zadá "player"; ke snímkům změří, kam míří nástroj v ruce.
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import PlayerSystem, { WALK_SPEED, MOVE_SPEED } from '../../src/systems/player/playerSystem.js';
import FootprintSystem from '../../src/systems/creatures/footprintSystem.js';
import { TOOL_TYPES, ITEM_TYPES, itemSpell } from '../../src/data/catalogs/items.js';
import { skillStage } from '../../src/data/catalogs/skills.js';
import { PLAYER_BASE } from '../../src/data/catalogs/player.js';
import PlayerAttackSystem from '../../src/systems/player/playerAttackSystem.js';
import { RECIPE_INK, warmScrollInk } from '../../src/effects/scrollInk.js';

const STEP = 1 / 60;
const TOOL_WAIT_MS = 15000;
const HIP_LENGTH = 0.8;
const FLAME_HEIGHT = 0.2;
const BLADE_AT = 0.5;
const GAP_STEPS = 12;
const TRACKS_START = -1.6;
const SCENES = ['idle', 'walk', 'run', 'tracks', 'strike', 'dodge', 'pickup', 'draw', 'sheath', 'grab', 'putaway', 'eat', 'use', 'drink', 'sit', 'evade', 'talk', 'craft', 'read', 'loot', 'fish'];
const EAT_LENGTH = 1.6;
const SIT_HOLD = 1.5;
const CRAFT_KEYS = { hand: ['craftIn', 'craftWork'], bench: ['benchIn', 'benchWork'], fire: [null, 'cookWork'] };
const STAGE_SEAT = { x: 0, z: 0, facing: 0, key: 'stage' };
const USE_LENGTH = 0.7;
const DRINK_RISE = 1;
const DRINK_AHEAD = 0.85;
const DRINK_DEPTH = 0.02;
const HIP_SCENES = ['draw', 'sheath', 'grab', 'putaway'];

function rounded(value, digits) {
  return Number.isFinite(value) ? Number(value.toFixed(digits)) : null;
}

async function waitFor(check) {
  const until = performance.now() + TOOL_WAIT_MS;
  while (!check() && performance.now() < until) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return Boolean(check());
}

function toolReport(player) {
  const node = player.toolNode;
  if (!node) return null;
  node.computeWorldMatrix(true);
  const meshes = node.getChildMeshes(false).filter((mesh) => mesh.getTotalVertices() > 0);
  const bounds = meshes.length ? node.getHierarchyBoundingVectors(true) : null;
  const axis = Vector3.TransformNormal(Vector3.Up(), node.getWorldMatrix()).normalize();
  const base = node.getAbsolutePosition();
  const hand = player.handSlot ? player.handSlot.getAbsolutePosition() : null;
  const grip = TOOL_TYPES[player.toolNodeKey]?.grip;
  const blade = grip?.edge;
  let gap = null;
  if (grip?.support && grip.slideTo == null && player.leftArm && player.supportBlend === 1) {
    const center = player.fistCenter(player.leftArm);
    player.shiftToThumb(center, player.leftArm, grip);
    const support = Vector3.TransformCoordinates(new Vector3(0, grip.support, 0), node.getWorldMatrix());
    gap = Math.round(Vector3.Distance(center, support) * 1000);
  }
  return {
    gap,
    edge: blade ? Vector3.TransformNormal(Vector3.FromArray(blade), node.getWorldMatrix()).normalize().asArray() : null,
    tip: base.add(axis.scale(BLADE_AT)).asArray(),
    axis: [rounded(axis.x, 2), rounded(axis.y, 2), rounded(axis.z, 2)],
    base: rounded(base.y, 2),
    top: bounds ? rounded(bounds.max.y, 2) : null,
    bottom: bounds ? rounded(bounds.min.y, 2) : null,
    hand: hand ? rounded(Vector3.Distance(hand, base), 3) : null,
    sheath: sheathGap(player, node),
  };
}

function degrees(value) {
  return Math.round(value * 180 / Math.PI);
}

function wristReport(arm, side) {
  if (!arm?.fore || arm.fingers.length !== 12) return null;
  const wrist = arm.hand.getAbsolutePosition();
  const fore = wrist.subtract(arm.fore.getAbsolutePosition()).normalize();
  const joints = arm.fingers.map(node => node.getAbsolutePosition());
  const hand = joints[3].subtract(wrist).normalize();
  const palm = Vector3.Cross(joints[0].subtract(joints[9]), hand).normalize().scale(side);
  const curl = [0, 3, 6, 9].map(i => Math.round(1000 * Vector3.Dot(joints[i + 2].subtract(joints[i]), palm)));
  return { bend: degrees(Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(fore, hand))))), curl };
}

function headReport(player) {
  const { head } = player.idleNodes || {};
  if (!head || !player.headSlot || !player.armNodes || !player.leftArm) return null;
  player.root.computeWorldMatrix(true);
  for (const node of player.root.getDescendants(false)) node.computeWorldMatrix?.(true);
  const { ahead: look, up } = player.mouthFrame();
  const level = Vector3.Up().subtract(look.scale(look.y)).normalize();
  const shoulders = player.armNodes.upper.getAbsolutePosition().subtract(player.leftArm.upper.getAbsolutePosition());
  const chest = Math.atan2(shoulders.z, -shoulders.x);
  const turned = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
  const yaw = Math.atan2(look.x, look.z);
  return {
    aim: degrees(turned(yaw - player.bodyFacing)),
    twist: degrees(turned(yaw - chest)),
    tilt: degrees(Math.atan2(Vector3.Dot(look, Vector3.Cross(up, level)), Vector3.Dot(up, level))),
    pitch: degrees(Math.asin(Math.max(-1, Math.min(1, look.y)))),
  };
}

function spanOf(node, extra = 0) {
  const toNode = Matrix.Invert(node.computeWorldMatrix(true));
  let low = Infinity;
  let high = -Infinity;
  for (const mesh of node.getChildMeshes(false)) {
    if (!mesh.getTotalVertices()) continue;
    mesh.computeWorldMatrix(true);
    for (const corner of mesh.getBoundingInfo().boundingBox.vectorsWorld) {
      const { y } = Vector3.TransformCoordinates(corner, toNode);
      low = Math.min(low, y);
      high = Math.max(high, y);
    }
  }
  const at = (y) => Vector3.TransformCoordinates(new Vector3(0, y, 0), node.getWorldMatrix());
  const bottom = at(low);
  const top = at(high);
  return [bottom, top.add(top.subtract(bottom).normalize().scale(extra))];
}

function gapBetween(a, b) {
  let least = Infinity;
  for (let i = 0; i <= GAP_STEPS; i++) {
    const from = Vector3.Lerp(a[0], a[1], i / GAP_STEPS);
    for (let j = 0; j <= GAP_STEPS; j++) least = Math.min(least, Vector3.Distance(from, Vector3.Lerp(b[0], b[1], j / GAP_STEPS)));
  }
  return rounded(least, 2);
}

function offHandReport(player) {
  if (!player.offNode || !player.idleNodes?.head) return null;
  const off = spanOf(player.offNode, FLAME_HEIGHT);
  const { mouth } = player.mouthFrame();
  const { fore, hand } = player.armNodes;
  return {
    head: gapBetween(off, [player.idleNodes.head.getAbsolutePosition(), mouth.add(new Vector3(0, 0.1, 0))]),
    arm: gapBetween(off, [fore.getAbsolutePosition(), hand.getAbsolutePosition()]),
    tool: player.toolNode ? gapBetween(off, spanOf(player.toolNode)) : null,
  };
}

function sheathGap(player, node) {
  const tool = TOOL_TYPES[player.toolNodeKey];
  if (!player.sheathSlot || !tool || !tool.grip) return null;
  const grip = Vector3.TransformCoordinates(new Vector3(0, tool.grip.hold || 0, 0), node.getWorldMatrix());
  const gap = grip.subtract(player.sheathSlot.getAbsolutePosition());
  const forward = new Vector3(Math.sin(player.facing), 0, Math.cos(player.facing));
  return { ahead: rounded(Vector3.Dot(gap, forward), 3), up: rounded(gap.y, 3), total: rounded(gap.length(), 3) };
}

function walkTracks(player, scene, run, sand) {
  const prints = new FootprintSystem(scene);
  const speed = run ? MOVE_SPEED : WALK_SPEED;
  let count = 0;
  sand();
  player.play(run ? 'run' : 'walk', true);
  player.facing = 0;
  player.bodyFacing = 0;
  player.root.rotation.y = 0;
  player.root.position.z = TRACKS_START;
  player.onFootPlant = (x, z, facing, side) => {
    count += 1;
    prints.spawn({ x, y: 0.01, z, angle: facing, kind: 'human', mirror: side === 'left' });
  };
  return {
    get count() { return count; },
    step() {
      player.root.position.z += speed * STEP;
      player.updateFootprints(STEP, run);
    },
  };
}

export async function runPlayer(options, { scene, canvas, camera, aimCamera, sand, target, poseTarget }) {
  const scenario = SCENES.includes(options.scene) ? options.scene : 'idle';
  const toolKey = options.tool || null;
  if (toolKey && !TOOL_TYPES[toolKey]) return { error: `neznámý nástroj: ${toolKey}` };
  if (toolKey && options.grip) Object.assign(TOOL_TYPES[toolKey].grip, JSON.parse(options.grip));
  scene.useConstantAnimationDeltaTime = true;
  const player = new PlayerSystem(scene);
  player.groundHeightAt = () => 0;
  const root = await player.create();
  if (!root) return { error: 'postava se nenačetla' };
  if (player.lying) {
    player.lying = false;
    player.snapFacing(0);
  }
  scene.onBeforeRenderObservable.add(() => player.updateFire());
  if (toolKey) {
    player.heldToolKey = toolKey;
    player.refreshToolNode();
    if (!(await waitFor(() => player.toolNode))) return { error: `model nástroje se nenačetl: ${toolKey}` };
  }
  const sheathKey = options.sheath || null;
  if (sheathKey) {
    if (!TOOL_TYPES[sheathKey]) return { error: `neznámá zbraň: ${sheathKey}` };
    player.setSheathedTool(sheathKey);
    if (!(await waitFor(() => player.sheathNode))) return { error: `zbraň na boku se neukázala: ${sheathKey}` };
    player.weaponDrawn = Boolean(toolKey);
  }
  for (const itemKey of (options.wear || '').split(',').filter(Boolean)) {
    const def = ITEM_TYPES[itemKey];
    if (!def || !def.slot || !def.wear) return { error: `neznámé oblečení: ${itemKey}` };
    player.wear(def.slot, def.wear);
    if (def.wear.fitted && !(await waitFor(() => player.fittedShown[def.slot]))) return { error: `oblečení se nenačetlo: ${itemKey}` };
    if (def.wear.back) {
      player.setQuiverArrows(options.arrows === undefined ? def.wear.arrows : Number(options.arrows));
      if (!(await waitFor(() => player.quiver && player.quiver.node))) return { error: `toulec se nenačetl: ${itemKey}` };
    }
  }
  const offHandKey = options.offhand || null;
  if (offHandKey) {
    if (!TOOL_TYPES[offHandKey]) return { error: `neznámý nástroj do levé ruky: ${offHandKey}` };
    player.setOffHandTool(offHandKey, true);
    if (!(await waitFor(() => player.offNode))) return { error: `nástroj v levé ruce se neukázal: ${offHandKey}` };
  }
  if (options.bow) player.setBow(options.bow, 'bow');
  if (options.shield) {
    const def = ITEM_TYPES[options.shieldItem || 'turtle_shield'];
    if (!def || !def.shield) return { error: `neznámý štít: ${options.shieldItem}` };
    player.setShield(def.model, def.shield, options.shield === 'back');
    if (!(await waitFor(() => player.shieldNode))) return { error: 'štít se nenačetl' };
  }
  if (options.combat) {
    player.inCombat = () => true;
    if (TOOL_TYPES[toolKey]?.weapon) player.weaponDrawn = true;
    player.skillLevel = () => Number(options.skill || 0);
  }
  if (options.curlaxis) {
    const local = Vector3.FromArray(JSON.parse(options.curlaxis)).normalize();
    player.closeFist = function (curl, arm = this.armNodes) {
      if (!arm || !curl || !arm.fingers.length || !arm.fist.length) return null;
      const side = Vector3.TransformNormal(local, arm.hand.getWorldMatrix()).normalize();
      for (const node of arm.fingers) {
        const rest = arm.fingerRest.get(node);
        if (rest) node.rotationQuaternion.copyFrom(rest);
        this.turnBone(node, side, curl * (arm.curlSign || 1));
        node.computeWorldMatrix(true);
      }
      return this.fistCenter(arm);
    };
  }
  if (options.axis) {
    const local = Vector3.FromArray(JSON.parse(options.axis)).normalize();
    player.gripAxis = () => Vector3.TransformNormal(local, player.armNodes.hand.getWorldMatrix()).normalize();
  }
  if (options.glance) player.glance.wait = 0.3;
  player.play(player.idleAnim(), true);
  await scene.whenReadyAsync();
  scene.render();
  if (player.swingTrail) await player.swingTrail.mesh.material.forceCompilationAsync(player.swingTrail.mesh);

  const bounds = root.getHierarchyBoundingVectors(true);
  const height = bounds.max.y - bounds.min.y;
  aimCamera({ height, length: height * 0.6 }, options);
  if (target) camera.target.z = target.z / 2;
  const focusOn = { hand: () => player.handSlot, left: () => player.leftSlot, head: () => player.idleNodes && player.idleNodes.head, hip: () => player.sheathSlot }[options.focus];

  const tool = TOOL_TYPES[toolKey];
  const foodDef = ITEM_TYPES[options.food || 'mushroom_tan'];
  if (scenario === 'eat' && !(foodDef && foodDef.food)) return { error: `neznámé jídlo: ${options.food}` };
  const mealHold = foodDef && foodDef.food ? foodDef.food.hold || null : null;
  const readKey = options.item || 'scroll_magic_armor';
  const readItem = ITEM_TYPES[readKey];
  if (scenario === 'read' && !(readItem && readItem.read)) return { error: `tohle se nedá číst: ${readKey}` };
  const readInk = itemSpell(readKey) || RECIPE_INK;
  const attack = new PlayerAttackSystem();
  if (target) {
    attack.candidates = () => [target];
    attack.onHit = () => { player.strikeConnected = true; };
  }
  const level = Number(options.skill || 0);
  attack.skillOf = (key) => ({ level, speed: skillStage(key, level).speed || 0 });
  attack.setWeapon(tool);
  const primary = attack.primary;
  const weaponAnim = primary.anim;
  const strikes = scenario === 'strike' && !options.anim ? Number(options.combo || (target ? 1 : 0)) : 0;
  let strikesLeft = strikes;
  player.holdingCombo = () => strikesLeft > 0 && attack.cooldown > 0;
  const anim = options.anim || (Array.isArray(weaponAnim) ? weaponAnim[0] : weaponAnim);
  const craftKind = options.craft || 'hand';
  const craftLoops = options.loops || 1.5;
  let craftEnd = 0;
  if (scenario === 'craft' && !CRAFT_KEYS[craftKind]) return { error: 'výroba potřebuje --craft hand|bench|fire' };
  const actions = {
    strike: () => strikes ? primary.cooldown * strikes : player.strike(anim),
    dodge: () => {
      player.dodge(0, 1);
      return player.dodgeTimer;
    },
    pickup: () => player.pickUp('pickup', root.position.add(new Vector3(0, 0.05, PLAYER_BASE.handReach.pickup))),
    evade: () => player.evade() + 0.3,
    talk: () => {
      player.talkKey = options.talk === 'B' ? 'talkA' : 'talkB';
      return player.gesture() + 0.3;
    },
    craft: () => {
      const [enter, work] = CRAFT_KEYS[craftKind];
      player.startCraftPose(craftKind, { x: 0, z: 1 });
      craftEnd = (enter ? player.animLength(enter, 0) : 0) + player.animLength(work, 0) * craftLoops;
      return craftEnd + player.animLength(work.replace('Work', 'Out'), 1.2) + 0.4;
    },
    loot: () => {
      player.pickUp('lootDown');
      craftEnd = player.animLength('lootDown', 0) + (options.kneel ?? 2.5);
      return craftEnd + player.animLength('lootUp', 0) + 0.3;
    },
    read: () => {
      const { read } = readItem;
      player.startCraftPose('scroll');
      player.holdScroll(read.hold, readInk);
      craftEnd = read.seconds;
      return read.seconds + 0.5;
    },
    fish: () => {
      player.startFishing({ x: 0, z: 1 });
      const motion = options.motion || 'idle';
      if (motion !== 'idle') player.fishMotion(motion);
      if (motion === 'cast') player.tackle.cast({ x: 0, z: 5 }, 0.8);
      if (motion === 'fight') player.tackle.fight({ x: 0.6, z: 4 }, 0.8);
      return options.seconds || 2;
    },
    sit: () => {
      player.sitOn(STAGE_SEAT);
      return player.animLength('sitDown', 0) + SIT_HOLD + player.animLength('sitUp', 0) + 0.3;
    },
    eat: () => {
      const swig = Boolean(foodDef.food.swig);
      player.eat(mealHold, swig);
      return swig ? player.eatTimer + 0.3 : EAT_LENGTH;
    },
    use: () => {
      player.useToward(0.4, 2);
      return USE_LENGTH;
    },
    drink: () => player.drink(new Vector3(0, -(options.depth ?? DRINK_DEPTH), options.ahead ?? DRINK_AHEAD)) + DRINK_RISE,
    draw: () => {
      player.weaponDrawn = true;
      player.setHeldTool(sheathKey, false, true);
      return HIP_LENGTH;
    },
    sheath: () => {
      player.weaponDrawn = false;
      player.setHeldTool(null, false, true);
      return HIP_LENGTH;
    },
    grab: () => {
      player.setOffHandTool(options.grab);
      return HIP_LENGTH;
    },
    putaway: () => {
      player.setOffHandTool(null);
      return HIP_LENGTH;
    },
  };
  if ((scenario === 'draw' || scenario === 'sheath') && !sheathKey) return { error: 'tasení potřebuje --sheath <zbraň>' };
  if (scenario === 'grab' && !TOOL_TYPES[options.grab]) return { error: 'vytažení potřebuje --grab <nástroj>' };
  if (scenario === 'grab') {
    player.prefetchTool(options.grab);
    await waitFor(() => player.toolTemplates[TOOL_TYPES[options.grab].model]);
    player.setOffHandTool(options.grab, true);
    await scene.whenReadyAsync();
    scene.render();
    player.setOffHandTool(null, true);
  }
  if (scenario === 'eat' || scenario === 'read') {
    const hold = scenario === 'read' ? readItem.read.hold : mealHold;
    if (scenario === 'read') await warmScrollInk(scene, readInk);
    const warm = await player.itemWarmup({ meals: hold ? [hold] : [] });
    const meshes = warm.meshes.filter((mesh) => mesh.material && !mesh.isDisposed());
    await Promise.all(meshes.map((mesh) => mesh.material.forceCompilationAsync(mesh).catch(() => null)));
    warm.dispose();
  }
  const action = actions[scenario] || null;
  const lead = action ? options.lead || 0 : 0;
  let seconds = options.seconds || 2;
  if (action) {
    const length = HIP_SCENES.includes(scenario) ? HIP_LENGTH : action();
    if (scenario === 'fish') {
      await player.tackle.ready;
      await Promise.all(player.tackle.meshes().map((mesh) => mesh.material.forceCompilationAsync(mesh)));
    }
    player.strikeTimer = 0;
    player.pickupTimer = 0;
    player.dodgeTimer = 0;
    player.dodgeWait = 0;
    player.stopEating();
    player.stopDrinking();
    player.useTimer = 0;
    player.seat = null;
    player.craftPose = null;
    player.flinchTimer = 0;
    player.talkTimer = 0;
    player.play(player.idleAnim(), true);
    seconds = options.seconds || lead + length + (lead ? 0.5 : 0.2);
  }
  if (scenario === 'walk' || scenario === 'run') player.play(scenario, true);
  const moving = scenario === 'walk' || scenario === 'run';
  const tracks = scenario === 'tracks' ? walkTracks(player, scene, Boolean(options.run), sand) : null;

  const count = Math.max(1, options.frames || 8);
  const from = Math.min(seconds, options.from || 0);
  const shots = Array.from({ length: count }, (_, index) => from + ((seconds - from) * index) / Math.max(1, count - 1));
  const frames = [];
  let clock = 0;
  let started = !action;
  const aimFocus = () => {
    if (options.focus === 'tool' && player.toolNode) {
      const { min, max } = player.toolNode.getHierarchyBoundingVectors(true);
      camera.target.copyFrom(Vector3.Center(min, max));
      return;
    }
    const focus = focusOn ? focusOn() : null;
    if (focus) camera.target.copyFrom(focus.getAbsolutePosition());
  };
  for (const time of shots) {
    let stepped = false;
    while (clock + STEP <= time + 1e-9) {
      if (!started && clock >= lead - 1e-9) {
        action();
        started = true;
      }
      if (started && strikes) {
        attack.update(STEP);
        if (strikesLeft > 0 && attack.swingAt(root.position.x, root.position.z + 1, player)) strikesLeft--;
      }
      player.kneeling = scenario === 'loot' && clock < lead + craftEnd;
      if (scenario === 'craft' && player.craftPose && player.craftPose.phase === 'work' && clock >= lead + craftEnd) player.endCraftPose();
      if (scenario === 'read' && player.craftPose && clock >= lead + craftEnd) {
        player.endCraftPose();
        player.dropScroll();
      }
      if (scenario === 'sit' && player.seat && player.seat.phase === 'sit' && clock >= lead + player.animLength('sitDown', 0) + SIT_HOLD) player.standUp();
      if (tracks) tracks.step();
      else if (!moving) player.update(STEP);
      if (poseTarget) poseTarget(STEP, clock);
      aimFocus();
      scene.render();
      clock += STEP;
      stepped = true;
    }
    if (tracks) await scene.whenReadyAsync();
    if (!stepped || tracks) {
      aimFocus();
      scene.render();
    }
    frames.push({
      time: Number(time.toFixed(2)),
      label: tracks ? `${player.currentKey || ''} stopy ${tracks.count}` : player.strikeTimer > 0 && player.swingProfile ? player.strikeAnim : player.currentKey || '',
      tool: toolReport(player),
      head: headReport(player),
      rightWrist: wristReport(player.armNodes, 1),
      leftWrist: wristReport(player.leftArm, -1),
      offHand: offHandReport(player),
      hand: player.handSlot ? rounded(player.handSlot.getAbsolutePosition().y, 2) : null,
      image: canvas.toDataURL('image/png'),
    });
  }
  return {
    player: true,
    creature: `postava-${toolKey || sheathKey || 'bez-nastroje'}${target ? '-' + options.target : ''}`,
    height: Number(height.toFixed(2)),
    groundLine: null,
    frames,
  };
}
