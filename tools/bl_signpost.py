# Postaví v Blenderu dřevěný rozcestník z dílů (kůl s kameny u paty a tři různé prkenné směrovky) a vyfotí ho.
# Spuštění z rootu: blender --background --factory-startup --python tools/bl_signpost.py -- <složka>
# Rozměry jsou v metrech a zem je na nule. Každá směrovka má střed v ose kůlu a míří k +X, ve hře ji natočí signpostSystem.js.
import bpy
import math
import os
import sys
import numpy as np
from mathutils import Matrix, Vector, noise

OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
os.makedirs(OUT, exist_ok=True)

SIZE = 1024
POST = (0.0, 0.25)
BACK = (0.25, 0.4)
FACES = {'a': (0.4, 0.55), 'b': (0.55, 0.7), 'c': (0.7, 0.85)}
TOP = (0.85, 1.0)
RINGS, STONE, IRON = (0.0, 0.15), (0.17, 0.55), (0.82, 1.0)
POST_HEIGHT = 2.05
BOARD_START, BOARD_END = -0.27, 0.62
POSES = {'a': (1.74, 14), 'b': (1.49, 196), 'c': (1.24, -50)}


def rgb(text):
    return np.array([int(text[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def field(rows, cols, long, wide, seed):
    spin = np.random.default_rng(seed).standard_normal((rows, cols))
    fy, fx = np.fft.fftfreq(rows)[:, None], np.fft.fftfreq(cols)[None, :]
    out = np.fft.ifft2(np.fft.fft2(spin) * np.exp(-2 * math.pi ** 2 * ((fx * long) ** 2 + (fy * wide) ** 2))).real
    return out / out.std()


def mix(a, b, t):
    return a + (b - a) * np.clip(t, 0, 1)[..., None]


def wood(rows, cols, seed, light, dark):
    lines = field(rows, cols, 120, 1.6, seed)
    broad = field(rows, cols, 160, 9, seed + 1)
    cracks = np.clip(1 - np.abs(field(rows, cols, 95, 7, seed + 2)) * 13, 0, 1) * np.clip(field(rows, cols, 90, 20, seed + 3) + 0.3, 0, 1)
    worn = np.clip(field(rows, cols, 70, 26, seed + 4) * 0.5, 0, 1)
    color = mix(rgb(dark), rgb(light), 0.58 + lines * 0.13 + broad * 0.17)
    color = mix(color, rgb('a3967f'), worn * 0.35)
    return color * (1 - cracks * 0.6)[..., None], lines * 0.14 + broad * 0.06 - cracks * 0.7


def carving(rows, cols, seed):
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:rows, 0:cols].astype(float)
    x, y = x / cols * (BOARD_END - BOARD_START) + BOARD_START, y / rows * 0.2 - 0.1
    ink = np.zeros((rows, cols))
    shapes = [((0, -1), (0, 1)), ((0, 1), (1, 1)), ((0, 0), (1, 0)), ((1, -1), (1, 1)), ((0, -1), (1, -1)), ((0, 1), (1, -1)), ((0, -1), (1, 1)), ((0, 1), (1, 0))]
    at = 0.1
    while at < 0.4:
        wide, tall = rng.uniform(0.022, 0.034), rng.uniform(0.032, 0.04)
        for index in rng.choice(len(shapes), rng.integers(2, 4), replace=False):
            (ax, ay), (bx, by) = shapes[index]
            a = np.array([at + ax * wide, ay * tall]) + rng.normal(0, 0.002, 2)
            b = np.array([at + bx * wide, by * tall]) + rng.normal(0, 0.002, 2)
            along = np.clip(((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / ((b - a) ** 2).sum(), 0, 1)
            far = np.hypot(x - a[0] - along * (b[0] - a[0]), y - a[1] - along * (b[1] - a[1]))
            ink = np.maximum(ink, np.clip((0.0058 - far) / 0.0028, 0, 1))
        at += wide + 0.02
    return ink


def paint():
    color, height = np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE))
    span = lambda band: (int(band[0] * SIZE), int(band[1] * SIZE))
    low, high = span(POST)
    color[low:high], height[low:high] = wood(high - low, SIZE, 100, 'a67c50', '5a4028')
    foot = np.clip(1 - np.arange(SIZE) / SIZE * 5, 0, 1)[None, :]
    moss = np.clip(foot * 1.1 + field(high - low, SIZE, 14, 10, 105) * 0.22 - 0.35, 0, 0.75)
    color[low:high] = mix(color[low:high] * (1 - foot * 0.35)[..., None], rgb('55602f'), moss)
    low, high = span(BACK)
    color[low:high], height[low:high] = wood(high - low, SIZE, 200, '93703f', '513820')
    for index, (key, band) in enumerate(FACES.items()):
        low, high = span(band)
        light, dark = (('dba869', '875d36'), ('cc985e', '7a5430'), ('e3b375', '8f643b'))[index]
        face, bump = wood(high - low, SIZE, 300 + index * 10, light, dark)
        ink = carving(high - low, SIZE, 40 + index)
        run = np.linspace(0, 1, SIZE)[None, :]
        edge = np.clip(1 - np.minimum(run, 1 - run) * 14, 0, 1)
        color[low:high] = mix(face * (1 - edge * 0.25)[..., None], rgb('2b1b10'), ink * 0.88)
        height[low:high] = bump - ink * 1.6
    low, high = span(TOP)
    rows = high - low
    left, right = span(RINGS)
    y, x = np.mgrid[0:rows, 0:right - left] / rows * 2 - 1
    far = np.hypot(x, y) + field(rows, right - left, 20, 20, 500) * 0.03
    color[low:high, left:right] = mix(rgb('6b4a2b'), rgb('b48c5a'), 0.5 + 0.4 * np.sin(far * 40))
    left, right = span(STONE)
    grit = field(rows, right - left, 3, 3, 510) * 0.1 + field(rows, right - left, 22, 22, 511) * 0.2
    color[low:high, left:right] = mix(rgb('4c4a44'), rgb('87837a'), 0.5 + grit)
    height[low:high, left:right] = grit * 1.5
    left, right = span(IRON)
    color[low:high, left:right] = mix(rgb('2a2522'), rgb('5a3f2c'), 0.4 + field(rows, right - left, 8, 8, 520) * 0.3)
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 2.2
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 2.2
    normal = np.stack([-dx, -dy, np.ones_like(dx)], -1)
    normal = normal / np.linalg.norm(normal, axis=-1, keepdims=True) * 0.5 + 0.5
    return picture('signpost', color, 'sRGB'), picture('signpostNormal', normal, 'Non-Color')


def picture(name, data, space):
    image = bpy.data.images.new(name, SIZE, SIZE)
    image.colorspace_settings.name = space
    image.pixels = np.concatenate([np.clip(data, 0, 1), np.ones((SIZE, SIZE, 1))], -1).astype(np.float32).ravel()
    image.pack()
    return image


def surface():
    material = bpy.data.materials.new('signpost')
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Roughness'].default_value = 0.88
    color, bump = nodes.new('ShaderNodeTexImage'), nodes.new('ShaderNodeTexImage')
    color.image, bump.image = paint()
    turn = nodes.new('ShaderNodeNormalMap')
    links.new(color.outputs[0], shader.inputs['Base Color'])
    links.new(bump.outputs[0], turn.inputs['Color'])
    links.new(turn.outputs[0], shader.inputs['Normal'])
    return material


class Shape:
    def __init__(self):
        self.points, self.faces, self.uvs = [], [], []

    def add(self, point):
        self.points.append(tuple(point))
        return len(self.points) - 1

    def face(self, ids, uvs):
        self.faces.append(tuple(ids))
        self.uvs.append(uvs)

    def tube(self, path, radii, sides, uv, wobble=0.0, seed=0, cap=None):
        path = [Vector(p) for p in path]
        rows, count = [], len(path)
        for i, spot in enumerate(path):
            after = path[min(i + 1, count - 1)]
            before = path[max(i - 1, 0)]
            ahead = (after - before).normalized()
            side = ahead.cross(Vector((0, 0, 1)) if abs(ahead.z) < 0.8 else Vector((0, 1, 0))).normalized()
            top = side.cross(ahead)
            row = []
            for k in range(sides):
                turn = k / sides * math.tau
                way = side * math.cos(turn) + top * math.sin(turn)
                reach = radii[i] * (1 + wobble * noise.noise(way * 1.4 + spot * 1.8 + Vector((seed, 0, 0))))
                row.append(self.add(spot + way * reach))
            rows.append(row)
        u0, u1, v0, v1 = uv
        for i in range(count - 1):
            for k in range(sides):
                n, j = (k + 1) % sides, i + 1
                a, b = u0 + (u1 - u0) * i / count, u0 + (u1 - u0) * (i + 1) / count
                c, d = v0 + (v1 - v0) * k / sides, v0 + (v1 - v0) * (k + 1) / sides
                self.face((rows[i][k], rows[i][n], rows[j][n], rows[j][k]), ((a, c), (a, d), (b, d), (b, c)))
        if cap:
            disc = [cap(k / sides * math.tau) for k in range(sides)]
            self.face(rows[-1], disc)
        return rows

    def lump(self, center, size, seed):
        rows, sides = 5, 8
        rings = []
        for i in range(1, rows):
            tilt = i / rows * math.pi
            ring = []
            for k in range(sides):
                turn = k / sides * math.tau
                way = Vector((math.sin(tilt) * math.cos(turn), math.sin(tilt) * math.sin(turn), math.cos(tilt)))
                reach = 1 + 0.55 * noise.noise(way * 1.3 + Vector((seed * 3.1, 0, 0)))
                spot = Vector(center) + Vector((way.x * size[0], way.y * size[1], way.z * size[2])) * reach
                spot.z = max(spot.z, 0)
                ring.append(self.add(spot))
            rings.append(ring)
        top = self.add(Vector(center) + Vector((0, 0, size[2])))
        place = lambda i, k: (STONE[0] + 0.01 + (STONE[1] - STONE[0] - 0.02) * ((k / sides + seed * 0.37) % 1.0) * 0.9, TOP[0] + 0.01 + 0.13 * i / rows)
        for k in range(sides):
            n = (k + 1) % sides
            here = [place(0, k), place(1, k), (place(1, k)[0] + 0.04, place(1, k)[1])]
            self.face((top, rings[0][k], rings[0][n]), here)
            for i in range(rows - 2):
                u, v = place(i + 1, k)
                self.face((rings[i][k], rings[i + 1][k], rings[i + 1][n], rings[i][n]), ((u, v), (u, v + 0.026), (u + 0.04, v + 0.026), (u + 0.04, v)))

    def build(self, name, material, bevel=0):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.points, [], self.faces)
        layer = mesh.uv_layers.new(name='UVMap')
        layer.data.foreach_set('uv', np.array([spot for face in self.uvs for spot in face], np.float32).ravel())
        mesh.validate()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        mesh.materials.append(material)
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        if bevel:
            tool = obj.modifiers.new('bevel', 'BEVEL')
            tool.width, tool.segments, tool.limit_method, tool.angle_limit = bevel, 1, 'ANGLE', math.radians(45)
            bpy.ops.object.modifier_apply(modifier='bevel')
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
        return obj


def post(material):
    shape = Shape()
    steps = 12
    path, radii = [], []
    for i in range(steps):
        t = i / (steps - 1)
        path.append((0.014 * math.sin(t * 5), 0.012 * math.sin(t * 4 + 1) - 0.007, POST_HEIGHT * t))
        radii.append(0.083 - 0.02 * t)
    rows = shape.tube(path, radii, 10, (0.005, 0.995, POST[0] + 0.004, POST[1] - 0.004), wobble=0.22, seed=4,
                      cap=lambda turn: (0.075 + math.cos(turn) * 0.065, 0.925 + math.sin(turn) * 0.065))
    for index in rows[-1]:
        x, y, z = shape.points[index]
        shape.points[index] = (x, y, z - 0.05 + x * 1.1)
    for k, (turn, reach, size) in enumerate([(0.3, 0.13, 0.1), (1.5, 0.14, 0.085), (2.6, 0.13, 0.11), (3.9, 0.14, 0.09), (5.2, 0.13, 0.105)]):
        shape.lump((math.cos(turn) * reach, math.sin(turn) * reach, size * 0.3), (size, size * 0.85, size * 0.75), k + 1)
    return shape.build('post', material)


def board(key, material):
    index = 'abc'.index(key)
    half, thick = (0.092, 0.084, 0.09)[index], 0.032
    tail = ((0, 0.012, 0.03, 0.018, 0.045), (0.05, 0.02, 0.0, 0.03, 0.01), (0, 0.055, 0.075, 0.03, 0.005))[index]
    shoulder = (0.47, 0.5, 0.45)[index]
    end = (BOARD_END, BOARD_END - 0.03, BOARD_END - 0.01)[index]
    lines = [BOARD_START + (shoulder - BOARD_START) * i / 9 for i in range(10)] + [shoulder + (end - shoulder) * f for f in (0.5, 1)]
    shape = Shape()
    front, back = [], []
    middle = -(0.075 + thick / 2)
    for i, x in enumerate(lines):
        narrow = 1 if x <= shoulder else 1 - (x - shoulder) / (end - shoulder) * 0.93
        high = half * narrow * (1 + 0.09 * noise.noise(Vector((x * 5, index * 7, 1))))
        low = half * narrow * (1 + 0.09 * noise.noise(Vector((x * 5, index * 7, 9))))
        for rows, side in ((front, -1), (back, 1)):
            row = []
            for j in range(5):
                share = j / 4
                spot = x + (tail[j] if i == 0 else 0)
                warp = 0.006 * noise.noise(Vector((x * 3, share * 2, index * 5)))
                row.append(shape.add((spot, middle + side * thick / 2 + warp, -low + (high + low) * share)))
            rows.append(row)
    face = FACES[key]

    def place(point):
        u = (point[0] - BOARD_START) / (BOARD_END - BOARD_START)
        return 0.004 + u * 0.992, face[0] + 0.004 + (point[2] + 0.1) / 0.2 * (face[1] - face[0] - 0.008)

    last = len(lines) - 1
    for i in range(last):
        for j in range(4):
            for rows, flip in ((front, False), (back, True)):
                ids = (rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1])
                ids = ids[::-1] if flip else ids
                shape.face(ids, [place(shape.points[p]) for p in ids])

    def rim(a, b, c, d, u0, u1):
        shape.face((a, b, c, d), ((u0, BACK[0] + 0.02), (u1, BACK[0] + 0.02), (u1, BACK[0] + 0.05), (u0, BACK[0] + 0.05)))

    for i in range(last):
        u0, u1 = i / last * 0.98 + 0.01, (i + 1) / last * 0.98 + 0.01
        rim(front[i][4], front[i + 1][4], back[i + 1][4], back[i][4], u0, u1)
        rim(back[i][0], back[i + 1][0], front[i + 1][0], front[i][0], u0, u1)
    for j in range(4):
        u0, u1 = j / 4 * 0.2 + 0.1, (j + 1) / 4 * 0.2 + 0.1
        rim(back[0][j], front[0][j], front[0][j + 1], back[0][j + 1], u0, u1)
        rim(front[last][j], back[last][j], back[last][j + 1], front[last][j + 1], u0, u1)
    obj = shape.build(f'board_{key}', material, bevel=0.005)
    extra = Shape()
    slant = (1, 1, -1)[index]
    for x, z in ((-0.03 * slant, half * 0.45), (0.028 * slant, -half * 0.4)):
        y = middle - thick / 2
        extra.tube([(x, y + 0.006, z), (x, y - 0.007, z)], [0.0125, 0.0095], 7, (IRON[0] + 0.02, IRON[1] - 0.02, TOP[0] + 0.02, TOP[1] - 0.02),
                   cap=lambda turn: (0.91 + math.cos(turn) * 0.05, 0.925 + math.sin(turn) * 0.05))
    fitting = extra.build('fitting', material)
    bpy.ops.object.select_all(action='DESELECT')
    fitting.select_set(True)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.join()
    obj.data.transform(Matrix.Rotation(math.radians((2.5, -3.5, 1.5)[index]), 4, 'Y'))
    obj.location.z = POSES[key][0]
    return obj


def studio():
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 760, 860
    scene.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new('sky')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.72, 0.85, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.5
    scene.world = world
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 2.4
    sun.rotation_euler = (math.radians(42), math.radians(20), math.radians(-30))
    scene.collection.objects.link(sun)
    bpy.ops.mesh.primitive_plane_add(size=40)
    ground = bpy.data.materials.new('ground')
    ground.use_nodes = True
    next(n for n in ground.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (0.11, 0.14, 0.05, 1)
    bpy.context.object.data.materials.append(ground)
    camera = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    camera.data.lens = 60
    scene.collection.objects.link(camera)
    scene.camera = camera


def photograph(tag, target, direction, distance):
    scene = bpy.context.scene
    way = Vector(direction).normalized()
    scene.camera.location = Vector(target) + way * distance
    scene.camera.rotation_euler = (-way).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = os.path.join(OUT, f'signpost_{tag}.png')
    bpy.ops.render.render(write_still=True)


for old in list(bpy.data.objects):
    bpy.data.objects.remove(old)
look = surface()
parts = [post(look)] + [board(key, look) for key in FACES]
bpy.ops.object.select_all(action='DESELECT')
for part in parts:
    part.select_set(True)
    print('MODEL', part.name, 'trojúhelníků', sum(len(f.vertices) - 2 for f in part.data.polygons), 'rozměr', [round(v, 2) for v in part.dimensions])
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'signpost.glb'), use_selection=True, export_format='GLB', export_yup=True,
                          export_image_format='WEBP', export_image_quality=85)
for part, (height, yaw) in zip(parts[1:], POSES.values()):
    part.rotation_euler.z = math.radians(yaw)
studio()
photograph('a', (0, 0, 1.05), (0.25, -1, 0.35), 4.3)
photograph('b', (0, 0, 1.05), (-0.8, 0.9, 0.7), 4.3)
photograph('c', (0.1, 0, 1.5), (0.1, -1, 0.15), 1.9)
