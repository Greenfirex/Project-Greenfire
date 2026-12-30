# Postaví v Blenderu vybělené kosti obřího tvora na duny (hrudní koš, lebka, páteř, rozházené kosti) a vyfotí je.
# Spuštění: blender --background --factory-startup --python tools/bl_bones.py -- <složka> [ribs skull spine scatter]
# Barvy jsou přímo v bodech modelu. Rozměry jsou v metrech, písek je na nule a část kostí sahá pod něj.
import bpy
import math
import os
import random
import sys
import numpy as np
import openvdb
from mathutils import Euler, Matrix, Vector, noise

ARGS = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(ARGS[0])
WANTED = ARGS[1:] or ['ribs', 'skull', 'spine', 'scatter']
os.makedirs(OUT, exist_ok=True)


def linear(rgb):
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb)


def hexc(text):
    return np.array([int(text[i:i + 2], 16) / 255 for i in (0, 2, 4)])


BLEACHED, BONE, STAIN, HOLLOW = hexc('efe6d0'), hexc('d8c8a4'), hexc('a98b5e'), hexc('4c3a26')


class Shape:
    def __init__(self, low, high, voxel):
        self.low, self.voxel = np.array(low, float), voxel
        self.size = np.ceil((np.array(high) - self.low) / voxel).astype(int) + 1
        self.field = np.full(self.size, voxel * 6, np.float32)

    def region(self, points, reach):
        points = np.array(points, float)
        start = np.clip(((points.min(0) - reach - self.low) / self.voxel).astype(int), 0, self.size)
        end = np.clip(((points.max(0) + reach - self.low) / self.voxel).astype(int) + 2, 0, self.size)
        part = tuple(slice(a, b) for a, b in zip(start, end))
        axes = [self.low[i] + np.arange(start[i], end[i]) * self.voxel for i in range(3)]
        return part, np.stack(np.meshgrid(*axes, indexing='ij'), -1)

    def join(self, part, gap, soft):
        old = self.field[part]
        blend = np.clip(0.5 + 0.5 * (old - gap) / soft, 0, 1)
        self.field[part] = old + (gap - old) * blend - soft * blend * (1 - blend)

    def limb(self, points, radii, soft=0.02, flat=None):
        chain = None
        reach = max(radii) * 1.6 + self.voxel * 7
        part, at = self.region(points, reach)
        for a, b, ra, rb in zip(points, points[1:], radii, radii[1:]):
            a, b = np.array(a, float), np.array(b, float)
            way = b - a
            along = np.clip(((at - a) @ way) / max(way @ way, 1e-9), 0, 1)
            off = at - a - along[..., None] * way
            if flat is not None:
                axis, squeeze = flat
                off = off + (off @ np.array(axis))[..., None] * np.array(axis) * (squeeze - 1)
            gap = np.linalg.norm(off, axis=-1) - (ra + (rb - ra) * along)
            chain = gap if chain is None else np.minimum(chain, gap)
        self.join(part, chain, soft)

    def blob(self, center, radii, turn=(0, 0, 0), soft=0.03, cut=False):
        radii = np.array(radii, float)
        part, at = self.region([center], max(radii) + self.voxel * 7)
        local = (at - np.array(center, float)) @ np.array(Euler(turn).to_matrix())
        gap = (np.linalg.norm(local / radii, axis=-1) - 1) * min(radii)
        if not cut:
            self.join(part, gap, soft)
            return
        old, inner = self.field[part], -gap
        blend = np.clip(0.5 - 0.5 * (old - inner) / soft, 0, 1)
        self.field[part] = old + (inner - old) * blend + soft * blend * (1 - blend)

    def sample(self, points):
        index = np.clip(np.rint((points - self.low) / self.voxel).astype(int), 0, self.size - 1)
        return self.field[index[:, 0], index[:, 1], index[:, 2]]

    def vertebra(self, center, size, turn, spike=1.0):
        frame = Matrix.Translation(Vector(center)) @ Euler(turn).to_matrix().to_4x4()
        put = lambda *p: tuple(frame @ (Vector(p) * size))
        self.limb([put(-0.38, 0, 0), put(0.38, 0, 0)], [0.36 * size, 0.36 * size], 0.02)
        for end in (-1, 1):
            self.blob(put(end * 0.4, 0, 0), (0.17 * size, 0.56 * size, 0.5 * size), turn, 0.015)
        self.limb([put(0, 0, 0.3), put(-0.1, 0, 0.75), put(-0.35, 0, 0.75 + 0.65 * spike)], [0.24 * size, 0.2 * size, 0.13 * size], 0.02, (tuple(frame.to_3x3() @ Vector((0, 1, 0))), 1.7))
        for side in (-1, 1):
            self.limb([put(0, side * 0.3, 0.2), put(-0.1, side * 0.95, 0.35)], [0.19 * size, 0.13 * size], 0.02, (tuple(frame.to_3x3() @ Vector((0, 0, 1))), 1.5))

    def longbone(self, center, length, radius, yaw, pitch=0.0):
        frame = Matrix.Translation(Vector(center)) @ Euler((0, pitch, yaw)).to_matrix().to_4x4()
        put = lambda *p: tuple(frame @ Vector(p))
        half = length / 2
        self.limb([put(-half, 0, 0), put(-half * 0.5, 0, radius * 0.3), put(half * 0.5, 0, radius * 0.3), put(half, 0, 0)],
                  [radius * 1.35, radius * 0.9, radius * 0.9, radius * 1.35], 0.02)
        for end in (-1, 1):
            for side in (-1, 1):
                self.blob(put(end * half * 1.03, side * radius * 0.95, 0), (radius * 1.25, radius * 1.05, radius * 1.15), (0, 0, yaw), 0.03)


def arc(points, count=12):
    points = [Vector(p) for p in points]
    result = []
    for i in range(count):
        t = i / (count - 1) * (len(points) - 1)
        k = min(int(t), len(points) - 2)
        a, b, c, d = points[max(k - 1, 0)], points[k], points[k + 1], points[min(k + 2, len(points) - 1)]
        u = t - k
        result.append(tuple(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3)))
    return result


def taper(start, end, count, power=1.0):
    return [start + (end - start) * (i / (count - 1)) ** power for i in range(count)]


def ribs():
    dice = random.Random(4)
    shape = Shape((-2.6, -1.35, -0.3), (2.6, 1.35, 2.25), 0.017)
    count = 8
    for i in range(count):
        t = i / (count - 1)
        x = -1.95 + 3.7 * t
        sway = 0.10 * math.sin(t * 3)
        shape.vertebra((x, sway, 0.03 - 0.05 * t), 0.21 - 0.05 * t, (math.pi, 0, dice.uniform(-0.08, 0.08)), 0.6)
        swell = math.sin(math.pi * (0.2 + 0.68 * t))
        for side in (-1, 1):
            if (i, side) == (5, 1):
                continue
            high = 1.95 * swell * dice.uniform(0.93, 1.05)
            wide = 0.95 * swell * dice.uniform(0.95, 1.05)
            lean = -0.35 - 0.25 * t + dice.uniform(-0.08, 0.08)
            path = arc([(x, sway + side * 0.1, 0.04), (x + lean * 0.15, sway + side * wide * 0.72, 0.16 * high),
                        (x + lean * 0.5, sway + side * wide, 0.55 * high), (x + lean, sway + side * wide * 0.62, high)], 14)
            if (i, side) in ((2, -1), (6, -1)):
                path = path[:8]
            radii = [0.066 - 0.036 * (k / 13) ** 1.6 for k in range(len(path))]
            shape.limb(path, radii, 0.03, ((1, 0, 0), 0.72))
    return shape, 9000


def skull():
    shape = Shape((-1.0, -0.95, -0.2), (0.95, 0.95, 1.15), 0.0095)
    shape.blob((-0.28, 0, 0.32), (0.30, 0.235, 0.205))
    shape.limb([(-0.15, 0, 0.32), (0.2, 0, 0.27), (0.62, 0, 0.175)], [0.2, 0.15, 0.115], 0.08, ((0, 0, 1), 1.12))
    shape.limb([(-0.35, 0, 0.5), (0.05, 0, 0.44), (0.4, 0, 0.32)], [0.05, 0.055, 0.03], 0.06)
    for side in (-1, 1):
        shape.limb(arc([(0.17, side * 0.15, 0.2), (0.02, side * 0.265, 0.19), (-0.25, side * 0.31, 0.21), (-0.47, side * 0.2, 0.25)], 9), [0.05] * 5 + [0.042] * 4, 0.04)
        shape.limb([(0.16, side * 0.13, 0.4), (0.0, side * 0.225, 0.47), (-0.17, side * 0.23, 0.44)], [0.035, 0.05, 0.045], 0.04)
        shape.limb([(-0.17, side * 0.23, 0.44), (-0.16, side * 0.28, 0.22)], [0.036, 0.036], 0.04)
        shape.limb([(0.12, side * 0.135, 0.13), (0.45, side * 0.105, 0.09), (0.66, side * 0.05, 0.09)], [0.045, 0.045, 0.045], 0.04)
        shape.blob((0.03, side * 0.235, 0.33), (0.1, 0.105, 0.085), (0, 0.2, 0), 0.02, True)
        shape.blob((-0.32, side * 0.275, 0.34), (0.1, 0.075, 0.08), (0, 0, 0), 0.02, True)
        shape.blob((0.64, side * 0.05, 0.245), (0.12, 0.036, 0.06), (0, 0.3, side * 0.12), 0.012, True)
        horn = arc([(-0.33, side * 0.17, 0.45), (-0.46, side * 0.42, 0.56), (-0.38, side * 0.70, 0.76), (-0.12, side * 0.78, 1.02)], 14)
        shape.limb(horn, taper(0.088, 0.012, 14, 1.15), 0.03)
        for k in range(8):
            x = 0.12 + 0.072 * k
            long = (0.075, 0.08, 0.075, 0.08, 0.085, 0.10, 0.17, 0.09)[k]
            y = side * (0.135 - 0.06 * max(0, (k - 3) / 4) ** 1.4)
            shape.limb([(x, y, 0.085), (x + 0.005, y * 1.03, 0.085 - long * 0.6), (x - 0.012, y, 0.085 - long)], [0.026, 0.02, 0.006], 0.008)
    return shape, 7000


def spine():
    dice = random.Random(9)
    shape = Shape((-2.0, -0.8, -0.3), (2.0, 0.8, 0.65), 0.013)
    for i in range(11):
        t = i / 10
        x = -1.65 + 3.25 * t ** 0.92
        size = 0.29 - 0.16 * t
        yaw = 0.62 * math.cos(t * 4.6)
        y = 0.42 * math.sin(t * 4.6) - 0.1
        shape.vertebra((x, y, 0.05 - 0.02 * t + dice.uniform(-0.03, 0.03)), size, (dice.uniform(-0.3, 0.3), dice.uniform(-0.1, 0.1), yaw), 1.1)
    return shape, 6000


def scatter():
    shape = Shape((-1.0, -0.95, -0.2), (1.0, 0.95, 0.45), 0.0105)
    shape.longbone((-0.12, -0.32, 0.045), 1.05, 0.058, 0.35, 0.03)
    shape.longbone((0.36, 0.33, 0.03), 0.62, 0.042, -0.95, -0.14)
    shape.limb(arc([(-0.75, 0.05, 0.01), (-0.55, 0.42, 0.05), (-0.15, 0.6, 0.07), (0.2, 0.55, -0.02)], 12), taper(0.036, 0.018, 12), 0.02, ((0, 0, 1), 1.35))
    shape.limb(arc([(0.15, -0.72, 0.0), (0.45, -0.62, 0.05), (0.7, -0.35, 0.05), (0.76, -0.05, -0.02)], 12), taper(0.032, 0.016, 12), 0.02, ((0, 0, 1), 1.35))
    shape.vertebra((-0.35, 0.14, 0.05), 0.13, (0.9, 0.1, 0.7))
    shape.vertebra((0.62, 0.05, 0.03), 0.11, (-1.2, 0.2, 2.1))
    shape.vertebra((-0.72, -0.5, 0.03), 0.12, (0.4, 0, -0.6))
    return shape, 5000


def build(name, made):
    shape, budget = made
    grid = openvdb.FloatGrid(shape.voxel * 6)
    grid.copyFromArray(shape.field)
    points, triangles, quads = grid.convertToPolygons(0.0, 0.0)
    points = points * shape.voxel + shape.low
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points.tolist(), [], [tuple(reversed(f)) for f in quads.tolist() + triangles.tolist()])
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    modifier = obj.modifiers.new('less', 'DECIMATE')
    modifier.ratio = min(1, budget / sum(len(f.vertices) - 2 for f in mesh.polygons))
    modifier.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier='less')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    for vertex in mesh.vertices:
        lump = noise.fractal(vertex.co * 7, 1, 2, 3)
        vertex.co += vertex.normal * (lump * 0.006)
    mesh.update()
    paint = mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    spots = np.array([v.co for v in mesh.vertices])
    ways = np.array([v.normal for v in mesh.vertices])
    open_air = np.zeros(len(spots))
    for step in (2, 3.5, 5):
        reach = step * shape.voxel
        open_air += np.clip(shape.sample(spots + ways * reach) / reach, 0, 1) / 3
    for i, (spot, way) in enumerate(zip(spots, ways)):
        blotch = 0.5 + 0.5 * noise.fractal(Vector(spot) * 5 + Vector((3, 8, 1)), 1, 2, 4)
        streak = 0.5 + 0.5 * noise.noise(Vector((spot[0] * 9, spot[1] * 9, spot[2] * 26)))
        light = np.clip(0.35 + 0.4 * way[2] + 0.45 * (blotch - 0.35), 0, 1)
        color = BONE + (BLEACHED - BONE) * light
        crack = np.clip(1 - abs(noise.noise(Vector((spot[0] * 11, spot[1] * 11, spot[2] * 5)) + Vector((9, 2, 5)))) * 9, 0, 1)
        dirt = np.clip(0.45 - spot[2] * 2.6, 0, 0.45) + 0.45 * np.clip((streak - 0.52) * 3, 0, 1) + 0.4 * crack * blotch
        color = color + (STAIN - color) * np.clip(dirt, 0, 0.75)
        shade = np.clip((0.8 - open_air[i]) * 1.2, 0, 0.62)
        color = color + (HOLLOW - color) * shade
        paint.data[i].color = (*linear(color), 1)
    for face in mesh.polygons:
        face.use_smooth = True
    material = bpy.data.materials.new(name + 'Mat')
    material.use_nodes = True
    nodes = material.node_tree.nodes
    surface = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    surface.inputs['Roughness'].default_value = 0.85
    attr = nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Color'
    material.node_tree.links.new(attr.outputs[0], surface.inputs['Base Color'])
    mesh.materials.append(material)
    obj.select_set(False)
    return obj


def export(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, obj.name + '.glb'), use_selection=True, export_format='GLB',
                              export_yup=True, export_vertex_color='MATERIAL')
    low = min(v.co.z for v in obj.data.vertices)
    print('MODEL', obj.name, 'trojúhelníků', len(obj.data.polygons), 'rozměr', [round(v, 2) for v in obj.dimensions], 'pod pískem', round(low, 3))


def photograph(obj, direction, distance):
    scene = bpy.context.scene
    for other in bpy.data.objects:
        if other.name.startswith('bones_'):
            other.hide_render = other != obj
    way = Vector(direction).normalized()
    scene.camera.location = Vector((0, 0, obj.dimensions.z * 0.35)) + way * distance
    scene.camera.rotation_euler = (-way).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = os.path.join(OUT, obj.name + '.png')
    bpy.ops.render.render(write_still=True)


def studio():
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 900, 640
    scene.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new('sky')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.72, 0.85, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.5
    scene.world = world
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 2.2
    sun.rotation_euler = (math.radians(42), math.radians(20), math.radians(-30))
    scene.collection.objects.link(sun)
    bpy.ops.mesh.primitive_plane_add(size=40)
    sand = bpy.data.materials.new('ground')
    sand.use_nodes = True
    next(n for n in sand.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (0.55, 0.42, 0.25, 1)
    bpy.context.object.data.materials.append(sand)
    camera = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    camera.data.lens = 60
    scene.collection.objects.link(camera)
    scene.camera = camera


BUILDERS = {'ribs': ribs, 'skull': skull, 'spine': spine, 'scatter': scatter}
for old in list(bpy.data.objects):
    bpy.data.objects.remove(old)
studio()
for key in WANTED:
    piece = build('bones_' + key, BUILDERS[key]())
    export(piece)
    photograph(piece, (0.75, -1, 0.7), 2.2 * max(piece.dimensions))
