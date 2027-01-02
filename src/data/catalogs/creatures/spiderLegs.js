// Nohy pavouka: každé chodidlo si drží svoje místo na zemi a přešlápne, až když se tělo posune nebo otočí, takže nohy nekloužou.
// Nohy se střídají po čtyřech. Klouby mezi tělem a chodidlem se dopočítají, koleno míří nahoru (při smrti do strany).
// Počítá se v prostoru modelu (hlava k +Z, výška Y); délky jsou v jednotkách modelu, místa chodidel ve světě.

const STANCE = 0.58;
const STROKE = { slow: 0.75, fast: 1.2, longest: 1.55, fullSpeed: 6.5 };
const STEPS_PER_SECOND = 4.4;
const TURN_REACH = 2.1;
const MOVING_SPEED = 0.3;
const SWING_SECONDS = { min: 0.09, max: 0.27, settle: 0.2 };
const SETTLE_GAP = 0.14;
const SETTLE_TOGETHER = 2;
const STRETCH_LIMIT = 1.15;
const SNAP_LIMIT = 3.5;
const STEP_HEIGHT = { slow: 0.26, fast: 0.4 };
const SPEED_FILTER = 11;
const COXA_SHARE = 0.35;
const LIFT_CURL = 0.3;
const HELD = 0.35;

export const vec = (x = 0, y = 0, z = 0) => ({ x, y, z });
export const quat = (x = 0, y = 0, z = 0, w = 1) => ({ x, y, z, w });
export const clamp = (value, from, to) => Math.max(from, Math.min(to, value));
export const mix = (from, to, share) => from + (to - from) * share;

export function smooth(value) {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

export function multiply(out, a, b) {
  const x = a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y;
  const y = a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x;
  const z = a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w;
  const w = a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z;
  out.x = x;
  out.y = y;
  out.z = z;
  out.w = w;
  return out;
}

export function around(out, axis, angle) {
  const s = Math.sin(angle / 2);
  out.x = axis.x * s;
  out.y = axis.y * s;
  out.z = axis.z * s;
  out.w = Math.cos(angle / 2);
  return out;
}

export function rotate(out, q, v) {
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  const x = v.x + q.w * tx + q.y * tz - q.z * ty;
  const y = v.y + q.w * ty + q.z * tx - q.x * tz;
  const z = v.z + q.w * tz + q.x * ty - q.y * tx;
  out.x = x;
  out.y = y;
  out.z = z;
  return out;
}

export function inverse(out, q) {
  out.x = -q.x;
  out.y = -q.y;
  out.z = -q.z;
  out.w = q.w;
  return out;
}

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const length = (v) => Math.sqrt(dot(v, v));

function between(out, from, to) {
  const scale = length(from) * length(to);
  out.x = from.y * to.z - from.z * to.y;
  out.y = from.z * to.x - from.x * to.z;
  out.z = from.x * to.y - from.y * to.x;
  out.w = scale + dot(from, to);
  const size = Math.sqrt(out.x * out.x + out.y * out.y + out.z * out.z + out.w * out.w);
  if (size < 1e-6) return Object.assign(out, quat());
  out.x /= size;
  out.y /= size;
  out.z /= size;
  out.w /= size;
  return out;
}

function offset(out, from, q, v) {
  rotate(out, q, v);
  out.x += from.x;
  out.y += from.y;
  out.z += from.z;
  return out;
}

const UP = vec(0, 1, 0);
const scratch = {
  q: Array.from({ length: 6 }, () => quat()),
  p: Array.from({ length: 6 }, () => vec()),
  turn: quat(), bend: quat(), back: quat(), local: quat(), claw: quat(), curl: quat(),
  a: vec(), b: vec(), dir: vec(), pole: vec(), elbow: vec(), up: vec(), rest: vec(),
};

export function measureLeg(leg, frame) {
  const q = [];
  const p = [];
  leg.joints.forEach((joint, index) => {
    const parentQ = index ? q[index - 1] : frame.q;
    const parentP = index ? p[index - 1] : frame.p;
    p.push(offset(vec(), parentP, parentQ, joint.at));
    q.push(multiply(quat(), parentQ, joint.base));
  });
  const tip = p[5];
  const flat = vec(tip.x - p[0].x, 0, tip.z - p[0].z);
  const reach = length(flat);
  const hinge = vec(flat.z / reach, 0, -flat.x / reach);
  leg.side = tip.x < 0 ? -1 : 1;
  leg.home = vec(tip.x, tip.y, tip.z);
  leg.direction = vec(flat.x / reach, 0, flat.z / reach);
  leg.hinges = [3, 4].map((index) => rotate(vec(), inverse(quat(), q[index - 1]), hinge));
  leg.clawRest = q[5];
}

export function createGait(legs) {
  for (const leg of legs) {
    leg.foot = { x: 0, z: 0 };
    leg.local = vec(leg.home.x, leg.home.y, leg.home.z);
    leg.from = { x: 0, z: 0 };
    leg.swing = -1;
    leg.swingSeconds = SWING_SECONDS.settle;
    leg.cycle = -1;
  }
  return { legs, phase: Math.random(), vx: 0, vz: 0, turn: 0, body: null, drift: vec() };
}

function toLocal(body, scale, x, z) {
  const c = Math.cos(body.facing);
  const s = Math.sin(body.facing);
  const dx = (x - body.x) / scale;
  const dz = (z - body.z) / scale;
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

function toWorld(body, scale, x, z) {
  const c = Math.cos(body.facing);
  const s = Math.sin(body.facing);
  return { x: body.x + (x * c + z * s) * scale, z: body.z + (z * c - x * s) * scale };
}

function landing(leg, gait, half) {
  const angle = clamp(gait.turn * half, -0.5, 0.5);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  let dx = leg.home.x * c + leg.home.z * s - leg.home.x + gait.vx * half;
  let dz = leg.home.z * c - leg.home.x * s - leg.home.z + gait.vz * half;
  const size = Math.hypot(dx, dz);
  const limit = STROKE.longest * 0.52;
  if (size > limit) {
    dx *= limit / size;
    dz *= limit / size;
  }
  return { x: leg.home.x + dx, z: leg.home.z + dz };
}

export function stepGait(gait, body, scale, seconds) {
  const last = gait.body;
  const jumped = last && Math.hypot(body.x - last.x, body.z - last.z) > SNAP_LIMIT * scale;
  if (!last || jumped) {
    for (const leg of gait.legs) {
      leg.foot = toWorld(body, scale, leg.home.x, leg.home.z);
      leg.swing = -1;
    }
    gait.vx = 0;
    gait.vz = 0;
    gait.turn = 0;
  } else if (seconds > 0) {
    const moved = toLocal(body, scale, last.x, last.z);
    let turned = body.facing - last.facing;
    turned = Math.atan2(Math.sin(turned), Math.cos(turned));
    const follow = 1 - Math.exp(-SPEED_FILTER * seconds);
    gait.vx += (-moved.x / seconds - gait.vx) * follow;
    gait.vz += (-moved.z / seconds - gait.vz) * follow;
    gait.turn += (turned / seconds - gait.turn) * follow;
  }
  gait.body = { x: body.x, z: body.z, facing: body.facing };

  const speed = Math.hypot(gait.vx, gait.vz) + Math.abs(gait.turn) * TURN_REACH;
  const pace = clamp(speed / STROKE.fullSpeed, 0, 1);
  const stroke = clamp((STANCE * speed) / STEPS_PER_SECOND, mix(STROKE.slow, STROKE.fast, pace), STROKE.longest);
  const moving = speed > MOVING_SPEED;
  const rate = moving ? (STANCE * speed) / stroke : 0;
  const half = moving ? stroke / speed / 2 : 0;
  gait.pace = pace;
  gait.moving = moving;
  gait.phase += rate * seconds;

  let inAir = gait.legs.filter((leg) => leg.swing >= 0).length;
  let drift = 0;
  let driftZ = 0;
  for (const leg of gait.legs) {
    if (leg.hold > HELD) {
      leg.foot = toWorld(body, scale, leg.home.x, leg.home.z);
      leg.swing = -1;
    }
    const spot = toLocal(body, scale, leg.foot.x, leg.foot.z);
    const gap = Math.hypot(spot.x - leg.home.x, spot.z - leg.home.z);
    if (leg.swing < 0 && !(leg.hold > HELD)) {
      const turn = gait.phase + leg.offset;
      const cycle = Math.floor(turn);
      const due = moving && turn - cycle >= STANCE && leg.cycle !== cycle;
      const settle = !moving && gap > SETTLE_GAP && inAir < SETTLE_TOGETHER
        && !gait.legs.some((other) => other.swing >= 0 && other.side === leg.side && Math.abs(other.row - leg.row) === 1);
      if (due || settle || gap > STRETCH_LIMIT) {
        if (moving) leg.cycle = cycle;
        leg.swing = 0;
        leg.from = { x: leg.foot.x, z: leg.foot.z };
        leg.swingSeconds = moving ? clamp((1 - STANCE) / rate, SWING_SECONDS.min, SWING_SECONDS.max) : SWING_SECONDS.settle;
        inAir += 1;
      }
    }
    let lift = 0;
    if (leg.swing >= 0) {
      leg.swing = Math.min(1, leg.swing + seconds / leg.swingSeconds);
      const from = toLocal(body, scale, leg.from.x, leg.from.z);
      const to = landing(leg, gait, half);
      const share = smooth(leg.swing);
      spot.x = mix(from.x, to.x, share);
      spot.z = mix(from.z, to.z, share);
      lift = Math.sin(Math.PI * Math.pow(leg.swing, 0.8));
      leg.foot = toWorld(body, scale, spot.x, spot.z);
      if (leg.swing >= 1) leg.swing = -1;
    }
    leg.lift = lift;
    leg.local.x = spot.x;
    leg.local.y = leg.home.y + lift * mix(STEP_HEIGHT.slow, STEP_HEIGHT.fast, pace) * leg.high;
    leg.local.z = spot.z;
    drift += spot.x - leg.home.x;
    driftZ += spot.z - leg.home.z;
  }
  gait.drift.x = drift / gait.legs.length;
  gait.drift.z = driftZ / gait.legs.length;
}

export function solveLeg(leg, frame, target, { splay = 0, tilt = 0, curl = 0, grip = 1 } = {}) {
  const { q, p, turn, bend, back, local, claw, curl: fold, a, b, dir, pole, elbow, up, rest } = scratch;
  const { joints } = leg;
  rotate(up, frame.lean, UP);
  rotate(rest, frame.lean, leg.direction);

  offset(p[0], frame.p, frame.q, joints[0].at);
  a.x = target.x - p[0].x;
  a.y = target.y - p[0].y;
  a.z = target.z - p[0].z;
  const rise = dot(a, up);
  a.x -= up.x * rise;
  a.y -= up.y * rise;
  a.z -= up.z * rise;
  const sine = (rest.y * a.z - rest.z * a.y) * up.x + (rest.z * a.x - rest.x * a.z) * up.y + (rest.x * a.y - rest.y * a.x) * up.z;
  const yaw = clamp(Math.atan2(sine, dot(rest, a)), -1.2, 1.2);
  around(turn, up, yaw * COXA_SHARE);
  multiply(q[0], turn, multiply(q[0], frame.q, joints[0].base));

  const bends = curl + leg.lift * LIFT_CURL;
  for (let index = 1; index < 6; index += 1) {
    offset(p[index], p[index - 1], q[index - 1], joints[index].at);
    if ((index === 3 || index === 4) && bends) {
      around(fold, leg.hinges[index - 3], bends);
      multiply(joints[index].bent, fold, joints[index].base);
    } else Object.assign(joints[index].bent, joints[index].base);
    multiply(q[index], q[index - 1], joints[index].bent);
  }

  a.x = p[2].x - p[1].x;
  a.y = p[2].y - p[1].y;
  a.z = p[2].z - p[1].z;
  b.x = p[5].x - p[2].x;
  b.y = p[5].y - p[2].y;
  b.z = p[5].z - p[2].z;
  const upper = length(a);
  const lower = length(b);
  dir.x = target.x - p[1].x;
  dir.y = target.y - p[1].y;
  dir.z = target.z - p[1].z;
  const wanted = Math.max(1e-4, length(dir));
  const reach = clamp(wanted, Math.abs(upper - lower) + 0.02, (upper + lower) * 0.995);
  dir.x /= wanted;
  dir.y /= wanted;
  dir.z /= wanted;
  const upright = Math.cos(tilt);
  const sideways = Math.sin(tilt);
  pole.x = mix(up.x, rest.x, splay) * upright + (up.y * rest.z - up.z * rest.y) * sideways;
  pole.y = mix(up.y, rest.y, splay) * upright + (up.z * rest.x - up.x * rest.z) * sideways;
  pole.z = mix(up.z, rest.z, splay) * upright + (up.x * rest.y - up.y * rest.x) * sideways;
  const along = dot(pole, dir);
  pole.x -= dir.x * along;
  pole.y -= dir.y * along;
  pole.z -= dir.z * along;
  const width = Math.max(1e-4, length(pole));
  const near = (upper * upper - lower * lower + reach * reach) / (2 * reach);
  const out = Math.sqrt(Math.max(0, upper * upper - near * near)) / width;
  elbow.x = dir.x * near + pole.x * out;
  elbow.y = dir.y * near + pole.y * out;
  elbow.z = dir.z * near + pole.z * out;
  between(bend, a, elbow);
  multiply(q[1], bend, q[1]);
  rotate(b, bend, b);
  a.x = dir.x * reach - elbow.x;
  a.y = dir.y * reach - elbow.y;
  a.z = dir.z * reach - elbow.z;
  between(turn, b, a);
  multiply(bend, turn, bend);
  multiply(q[2], bend, q[2]);
  multiply(q[3], bend, q[3]);
  multiply(q[4], bend, q[4]);

  write(joints[0], multiply(local, inverse(back, frame.q), q[0]));
  write(joints[1], multiply(local, inverse(back, q[0]), q[1]));
  write(joints[2], multiply(local, inverse(back, q[1]), q[2]));
  write(joints[3], joints[3].bent);
  write(joints[4], joints[4].bent);
  around(turn, UP, yaw);
  multiply(claw, turn, leg.clawRest);
  multiply(local, inverse(back, q[4]), claw);
  write(joints[5], blend(local, joints[5].base, local, grip * (1 - leg.lift * 0.6)));
}

function blend(out, from, to, share) {
  const sign = from.x * to.x + from.y * to.y + from.z * to.z + from.w * to.w < 0 ? -1 : 1;
  const x = mix(from.x, to.x * sign, share);
  const y = mix(from.y, to.y * sign, share);
  const z = mix(from.z, to.z * sign, share);
  const w = mix(from.w, to.w * sign, share);
  const size = Math.sqrt(x * x + y * y + z * z + w * w) || 1;
  out.x = x / size;
  out.y = y / size;
  out.z = z / size;
  out.w = w / size;
  return out;
}

export function write(joint, q) {
  joint.node.rotationQuaternion.copyFromFloats(q.x, q.y, q.z, q.w);
}
