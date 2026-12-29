# Postaví v Blenderu čtyři luční květiny (kopretina, žlutý trs, ibišek, korálové zvonky) a vyfotí je.
# Spuštění: blender --background --factory-startup --python bl_flowers.py -- <složka> [white yellow pink coral]
# Barvy jsou přímo v bodech modelu, květiny proto nemají žádný obrázek. Rozměry jsou v metrech, pata stonku je na nule.
import bpy
import math
import os
import random
import sys
from mathutils import Matrix, Vector

ARGS = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(ARGS[0])
WANTED = ARGS[1:] or ['white', 'yellow', 'pink', 'coral']
os.makedirs(OUT, exist_ok=True)


def linear(rgb):
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb)


def hexc(text):
    return tuple(int(text[i:i + 2], 16) / 255 for i in (0, 2, 4))


def mix(a, b, t):
    t = max(0.0, min(1.0, t))
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def ramp(stops, t):
    for (a, ca), (b, cb) in zip(stops, stops[1:]):
        if t <= b:
            return mix(ca, cb, (t - a) / (b - a))
    return stops[-1][1]


STEM_LOW, STEM_HIGH = hexc('35592a'), hexc('6b9440')
LEAF = [(0, hexc('2c5226')), (0.5, hexc('4a7c34')), (1, hexc('7ba048'))]


class Plant:
    def __init__(self, name, seed):
        self.name = name
        self.verts, self.faces, self.colors = [], [], []
        self.dice = random.Random(seed)

    def vert(self, point, color):
        self.verts.append(tuple(point))
        self.colors.append(color)
        return len(self.verts) - 1

    def between(self, low, high):
        return self.dice.uniform(low, high)

    def stem(self, points, radius, colors=(STEM_LOW, STEM_HIGH), sides=4, tip=0.6):
        rows = []
        for i, point in enumerate(points):
            t = i / (len(points) - 1)
            size = radius * (1 + (tip - 1) * t)
            rows.append([self.vert(Vector(point) + Vector((math.cos(a), math.sin(a), 0)) * size, mix(*colors, t))
                         for a in (2 * math.pi * k / sides for k in range(sides))])
        for low, high in zip(rows, rows[1:]):
            for k in range(sides):
                n = (k + 1) % sides
                self.faces.append((low[k], low[n], high[n], high[k]))

    def blade(self, frame, shape, stops, fold=0.12, ruffle=0.0, vein=0.0):
        rows = []
        for i, (along, width, lift) in enumerate(shape):
            t = i / (len(shape) - 1)
            color = ramp(stops, t)
            row = []
            for k in (-1, 0, 1):
                wave = ruffle * t * (1 if (i + (k > 0)) % 2 else -1) if k else 0
                point = Vector((along, k * width, lift + (fold * width if k else 0) + wave))
                row.append(self.vert(frame @ point, mix(color, stops[0][1], vein * (1 - t)) if k == 0 else color))
            rows.append(row)
        for low, high in zip(rows, rows[1:]):
            for k in range(2):
                self.faces.append((low[k], high[k], high[k + 1], low[k + 1]))

    def dome(self, frame, radius, height, low, high, sides=8, rings=2):
        rows = []
        for ring in range(rings):
            a = math.pi / 2 * ring / rings
            rows.append([self.vert(frame @ Vector((math.cos(b) * radius * math.cos(a), math.sin(b) * radius * math.cos(a), height * math.sin(a))),
                                   mix(low, high, ring / rings)) for b in (2 * math.pi * k / sides for k in range(sides))])
        top = self.vert(frame @ Vector((0, 0, height)), high)
        for a, b in zip(rows, rows[1:]):
            for k in range(sides):
                self.faces.append((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
        for k in range(sides):
            self.faces.append((rows[-1][k], rows[-1][(k + 1) % sides], top))

    def ground_leaves(self, count, length, width, rise, stops=LEAF, spin=0.0):
        for i in range(count):
            angle = spin + 2 * math.pi * i / count + self.between(-0.25, 0.25)
            size = length * self.between(0.75, 1.1)
            frame = Matrix.Rotation(angle, 4, 'Z')
            self.blade(frame, [(0.004, width * 0.25, 0.0), (size * 0.35, width * 0.85, rise * 0.75), (size * 0.7, width, rise),
                               (size, width * 0.08, rise * 0.55)], stops, 0.35)


def curve(foot, top, bend, count=5):
    foot, top, bend = Vector(foot), Vector(top), Vector(bend)
    return [foot.lerp(top, i / (count - 1)) + bend * math.sin(math.pi * i / (count - 1)) for i in range(count)]


def facing(center, lean, yaw):
    return Matrix.Translation(Vector(center)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(lean, 4, 'Y')


def white():
    p = Plant('flower_white', 3)
    stops = [(0, hexc('c9cf9f')), (0.3, hexc('e6e3d4')), (1, hexc('f3efe6'))]
    p.ground_leaves(7, 0.13, 0.017, 0.055)
    for x, y, height, size, yaw in ((0.015, 0.01, 0.30, 0.074, 0.4), (-0.065, 0.045, 0.235, 0.064, 2.4), (0.035, -0.075, 0.20, 0.058, -1.3)):
        top = (x * 1.5, y * 1.5, height)
        p.stem(curve((x * 0.3, y * 0.3, 0), top, (x * 0.15, y * 0.15, 0)), 0.0048)
        head = facing(top, 0.30, yaw)
        for i in range(12):
            turn = head @ Matrix.Rotation(2 * math.pi * i / 12 + p.between(-0.05, 0.05), 4, 'Z')
            reach = size * p.between(0.92, 1.05)
            dip = p.between(-0.006, 0.004)
            p.blade(turn, [(size * 0.16, size * 0.07, 0.002), (reach * 0.6, size * 0.155, 0.009), (reach, size * 0.075, dip)], stops, -0.18)
        p.dome(head @ Matrix.Translation((0, 0, 0.001)), size * 0.29, size * 0.24, hexc('b8761c'), hexc('eebd34'))
    return p


def yellow():
    p = Plant('flower_yellow', 8)
    stops = [(0, hexc('c98a1a')), (0.45, hexc('e8b92c')), (1, hexc('f1d250'))]
    p.ground_leaves(9, 0.12, 0.024, 0.06)
    for i in range(7):
        angle = 2.4 * i
        reach = 0.028 + 0.034 * math.sqrt(i)
        height = 0.245 - 0.018 * i + p.between(-0.012, 0.012)
        top = (math.cos(angle) * reach, math.sin(angle) * reach, height)
        p.stem(curve((top[0] * 0.2, top[1] * 0.2, 0), top, (top[0] * 0.12, top[1] * 0.12, 0), 4), 0.0040, sides=3)
        size = p.between(0.036, 0.046)
        head = facing(top, 0.15 + reach * 3.5, angle)
        for k in range(5):
            turn = head @ Matrix.Rotation(2 * math.pi * k / 5, 4, 'Z')
            p.blade(turn, [(size * 0.10, size * 0.14, 0.0), (size * 0.62, size * 0.46, size * 0.22), (size, size * 0.24, size * 0.26)], stops, 0.2)
        p.dome(head, size * 0.24, size * 0.30, hexc('8a5a14'), hexc('cf9422'), 6, 1)
    return p


def pink():
    p = Plant('flower_pink', 5)
    stops = [(0, hexc('6d1236')), (0.22, hexc('a92d5a')), (0.5, hexc('d9668f')), (1, hexc('eda3b8'))]
    wide = [(0, hexc('24481f')), (0.5, hexc('3c6c2d')), (1, hexc('5f8f3b'))]
    p.ground_leaves(6, 0.15, 0.040, 0.07, wide)
    for x, y, height, size, yaw in ((0.03, 0.0, 0.30, 0.098, 0.1), (-0.07, 0.06, 0.215, 0.080, 2.4)):
        top = (x * 1.4, y * 1.4, height)
        path = curve((x * 0.2, y * 0.2, 0), top, (x * 0.2, y * 0.2, 0))
        p.stem(path, 0.0062)
        for side, at in ((1, 1), (-1, 2)):
            leaf = Matrix.Translation(path[at]) @ Matrix.Rotation(yaw + side * 1.6, 4, 'Z')
            p.blade(leaf, [(0, 0.006, 0), (0.035, 0.026, 0.020), (0.065, 0.022, 0.022), (0.092, 0.002, 0.008)], wide, 0.3)
        head = facing(top, 0.62, yaw)
        for k in range(5):
            turn = head @ Matrix.Rotation(2 * math.pi * k / 5, 4, 'Z') @ Matrix.Rotation(0.16, 4, 'X')
            p.blade(turn, [(size * 0.03, size * 0.10, 0), (size * 0.32, size * 0.34, size * 0.20), (size * 0.66, size * 0.56, size * 0.30),
                           (size * 0.92, size * 0.46, size * 0.24), (size * 1.02, size * 0.16, size * 0.16)], stops, 0.12, size * 0.035, 0.45)
        rod = [head @ Vector((0, 0, size * 0.05)), head @ Vector((size * 0.02, 0, size * 0.45)), head @ Vector((size * 0.10, 0, size * 0.82))]
        p.stem(rod, size * 0.045, (hexc('c2456a'), hexc('f0c063')), 4, 0.7)
        p.dome(Matrix.Translation(rod[-1]) @ Matrix.Rotation(0.62, 4, 'Y'), size * 0.085, size * 0.12, hexc('e2a02c'), hexc('f7d768'), 5, 1)
    return p


def coral():
    p = Plant('flower_coral', 11)
    bell = [(0, hexc('8f2a1d')), (0.55, hexc('d2563a')), (1, hexc('efa066'))]
    tall = [(0, hexc('2f5a30')), (0.5, hexc('4c8140')), (1, hexc('86a552'))]
    p.ground_leaves(8, 0.17, 0.015, 0.10, tall)
    for x, y, height, yaw in ((0.012, 0.0, 0.36, 0.0), (-0.055, 0.04, 0.27, 2.2)):
        top = (x * 1.6, y * 1.6, height)
        path = curve((x * 0.2, y * 0.2, 0), top, (x * 0.3, y * 0.3, 0), 6)
        p.stem(path, 0.0052, (STEM_LOW, hexc('8a5a3a')), 4, 0.45)
        count = 9 if height > 0.3 else 6
        for i in range(count):
            t = 0.45 + 0.53 * i / (count - 1)
            at = min(len(path) - 2, int(t * (len(path) - 1)))
            spot = Vector(path[at]).lerp(Vector(path[at + 1]), t * (len(path) - 1) - at)
            size = 0.052 * (1.12 - 0.55 * (i / (count - 1)))
            frame = Matrix.Translation(spot) @ Matrix.Rotation(yaw + 2.4 * i, 4, 'Z') @ Matrix.Rotation(-0.25 - 0.6 * i / count, 4, 'Y')
            rows = []
            for s, (along, wide) in enumerate(((0, 0.10), (0.45, 0.20), (0.80, 0.26), (1.0, 0.44))):
                rows.append([p.vert(frame @ Vector((along * size, math.cos(a) * wide * size, math.sin(a) * wide * size - 0.10 * along * along * size)),
                                    ramp(bell, s / 3)) for a in (2 * math.pi * k / 5 for k in range(5))])
            for low, high in zip(rows, rows[1:]):
                for k in range(5):
                    p.faces.append((low[k], low[(k + 1) % 5], high[(k + 1) % 5], high[k]))
    return p


def build(plant):
    mesh = bpy.data.meshes.new(plant.name)
    mesh.from_pydata(plant.verts, [], plant.faces)
    paint = mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    for i, color in enumerate(plant.colors):
        paint.data[i].color = (*linear(color), 1)
    for face in mesh.polygons:
        face.use_smooth = True
    material = bpy.data.materials.new(plant.name + 'Mat')
    material.use_nodes = True
    material.use_backface_culling = False
    nodes = material.node_tree.nodes
    surface = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    surface.inputs['Roughness'].default_value = 0.75
    attr = nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Color'
    material.node_tree.links.new(attr.outputs[0], surface.inputs['Base Color'])
    mesh.materials.append(material)
    obj = bpy.data.objects.new(plant.name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def export(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, obj.name + '.glb'), use_selection=True, export_format='GLB',
                              export_yup=True, export_vertex_color='MATERIAL')
    print('MODEL', obj.name, 'trojúhelníků', sum(len(f.vertices) - 2 for f in obj.data.polygons), 'rozměr', [round(v, 3) for v in obj.dimensions])


def photograph(name, target, direction, distance, size=(1000, 760)):
    scene = bpy.context.scene
    scene.render.resolution_x, scene.render.resolution_y = size
    way = Vector(direction).normalized()
    camera = scene.camera
    camera.location = Vector(target) + way * distance
    camera.rotation_euler = (-way).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = os.path.join(OUT, name)
    bpy.ops.render.render(write_still=True)


def studio():
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 32
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new('sky')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.72, 0.85, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.6
    scene.world = world
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 2.4
    sun.rotation_euler = (math.radians(38), math.radians(18), math.radians(-30))
    scene.collection.objects.link(sun)
    bpy.ops.mesh.primitive_plane_add(size=20)
    grass = bpy.data.materials.new('ground')
    grass.use_nodes = True
    next(n for n in grass.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (0.045, 0.085, 0.022, 1)
    bpy.context.object.data.materials.append(grass)
    camera = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    camera.data.lens = 70
    scene.collection.objects.link(camera)
    scene.camera = camera


BUILDERS = {'white': white, 'yellow': yellow, 'pink': pink, 'coral': coral}
for old in list(bpy.data.objects):
    bpy.data.objects.remove(old)
studio()
flowers = [build(BUILDERS[key]()) for key in WANTED]
for flower in flowers:
    export(flower)
for index, flower in enumerate(flowers):
    flower.location.x = index * 0.42
middle = (len(flowers) - 1) * 0.21
photograph('kvetiny_zblizka.png', (middle, 0, 0.13), (0, -1, 0.55), 3.3, (1600, 640))
photograph('kvetiny_shora.png', (middle, 0, 0.10), (0, -0.8, 1), 3.3, (1600, 640))
