# Z otevřené scény v Blenderu uloží tři údery na původní kostru trosečníka.
# Do hry přenese jen pohyb kostí, bez těla, kyje a kamer.
import json
import struct
from pathlib import Path

import bpy
from mathutils import Matrix, Quaternion

assets = Path(__file__).resolve().parents[2] / "public/assets"
source = (assets / "characters/castaway/castaway.glb").read_bytes()
model = json.loads(source[20:20 + struct.unpack_from("<I", source, 12)[0]])
scene = bpy.context.scene
rig, = [obj for obj in scene.objects if obj.type == "ARMATURE"]
bones = rig.pose.bones
nodes = model["nodes"]
root = next(i for i, n in enumerate(nodes) if n["name"] == "Hips")
parents = {c: i for i, n in enumerate(nodes) for c in n.get("children", [])}
rest = {}


def collect(index, parent):
    node = nodes[index]
    x, y, z, w = node.get("rotation", [0, 0, 0, 1])
    rest[index] = parent @ Quaternion((w, x, y, z))
    for child in node.get("children", []):
        collect(child, rest[index])


collect(root, Quaternion())
ids = {i: k for k, i in enumerate(rest)}
output = []
for i in ids:
    node = nodes[i].copy()
    if "children" in node:
        node["children"] = [ids[c] for c in node["children"]]
    output.append(node)

frames = range(scene.frame_start, scene.frame_end + 1)
times = [(f - frames.start) * scene.render.fps_base / scene.render.fps for f in frames]
positions = []
rotations = {i: [] for i in ids}
convert = Matrix.Rotation(-1.5707963267948966, 4, "X")
for frame in frames:
    scene.frame_set(frame)
    world = {}
    for i in ids:
        bone = bones[nodes[i]["name"]]
        delta = convert @ bone.matrix @ bone.bone.matrix_local.inverted() @ convert.inverted()
        world[i] = delta.to_quaternion() @ rest[i]
        if i == root:
            positions.append(tuple(convert @ bone.head))
            q = world[i].copy()
        else:
            q = world[parents[i]].inverted() @ world[i]
        values = rotations[i]
        if values and values[-1].dot(q) < 0:
            q.negate()
        values.append(q)

data = bytearray()
views = []
accessors = []
clips = []


def add(values, kind, count, **extra):
    block = struct.pack(f"<{len(values)}f", *values)
    views.append(dict(buffer=0, byteOffset=len(data), byteLength=len(block)))
    data.extend(block)
    accessors.append(dict(bufferView=len(views)-1, componentType=5126, count=count, type=kind, **extra))
    return len(accessors)-1


def track(index, path, values, kind):
    values = values[start:start + len(times)]
    output_id = add([x for row in values for x in row], kind, len(times))
    clip["channels"].append(dict(sampler=len(clip["samplers"]), target=dict(node=ids[index], path=path)))
    clip["samplers"].append(dict(input=time_id, output=output_id))


if len(times) != 91:
    raise ValueError("Série Učně vyžaduje 91 snímků.")
times = times[:31]
for index, name in enumerate(("Club_Forehand", "Club_Backhand", "Club_Smash")):
    start = index * 30
    clip = {"name": name, "channels": [], "samplers": []}
    clips.append(clip)
    time_id = add(times, "SCALAR", len(times), min=[0], max=[times[-1]])
    track(root, "translation", positions, "VEC3")
    for i, keys in rotations.items():
        track(i, "rotation", [(q.x, q.y, q.z, q.w) for q in keys], "VEC4")

doc = dict(asset=dict(version="2.0"), scene=0, scenes=[dict(nodes=[ids[root]])],
           nodes=output, animations=clips, accessors=accessors, bufferViews=views,
           buffers=[dict(byteLength=len(data))])
header = json.dumps(doc, separators=(",", ":")).encode()
header += b" " * (-len(header) % 4)
glb = struct.pack("<4sIII4s", b"glTF", 2, 28+len(header)+len(data), len(header), b"JSON")
target = assets / "animations/humanoid/club.glb"
target.write_bytes(glb + header + struct.pack("<I4s", len(data), b"BIN\0") + data)
