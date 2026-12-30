# Postaví v Blenderu mrtvé dřevo (suchý kmen s kořeny, padlou palmu, velkou ulomenou větev) i s kůrou a vyfotí ho.
# Spuštění z rootu: blender --background --factory-startup --python tools/bl_deadwood.py -- <složka> [log palm branch]
# Rozměry jsou v metrech a zem je na nule. Barvy dřeva vychází z pařezů, palma bere kůru živých palem ve hře.
import bpy
import math
import os
import sys
import numpy as np
from mathutils import Vector, noise

ARGS = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(ARGS[0])
WANTED = ARGS[1:] or ['log', 'palm', 'branch']
PALM_BARK = os.path.abspath('public/assets/nature/textures/palm_bark.jpg')
os.makedirs(OUT, exist_ok=True)

SIZE = 1024
BARK = 0.75
RING = (0.125, 0.125, 0.115)
SPLINT = (0.27, 0.99, 0.01, 0.24)
UP = Vector((0, 0, 1))


def rgb(text):
    return np.array([int(text[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def field(rows, cols, long, wide, seed):
    spin = np.random.default_rng(seed).standard_normal((rows, cols))
    fy, fx = np.fft.fftfreq(rows)[:, None], np.fft.fftfreq(cols)[None, :]
    soft = np.exp(-2 * (math.pi ** 2) * ((fx * long) ** 2 + (fy * wide) ** 2))
    out = np.fft.ifft2(np.fft.fft2(spin) * soft).real
    return out / out.std()


def bend(image, dy, dx):
    rows, cols = image.shape[:2]
    y, x = np.mgrid[0:rows, 0:cols]
    return image[(y + dy).astype(int) % rows, (x + dx).astype(int) % cols]


def step(low, high, value):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a + (b - a) * t[..., None]


def wood_bark(rows, cols, bare, seed):
    wave = field(rows, cols, 60, 30, seed + 1) * 9
    cracks = np.minimum(np.abs(bend(field(rows, cols, 34, 5.5, seed + 2), wave, 0)), np.abs(bend(field(rows, cols, 22, 8, seed + 3), wave, 0)) * 1.3)
    fine = np.abs(bend(field(rows, cols, 16, 2.4, seed + 11), wave, 0))
    fibre = field(rows, cols, 14, 1.1, seed + 12)
    plate = np.clip(step(-0.25, 0.6, cracks) * 0.8 + step(0, 0.5, fine) * 0.3 - 0.1, 0, 1)
    grit = field(rows, cols, 3, 1.3, seed + 4) * 0.8 + fibre * 0.9
    tone = field(rows, cols, 70, 45, seed + 5)
    height = plate * 0.8 + grit * 0.05
    color = mix(rgb('332b25'), rgb('665a4d'), np.clip(plate * 0.85 + grit * 0.09, 0, 1))
    color = mix(color, rgb('8a7d6c'), np.clip(plate * 0.45 + tone * 0.18 + grit * 0.1 - 0.1, 0, 0.75))
    color = mix(color, rgb('57462f'), np.clip(field(rows, cols, 50, 40, seed + 6) * 0.3 - 0.1, 0, 0.45))
    patch = field(rows, cols, 75, 34, seed + 7) + field(rows, cols, 9, 5, seed + 8) * 0.12
    edge = np.quantile(patch, 1 - bare)
    open_wood = step(edge, edge + 0.07, patch)
    grain, _ = grain_wood(rows, cols, seed + 9, 'a08c72', '6d5c49')
    rim = np.clip(1 - np.abs(patch - edge + 0.03) / 0.09, 0, 1)
    color = mix(color, grain, open_wood) * (1 - rim * 0.4)[..., None]
    return color, height * (1 - open_wood) + open_wood * (0.05 + 0.06 * field(rows, cols, 90, 2, seed + 10))


def grain_wood(rows, cols, seed, light, dark):
    wave = field(rows, cols, 90, 25, seed) * 5
    lines = bend(field(rows, cols, 110, 2.2, seed + 1), wave, 0)
    crack = np.clip(1 - np.abs(bend(field(rows, cols, 80, 9, seed + 2), wave, 0)) * 14, 0, 1)
    color = mix(rgb(dark), rgb(light), np.clip(0.6 + lines * 0.22 + field(rows, cols, 60, 30, seed + 3) * 0.12, 0, 1))
    return color * (1 - crack * 0.5)[..., None], lines * 0.1 - crack * 0.4


def palm_bark(rows, cols):
    image = bpy.data.images.load(PALM_BARK)
    side = image.size[0]
    pixels = np.array(image.pixels[:], np.float32).reshape(side, image.size[1], 4)[..., :3]
    overlap = side // 5
    fade = np.linspace(0, 1, overlap)
    pixels = np.concatenate([mix(pixels[-overlap:], pixels[:overlap], np.repeat(fade[:, None], side, 1)), pixels[overlap:-overlap]], 0)
    pixels = np.concatenate([mix(pixels[:, -overlap:], pixels[:, :overlap], np.repeat(fade[None, :], pixels.shape[0], 0)), pixels[:, overlap:-overlap]], 1)
    side = pixels.shape[0]
    around = (np.arange(rows) / rows * 2 * side).astype(int) % side
    along = (np.arange(cols) / cols * 2 * side).astype(int) % side
    color = pixels[along[None, :], around[:, None]]
    light = color.mean(-1)
    worn = field(rows, cols, 60, 40, 71)
    color = color * rgb('d6c6b0') * (0.86 + 0.09 * np.clip(worn, -2, 2))[..., None]
    return np.clip(color, 0, 1), light * 1.2


def ring_disc(size, seed, light, dark, fibre):
    y, x = np.mgrid[0:size, 0:size] / size * 2 - 1
    far = np.hypot(x, y) + field(size, size, 24, 24, seed) * 0.025
    if fibre:
        dots = field(size, size, 2, 2, seed + 1)
        return mix(rgb(dark), rgb(light), np.clip(0.5 + dots * 0.3 - (1 - far) * 0.25, 0, 1)), dots * 0.2
    rings = 0.5 + 0.5 * np.sin(far * 62)
    split = np.clip(1 - np.abs(np.sin(np.arctan2(y, x) * 3.5 + 1) + field(size, size, 12, 12, seed + 2) * 0.1) * 12 * np.clip(far, 0.1, 1), 0, 1)
    color = mix(rgb(dark), rgb(light), np.clip(0.35 + rings * 0.45 + (1 - far) * 0.2, 0, 1)) * (1 - split * 0.6)[..., None]
    return color * np.clip(1.15 - far * 0.35, 0.4, 1)[..., None], rings * 0.15 - split * 0.5


def atlas(name, bark, light, dark, fibre, strength):
    color, height = np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE))
    low = SIZE - int(SIZE * BARK)
    color[low:], height[low:] = bark
    color[:low], height[:low] = grain_wood(low, SIZE, 401, light, dark)
    color[:low, :low], height[:low, :low] = ring_disc(low, 402, light, dark, fibre)
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * strength
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * strength
    normal = np.stack([-dx, -dy, np.ones_like(dx)], -1)
    normal = normal / np.linalg.norm(normal, axis=-1, keepdims=True) * 0.5 + 0.5
    return picture(name, color, 'sRGB'), picture(name + 'Normal', normal, 'Non-Color')


def picture(name, data, space):
    image = bpy.data.images.new(name, SIZE, SIZE)
    image.colorspace_settings.name = space
    image.pixels = np.concatenate([np.clip(data, 0, 1), np.ones((SIZE, SIZE, 1))], -1).astype(np.float32).ravel()
    image.pack()
    return image


class Wood:
    def __init__(self, seed):
        self.points, self.faces, self.uvs = [], [], []
        self.rng = np.random.default_rng(seed)
        self.seed = seed

    def add(self, point):
        self.points.append(tuple(point))
        return len(self.points) - 1

    def quad(self, ids, uvs):
        self.faces.append(ids[::-1])
        self.uvs.append(uvs[::-1])

    def tube(self, path, radii, sides, u=(0, 1), v=(0, 1), rough=0.12, tear=0, start=None, tip=None, flat=1, ridges=None):
        path = [Vector(p) for p in path]
        rows, frames = [], []
        side = None
        for i, spot in enumerate(path):
            ahead = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            if side is None:
                side = ahead.cross(UP if abs(ahead.z) < 0.9 else Vector((1, 0, 0))).normalized()
            side = (side - ahead * side.dot(ahead)).normalized()
            frames.append((ahead, side, side.cross(ahead)))
        for i, spot in enumerate(path):
            ahead, across, top = frames[i]
            row = []
            for k in range(sides):
                turn = k / sides * math.tau - math.pi / 2
                way = across * math.cos(turn) + top * math.sin(turn)
                lump = noise.noise(Vector((way * 1.3 + spot * 2.6)) + Vector((self.seed, 0, 0)))
                reach = radii[i] * (1 + rough * lump * 2)
                if ridges:
                    reach *= 1 + ridges(i / (len(path) - 1), turn)
                point = spot + way * reach + top * (way.dot(top) * reach * (flat - 1))
                if tear and tip == 'broken' and i == len(path) - 1:
                    point += ahead * tear * (0.5 + noise.noise(Vector((k * 1.7, self.seed, 3))) * 1.6)
                if tear and start == 'broken' and i == 0:
                    point -= ahead * tear * (0.5 + noise.noise(Vector((k * 1.7, self.seed, 9))) * 1.6)
                row.append(self.add(point))
            rows.append(row)
        run = np.cumsum([0] + [(path[i + 1] - path[i]).length for i in range(len(path) - 1)])
        run = u[0] + run / run[-1] * (u[1] - u[0])
        high = lambda k: (1 - BARK) + 0.004 + (v[0] + k / sides * (v[1] - v[0])) * (BARK - 0.008)
        for i in range(len(rows) - 1):
            for k in range(sides):
                n = (k + 1) % sides
                self.quad((rows[i][k], rows[i][n], rows[i + 1][n], rows[i + 1][k]),
                          ((run[i], high(k)), (run[i], high(k + 1)), (run[i + 1], high(k + 1)), (run[i + 1], high(k))))
        for style, row, index, way in ((start, rows[0], 0, 1), (tip, rows[-1], -1, -1)):
            if style:
                self.cap(style, row, path[index], frames[index], radii[index], way, tear)

    def cap(self, style, row, spot, frame, radius, way, tear):
        ahead = frame[0] * way
        sides = len(row)
        rim = [self.add(self.points[i]) for i in row]
        order = (lambda ids: ids) if way < 0 else (lambda ids: ids[::-1])
        if style == 'point':
            end = self.add(spot - ahead * radius * 1.5)
            for k in range(sides):
                self.quad(order((rim[k], rim[(k + 1) % sides], end)), order(((0.5, 0.05), (0.5, 0.08), (0.55, 0.065))))
            return
        if style == 'sawn':
            middle = self.add(spot + ahead * radius * 0.05)
            disc = [(RING[0] + math.cos(k / sides * math.tau) * RING[2], RING[1] + math.sin(k / sides * math.tau) * RING[2]) for k in range(sides + 1)]
            for k in range(sides):
                self.quad(order((rim[k], rim[(k + 1) % sides], middle)), order((disc[k], disc[k + 1], RING[:2])))
            return
        inner = []
        for k in range(sides):
            edge = Vector(self.points[row[k]])
            level = spot + ahead * radius * (0.12 + 0.5 * noise.noise(Vector((k * 2.3, self.seed, way))))
            flat = edge - ahead * (edge - spot).dot(ahead)
            inner.append(self.add(spot + (flat - spot) * 0.62 + (level - spot)))
        core = self.add(spot + ahead * radius * 0.1)
        u0, u1, v0, v1 = SPLINT
        for k in range(sides):
            n = (k + 1) % sides
            a, b = v0 + (v1 - v0) * k / sides, v0 + (v1 - v0) * (k + 1) / sides
            self.quad(order((rim[k], rim[n], inner[n], inner[k])), order(((u0, a), (u0, b), (u0 + 0.2, b), (u0 + 0.2, a))))
            self.quad(order((inner[k], inner[n], core)), order(((u0 + 0.2, a), (u0 + 0.2, b), (u0 + 0.36, (a + b) / 2))))

    def patch(self, length, radius, whole_length, whole_radius):
        long = min(0.9, length / whole_length)
        wide = min(1, radius / whole_radius)
        u, v = self.rng.uniform(0, 1 - long), self.rng.uniform(0, 1 - wide)
        return (u, u + long), (v, v + wide)

    def finish(self, name, images, rough=0.85):
        mesh = bpy.data.meshes.new(name)
        lowest = min(p[2] for p in self.points)
        mesh.from_pydata(self.points, [], self.faces)
        layer = mesh.uv_layers.new(name='UVMap')
        spots = [spot for face in self.uvs for spot in face]
        layer.data.foreach_set('uv', np.array(spots, np.float32).ravel())
        for face in mesh.polygons:
            face.use_smooth = True
        mesh.validate()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        material = bpy.data.materials.new(name + 'Mat')
        material.use_nodes = True
        nodes, links = material.node_tree.nodes, material.node_tree.links
        surface = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
        surface.inputs['Roughness'].default_value = rough
        color, bump = nodes.new('ShaderNodeTexImage'), nodes.new('ShaderNodeTexImage')
        color.image, bump.image = images
        turn = nodes.new('ShaderNodeNormalMap')
        links.new(color.outputs[0], surface.inputs['Base Color'])
        links.new(bump.outputs[0], turn.inputs['Color'])
        links.new(turn.outputs[0], surface.inputs['Normal'])
        mesh.materials.append(material)
        print('NEJNIZ', name, round(lowest, 3))
        return obj


def curve(points, count):
    points = [Vector(p) for p in points]
    points = [points[0] * 2 - points[1]] + points + [points[-1] * 2 - points[-2]]
    out = []
    for i in range(count):
        t = i / (count - 1) * (len(points) - 3)
        k = min(int(t), len(points) - 4)
        f = t - k
        a, b, c, d = points[k:k + 4]
        out.append(0.5 * ((2 * b) + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
    return out


def log():
    wood = Wood(11)
    path = curve([(-1.25, 0, 0.27), (-0.6, 0.05, 0.2), (0.1, 0.02, 0.18), (0.75, -0.07, 0.17), (1.3, -0.05, 0.2)], 20)
    radii = [0.215 - 0.075 * (i / 19) + 0.1 * math.exp(-i / 1.6) for i in range(20)]
    lobes = lambda t, turn: 0.16 * math.exp(-t * 11) * math.sin(turn * 5 + 0.6) + 0.035 * math.sin(turn * 3 + t * 5)
    wood.tube(path, radii, 18, rough=0.13, tear=0.13, tip='broken', start='broken', ridges=lobes)
    for k, (turn, reach, wide) in enumerate([(0.35, 0.5, 0.085), (1.35, 0.62, 0.095), (2.35, 0.42, 0.075), (3.45, 0.5, 0.08), (5.9, 0.48, 0.08)]):
        way = Vector((-0.55, math.cos(turn), math.sin(turn))).normalized()
        base = path[0] + Vector((0.12, math.cos(turn) * 0.13, math.sin(turn) * 0.13))
        side = Vector((0.1, -math.sin(turn), math.cos(turn))) * (0.12 if k % 2 else -0.14)
        points = curve([base, base + way * reach * 0.4, base + way * reach * 0.75 + side * 0.6, base + way * reach + side * 1.5], 7)
        points = [Vector((p.x, p.y, max(p.z, 0.015))) for p in points]
        u, v = wood.patch(reach, wide, 2.6, 0.2)
        wood.tube(points, [wide * (1 - 0.72 * (i / 6) ** 0.8) for i in range(7)], 8, u, v, rough=0.2, tear=0.03, tip='broken')
    for t, way, reach, wide in [(7, (0.35, 0.75, 0.62), 0.42, 0.055), (11, (0.45, -0.62, 0.7), 0.24, 0.05), (15, (0.7, 0.25, 0.72), 0.5, 0.045)]:
        way = Vector(way).normalized()
        points = curve([path[t], path[t] + way * reach * 0.55, path[t] + way * reach + Vector((0.05, 0, 0.05))], 6)
        u, v = wood.patch(reach, wide, 2.6, 0.2)
        wood.tube(points, [wide * f for f in (1.7, 1.35, 1.08, 1, 0.92, 0.85)], 8, u, v, rough=0.16, tear=0.06, tip='broken')
    images = atlas('dryLog', wood_bark(int(SIZE * BARK), SIZE, 0.3, 21), 'c0a47e', '6e553b', False, 4)
    return wood.finish('fallen_log_dry', images)


def palm():
    wood = Wood(23)
    path = curve([(-1.6, -0.12, 0.17), (-0.9, 0.06, 0.15), (0, 0.13, 0.145), (0.9, 0.02, 0.15), (1.6, -0.22, 0.17)], 34)
    radii = [0.135 + 0.075 * math.exp(-i / 3) - 0.018 * i / 33 for i in range(34)]
    rings = lambda t, turn: 0.045 * (1 - ((t * 15 + 0.12 * math.sin(turn * 2)) % 1)) - 0.02
    wood.tube(path, radii, 14, rough=0.07, tear=0.1, tip='broken', start='broken', ridges=rings)
    for k in range(22):
        turn = k * 2.399
        way = Vector((-0.65 - 0.5 * wood.rng.random(), math.cos(turn), math.sin(turn) * 0.8)).normalized()
        base = path[0] + Vector((0.06, math.cos(turn) * 0.14, math.sin(turn) * 0.13))
        reach = wood.rng.uniform(0.13, 0.3)
        end = base + way * reach
        end.z = max(end.z - 0.04, 0.012)
        base.z = max(base.z, 0.02)
        u, v = wood.patch(reach, 0.02, 3.3, 0.14)
        wood.tube([base, base.lerp(end, 0.55) + Vector((0, 0, 0.02)), end], [0.02, 0.015, 0.006], 5, u, v, rough=0.2, tip='point')
    for k in range(9):
        turn = k * 2.399 + 0.5
        back = 0.05 + 0.045 * k
        spot = path[-1] - (path[-1] - path[-4]).normalized() * back
        out = Vector((0.22, math.cos(turn), math.sin(turn)))
        reach = wood.rng.uniform(0.16, 0.34)
        if out.z < -0.3:
            continue
        way = (out.normalized() * 0.7 + Vector((0.95, -0.25, 0.0))).normalized()
        base = spot + Vector((0, math.cos(turn), math.sin(turn))) * 0.085
        u, v = wood.patch(reach, 0.05, 3.3, 0.14)
        wood.tube([base, base + way * reach * 0.5, base + way * reach + out * 0.05], [0.062, 0.042, 0.034], 7, u, v, rough=0.1, tear=0.02, tip='broken', flat=0.5)
    images = atlas('palmLog', palm_bark(int(SIZE * BARK), SIZE), 'b59a72', '5f4932', True, 3)
    return wood.finish('fallen_palm', images)


def branch():
    wood = Wood(37)

    def grow(base, way, reach, wide, depth, lean):
        steps = 9 if depth == 0 else 6
        spots, spot, course = [Vector(base)], Vector(base), Vector(way).normalized()
        for i in range(1, steps):
            wander = Vector((noise.noise(spot * 2.1 + Vector((5, depth, 1))), noise.noise(spot * 2.1 + Vector((1, 7, depth))), noise.noise(spot * 2.1 + Vector((depth, 2, 9))) * 0.6))
            course = (course + wander * 0.42 + Vector((0, lean * 0.07, 0))).normalized()
            spot = spot + course * reach / (steps - 1)
            spot.z = max(spot.z, wide * 0.35 + 0.004)
            spots.append(spot.copy())
        end = 0.3 if depth else 0.42
        sizes = [wide * (1 - (1 - end) * i / (steps - 1)) for i in range(steps)]
        sizes[0] *= 1.25
        sides = (12, 8, 6, 5)[depth]
        u, v = wood.patch(reach, wide, 2.4, 0.09)
        wood.tube(spots, sizes, sides, u if depth else (0, 1), v if depth else (0, 1), rough=0.17, tear=(0.1, 0.03, 0.012, 0.01)[depth], start=None if depth else 'broken', tip='broken' if depth < 2 else 'point')
        if depth >= 3:
            return
        for k in range((5, 3, 2)[depth]):
            t = (0.3 + 0.62 * k / 4) if depth == 0 else 0.35 + 0.3 * k
            i = min(int(t * (steps - 1)), steps - 2)
            hand = 1 if (k + depth) % 2 else -1
            ahead = (spots[i + 1] - spots[i]).normalized()
            across = ahead.cross(UP).normalized() * hand
            turned = ahead * 0.75 + across * wood.rng.uniform(0.55, 0.85) + UP * wood.rng.uniform(-0.12, 0.62)
            grow(spots[i], turned, reach * wood.rng.uniform(0.42, 0.58) * (1.15 - t * 0.4), sizes[i] * 0.62, depth + 1, hand)

    grow((-1.15, 0.05, 0.09), (1, -0.08, 0.1), 2.3, 0.085, 0, 0.3)
    images = atlas('branch', wood_bark(int(SIZE * BARK), SIZE, 0.16, 55), 'c0a47e', '6e553b', False, 4)
    return wood.finish('fallen_branch', images)


def export(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, obj.name + '.glb'), use_selection=True, export_format='GLB', export_yup=True,
                              export_image_format='WEBP', export_image_quality=85)
    print('MODEL', obj.name, 'trojúhelníků', sum(len(f.vertices) - 2 for f in obj.data.polygons), 'rozměr', [round(v, 2) for v in obj.dimensions])


def photograph(obj, tag, direction, distance):
    scene = bpy.context.scene
    for other in bpy.data.objects:
        if other.name.startswith('fallen_'):
            other.hide_render = other != obj
    way = Vector(direction).normalized()
    scene.camera.location = Vector((0, 0, obj.dimensions.z * 0.35)) + way * distance
    scene.camera.rotation_euler = (-way).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = os.path.join(OUT, obj.name + tag + '.png')
    bpy.ops.render.render(write_still=True)


def studio():
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 900, 560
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


BUILDERS = {'log': log, 'palm': palm, 'branch': branch}
for old in list(bpy.data.objects):
    bpy.data.objects.remove(old)
studio()
for key in WANTED:
    piece = BUILDERS[key]()
    export(piece)
    photograph(piece, '_a', (0.4, -1, 0.75), 1.9 * max(piece.dimensions))
    photograph(piece, '_b', (-1, -0.55, 0.6), 2 * max(piece.dimensions))
