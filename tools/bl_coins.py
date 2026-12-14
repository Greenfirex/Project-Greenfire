# Ikony zlaťáků: z jednoho modelu mince poskládá samostatnou minci a tři různě velké hromádky.
# blender --background --factory-startup --python tools/bl_coins.py -- '{"src": "...glb", "out": "složka"}'
import bpy, json, sys, math, random
from mathutils import Vector, Matrix, Euler

args = json.loads(sys.argv[sys.argv.index('--') + 1])
size = args.get('size', 256)
yaw = math.radians(args.get('yaw', 20))
pitch = math.radians(args.get('pitch', 42))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=args['src'])
scene = bpy.context.scene

coin = next(o for o in scene.objects if o.type == 'MESH')
world = coin.matrix_world.copy()
coin.parent = None
coin.data.transform(Matrix.Rotation(math.radians(-90), 4, 'X') @ world)
coin.matrix_world = Matrix.Identity(4)
points = [v.co.copy() for v in coin.data.vertices]
lo = Vector((min(p.x for p in points), min(p.y for p in points), min(p.z for p in points)))
hi = Vector((max(p.x for p in points), max(p.y for p in points), max(p.z for p in points)))
fit = Matrix.Scale(2.0 / (hi.x - lo.x), 4) @ Matrix.Translation(-(lo + hi) * 0.5)
coin.data.transform(fit)
thick = (hi.z - lo.z) * 2.0 / (hi.x - lo.x)
points = [v.co.copy() for v in coin.data.vertices][::7]
scene.collection.objects.unlink(coin)


def flat(x, y, level, tilt=(0, 0), turn=0):
    return ((x, y, thick * (level + 0.5)), (math.radians(tilt[0]), math.radians(tilt[1]), math.radians(turn)))


def stack(x, y, count, rng):
    return [flat(x + rng.uniform(-0.09, 0.09), y + rng.uniform(-0.09, 0.09), k, turn=rng.uniform(0, 360)) for k in range(count)]


def single(rng):
    return [flat(0, 0, 0, tilt=(6, -8), turn=10)]


def small(rng):
    return [
        flat(-0.55, 0.15, 0, turn=20),
        flat(0.95, -0.35, 0, turn=-35),
        flat(0.05, -0.15, 1.15, tilt=(8, -12), turn=10),
    ]


def medium(rng):
    return (stack(-0.7, 0.8, 7, rng) + stack(1.2, 0.5, 4, rng) + stack(-0.9, -1.0, 2, rng)
            + [flat(0.75, -1.25, 0, turn=40), flat(0.95, -0.95, 1.1, tilt=(10, 14), turn=-20)])


def large(rng):
    coins = []
    level = 0.0
    for count, radius in ((22, 2.9), (19, 2.4), (16, 2.0), (13, 1.6), (10, 1.25), (8, 0.95), (6, 0.7), (4, 0.45), (2, 0.25), (1, 0.0)):
        for k in range(count):
            angle = math.tau * (k + rng.uniform(-0.3, 0.3)) / count
            reach = radius * (rng.uniform(0.85, 1.05) if k % 3 else rng.uniform(0.3, 0.7))
            coins.append(flat(math.cos(angle) * reach, math.sin(angle) * reach, level + rng.uniform(-0.3, 0.5),
                              tilt=(rng.uniform(-18, 18), rng.uniform(-18, 18)), turn=rng.uniform(0, 360)))
        level += 1.05
    coins += [flat(3.6, -1.4, 0, turn=30), flat(-3.5, -1.6, 0, turn=-50), flat(1.2, -3.5, 0.3, tilt=(14, 6))]
    return coins


view = Vector((math.sin(yaw) * math.cos(pitch), -math.cos(yaw) * math.cos(pitch), math.sin(pitch)))
turn = (-view).to_track_quat('-Z', 'Y')
right = turn @ Vector((1, 0, 0))
up = turn @ Vector((0, 1, 0))

cam_data = bpy.data.cameras.new('cam')
cam_data.type = 'ORTHO'
cam = bpy.data.objects.new('cam', cam_data)
scene.collection.objects.link(cam)
cam.rotation_euler = turn.to_euler()
scene.camera = cam

key = bpy.data.lights.new('key', 'SUN')
key.energy = 3.2
key_obj = bpy.data.objects.new('key', key)
key_obj.rotation_euler = (math.radians(40), 0, math.radians(-30))
scene.collection.objects.link(key_obj)

sky = bpy.data.worlds.new('world')
sky.use_nodes = True
sky.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
sky.node_tree.nodes['Background'].inputs[1].default_value = 0.7
scene.world = sky

for engine in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
    try:
        scene.render.engine = engine
        break
    except TypeError:
        pass
scene.render.film_transparent = True
scene.render.resolution_x = size
scene.render.resolution_y = size
scene.view_settings.view_transform = 'Standard'
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'

for name, build in (('gold_one', single), ('gold_small', small), ('gold_medium', medium), ('gold_large', large)):
    placed = []
    across, high = [], []
    for spot, angles in build(random.Random(7)):
        obj = bpy.data.objects.new('copy', coin.data)
        obj.location = spot
        obj.rotation_euler = angles
        scene.collection.objects.link(obj)
        placed.append(obj)
        matrix = Matrix.Translation(Vector(spot)) @ Euler(angles).to_matrix().to_4x4()
        for p in points:
            corner = matrix @ p
            across.append(corner.dot(right))
            high.append(corner.dot(up))
    center = right * (min(across) + max(across)) * 0.5 + up * (min(high) + max(high)) * 0.5
    cam.location = center + view * 40
    cam_data.ortho_scale = max(max(across) - min(across), max(high) - min(high)) * 1.04
    scene.render.filepath = f"{args['out']}/{name}.png"
    bpy.ops.render.render(write_still=True)
    for obj in placed:
        bpy.data.objects.remove(obj)
