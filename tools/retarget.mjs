// Převod pohybu z jedné postavy z Meshy na jinou se stejně pojmenovanými kostmi: otočení každé kosti vůči klidové póze
// ve světě se přenese na klidovou pózu cílové postavy (osy kostí mají postavy natočené jinak). Kost, kterou zdroj nemá,
// zůstane v klidu vůči rodiči; kost, kterou nemá cíl, předá své otočení dětem.
// Zdroj s jinak pojmenovanou kostrou (Mixamo) se nejdřív přejmenuje přes `adoptJointNames`.

const RETARGET_FPS = 30;

export const MESHY_FROM_MIXAMO = { prefix: 'mixamorig:', rename: { Spine: 'Spine02', Spine2: 'Spine', Neck: 'neck' } };

function quatMul(a, b) {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
}

function quatInv(a) {
  return [-a[0], -a[1], -a[2], a[3]];
}

function quatSlerp(a, b, t) {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const end = dot < 0 ? b.map((value) => -value) : b;
  dot = Math.abs(dot);
  if (dot > 0.9995) {
    const mixed = a.map((value, index) => value + (end[index] - value) * t);
    const length = Math.hypot(...mixed);
    return mixed.map((value) => value / length);
  }
  const angle = Math.acos(dot);
  const sin = Math.sin(angle);
  const wa = Math.sin((1 - t) * angle) / sin;
  const wb = Math.sin(t * angle) / sin;
  return a.map((value, index) => value * wa + end[index] * wb);
}

export function sampleAt(sampler, time) {
  const times = sampler.getInput().getArray();
  const values = sampler.getOutput().getArray();
  const size = sampler.getOutput().getElementSize();
  const read = (index) => Array.from(values.slice(index * size, index * size + size));
  if (time <= times[0]) return read(0);
  const last = times.length - 1;
  if (time >= times[last]) return read(last);
  let index = 0;
  while (times[index + 1] < time) index += 1;
  const share = (time - times[index]) / (times[index + 1] - times[index]);
  const a = read(index);
  const b = read(index + 1);
  if (size === 4) return quatSlerp(a, b, share);
  return a.map((value, item) => value + (b[item] - value) * share);
}

export function adoptJointNames(doc, { prefix, rename = {} }) {
  for (const joint of doc.getRoot().listSkins()[0].listJoints()) {
    const name = joint.getName();
    if (!name.startsWith(prefix)) joint.setName(`${prefix}${name}`);
    else joint.setName(rename[name.slice(prefix.length)] || name.slice(prefix.length));
  }
}

export function jointNames(doc) {
  const skin = doc.getRoot().listSkins()[0];
  if (!skin) throw new Error('soubor nemá kostru');
  return skin.listJoints().map((joint) => joint.getName());
}

function skeletonOf(doc, names) {
  const nodes = doc.getRoot().listNodes();
  const parent = new Map();
  for (const node of nodes) for (const child of node.listChildren()) parent.set(child, node);
  const wanted = new Set(names);
  const byName = new Map(nodes.filter((node) => wanted.has(node.getName())).map((node) => [node.getName(), node]));
  const restWorld = new Map();
  const worldOf = (node) => {
    if (!node) return [0, 0, 0, 1];
    if (!restWorld.has(node)) restWorld.set(node, quatMul(worldOf(parent.get(node)), node.getRotation()));
    return restWorld.get(node);
  };
  for (const joint of byName.values()) worldOf(joint);
  return { parent, byName, restWorld: (node) => worldOf(node) };
}

export function retargetClip(target, source, clip, file, name = clip, targetJoints = jointNames(target)) {
  const from = source.getRoot().listAnimations().find((animation) => animation.getName() === clip);
  if (!from) throw new Error(`${file}: chybí animace ${clip}`);
  const src = skeletonOf(source, jointNames(source));
  const dst = skeletonOf(target, targetJoints);
  const tracks = new Map();
  let duration = 0;
  for (const channel of from.listChannels()) {
    const node = channel.getTargetNode();
    if (!node) continue;
    tracks.set(`${node.getName()}|${channel.getTargetPath()}`, channel.getSampler());
    const input = channel.getSampler().getInput().getArray();
    duration = Math.max(duration, input[input.length - 1]);
  }
  const count = Math.max(2, Math.round(duration * RETARGET_FPS) + 1);
  const times = Array.from({ length: count }, (_, index) => Math.min(duration, index / RETARGET_FPS));
  const srcHips = src.byName.get('Hips');
  const dstHips = dst.byName.get('Hips');
  const scale = dstHips.getTranslation()[1] / srcHips.getTranslation()[1];
  const joints = [...dst.byName.values()];
  const rotations = new Map(joints.map((joint) => [joint, []]));
  const hipsPath = [];
  for (const time of times) {
    const srcWorld = new Map();
    const srcWorldOf = (node) => {
      if (!node || !src.byName.has(node.getName()) || src.byName.get(node.getName()) !== node) return node ? src.restWorld(node) : [0, 0, 0, 1];
      if (!srcWorld.has(node)) {
        const track = tracks.get(`${node.getName()}|rotation`);
        srcWorld.set(node, quatMul(srcWorldOf(src.parent.get(node)), track ? sampleAt(track, time) : node.getRotation()));
      }
      return srcWorld.get(node);
    };
    const dstWorld = new Map();
    const dstWorldOf = (node) => {
      if (!node || dst.byName.get(node.getName()) !== node) return node ? dst.restWorld(node) : [0, 0, 0, 1];
      if (!dstWorld.has(node)) {
        const twin = src.byName.get(node.getName());
        dstWorld.set(node, twin
          ? quatMul(quatMul(srcWorldOf(twin), quatInv(src.restWorld(twin))), dst.restWorld(node))
          : quatMul(dstWorldOf(dst.parent.get(node)), node.getRotation()));
      }
      return dstWorld.get(node);
    };
    for (const joint of joints) rotations.get(joint).push(...quatMul(quatInv(dstWorldOf(dst.parent.get(joint))), dstWorldOf(joint)));
    const move = tracks.get('Hips|translation');
    const at = move ? sampleAt(move, time) : srcHips.getTranslation();
    const rest = srcHips.getTranslation();
    const own = dstHips.getTranslation();
    hipsPath.push(...own.map((value, index) => value + (at[index] - rest[index]) * scale));
  }
  const buffer = target.getRoot().listBuffers()[0];
  const input = target.createAccessor().setType('SCALAR').setArray(new Float32Array(times)).setBuffer(buffer);
  const animation = target.createAnimation(name);
  const add = (node, pathName, type, values) => {
    const output = target.createAccessor().setType(type).setArray(new Float32Array(values)).setBuffer(buffer);
    const sampler = target.createAnimationSampler().setInterpolation('LINEAR').setInput(input).setOutput(output);
    animation.addSampler(sampler);
    animation.addChannel(target.createAnimationChannel().setTargetNode(node).setTargetPath(pathName).setSampler(sampler));
  };
  for (const joint of joints) add(joint, 'rotation', 'VEC4', rotations.get(joint));
  add(dstHips, 'translation', 'VEC3', hipsPath);
}
