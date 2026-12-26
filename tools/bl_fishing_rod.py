# Vymodeluje primitivní rybářský prut (křivý klacek, omotaný provázkem, s očky na vlasec) a splávek z kousku dřeva s brkem.
# Osa Y v GLB vede podél prutu, počátek je ve středu sevření pravé ruky; splávek má počátek v hladině. Barvy jsou ve vrcholech.
# blender --background --factory-startup --python tools/bl_fishing_rod.py -- public/assets/props/fishing_rod
import bpy, math, os, random, sys
from mathutils import Vector

OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
random.seed(11)

LENGTH_UP = 2.0
LENGTH_DOWN = 0.32
BARK = (0.1, 0.05, 0.022)
PEELED = (0.33, 0.19, 0.085)
TWINE = (0.46, 0.33, 0.16)
RED = (0.5, 0.035, 0.02)
QUILL = (0.86, 0.82, 0.72)


def linear(color):
    return tuple(c for c in color) + (1.0,)


class Builder:
    def __init__(self):
        self.verts, self.faces, self.colors = [], [], []

    def tube(self, points, radii, sides, color_at, cap=True):
        start = len(self.verts)
        frame = None
        for i, point in enumerate(points):
            ahead = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
            if frame is None:
                frame = ahead.orthogonal().normalized()
            frame = (frame - ahead * frame.dot(ahead)).normalized()
            side = ahead.cross(frame)
            for s in range(sides):
                angle = 2 * math.pi * s / sides
                self.verts.append(point + (frame * math.cos(angle) + side * math.sin(angle)) * radii[i])
                self.colors.append(linear(color_at(i, s)))
        for i in range(len(points) - 1):
            for s in range(sides):
                a = start + i * sides + s
                b = start + i * sides + (s + 1) % sides
                self.faces.append((a, b, b + sides, a + sides))
        if cap:
            self.faces.append(tuple(start + s for s in reversed(range(sides))))
            last = start + (len(points) - 1) * sides
            self.faces.append(tuple(last + s for s in range(sides)))

    def finish(self, name, path):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        layer = mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        for i, color in enumerate(self.colors):
            layer.data[i].color = color
        for face in mesh.polygons:
            face.use_smooth = True
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        shader = nodes['Principled BSDF']
        shader.inputs['Roughness'].default_value = 0.9
        shader.inputs['Metallic'].default_value = 0.0
        attr = nodes.new('ShaderNodeVertexColor')
        attr.layer_name = 'Color'
        links.new(attr.outputs['Color'], shader.inputs['Base Color'])
        mesh.materials.append(mat)
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        for other in bpy.context.selected_objects:
            other.select_set(False)
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True,
                                  export_vertex_color='MATERIAL', export_animations=False)
        size = [max(v[k] for v in self.verts) - min(v[k] for v in self.verts) for k in range(3)]
        print('hotovo', path, 'vrcholu', len(self.verts), 'rozmery', [round(s, 3) for s in size])


def shade(color, amount):
    return tuple(max(0.0, min(1.0, c * amount)) for c in color)


def rod_center(y):
    share = max(0.0, y) / LENGTH_UP
    fade = share * (1 - share) * 4
    return Vector((0.022 * math.sin(y * 4.1) * fade, 0.03 * math.sin(y * 2.3 + 0.7) * fade, y))


def rod_radius(y):
    share = (y + LENGTH_DOWN) / (LENGTH_UP + LENGTH_DOWN)
    return 0.0165 * (1 - share) ** 0.8 + 0.0042


def wrap(builder, low, high, gap, thick):
    turns = (high - low) / gap
    steps = int(turns * 9)
    points = []
    for i in range(steps + 1):
        y = low + (high - low) * i / steps
        angle = 2 * math.pi * turns * i / steps
        reach = rod_radius(y) + thick * 0.55
        points.append(rod_center(y) + Vector((math.cos(angle) * reach, math.sin(angle) * reach, 0)))
    tint = [shade(TWINE, random.uniform(0.75, 1.1)) for _ in points]
    builder.tube(points, [thick] * len(points), 4, lambda i, s: tint[i])


def ring(builder, y, radius):
    center = rod_center(y) + Vector((0, -(rod_radius(y) + radius * 0.85), 0))
    points = [center + Vector((math.cos(a) * radius, math.sin(a) * radius, 0)) for a in (2 * math.pi * i / 8 for i in range(9))]
    builder.tube(points, [0.0021] * 9, 4, lambda i, s: shade(TWINE, 0.8), cap=False)
    wrap(builder, y - 0.012, y + 0.012, 0.005, 0.0024)


bpy.ops.wm.read_factory_settings(use_empty=True)
os.makedirs(OUT, exist_ok=True)

rod = Builder()
knots = [0.38, 0.71, 1.12, 1.47]
ys = [-LENGTH_DOWN + (LENGTH_UP + LENGTH_DOWN) * i / 58 for i in range(59)]
radii = []
for y in ys:
    bump = sum(0.0045 * math.exp(-((y - k) / 0.014) ** 2) * (1 - 0.4 * k / LENGTH_UP) for k in knots)
    radii.append(rod_radius(y) * random.uniform(0.95, 1.05) + bump)


def bark(i, s):
    y = ys[i]
    peel = y < 0.16 and y > -0.16
    near = min(abs(y - k) for k in knots)
    base = PEELED if peel or near < 0.012 or i == 0 else BARK
    lift = 1.0 + 0.9 * max(0.0, y) / LENGTH_UP
    return shade(base, random.uniform(0.75, 1.25) * (lift if base is BARK else 1.0))


rod.tube([rod_center(y) for y in ys], radii, 8, bark)
for knot, angle, length in ((0.71, 0.6, 0.035), (1.12, 3.4, 0.05), (1.47, 5.0, 0.03)):
    root = rod_center(knot)
    out = Vector((math.cos(angle), math.sin(angle), 0.9)).normalized()
    rod.tube([root, root + out * length * 0.6, root + out * length], [0.006, 0.0045, 0.0035], 5, lambda i, s: shade(PEELED if i == 2 else BARK, 1.1))
wrap(rod, -0.075, 0.075, 0.0085, 0.0042)
wrap(rod, 0.27, 0.32, 0.0085, 0.0038)
for at, radius in ((0.62, 0.011), (1.05, 0.0095), (1.42, 0.008), (1.74, 0.007), (1.985, 0.006)):
    ring(rod, at, radius)
rod.finish('fishing_rod', os.path.join(OUT, 'fishing_rod.glb'))

bobber = Builder()
profile = [(-0.05, 0.002), (-0.042, 0.011), (-0.028, 0.02), (-0.01, 0.026), (0.004, 0.0265), (0.018, 0.023), (0.032, 0.014), (0.04, 0.0045), (0.115, 0.003), (0.13, 0.0015)]


def paint(i, s):
    if i >= 7:
        return QUILL if i < 9 else RED
    return shade(RED if i >= 4 else PEELED, 0.95 + 0.1 * (s % 2))


bobber.tube([Vector((0, 0, y)) for y, _ in profile], [r for _, r in profile], 10, paint)
bobber.finish('bobber', os.path.join(OUT, 'bobber.glb'))
