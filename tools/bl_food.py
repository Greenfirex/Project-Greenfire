# Vyrobí modely vařeného jídla: guláš, polévky, smaženici a maso v kokosové misce, špíz, krysí ocásky, koláč a kokos s bobulemi.
# Tvar postaví ze základních kousků, barvy a stíny zapeče do jedné textury a uloží <klíč>/<klíč>.glb. Misku bere z coconut_bowl.glb.
# blender --background --factory-startup --python tools/bl_food.py -- '{"props": "C:/.../public/assets/props", "only": ["meat_stew"]}'
import bpy, bmesh, json, sys, math, os, random
import numpy as np
from mathutils import Vector, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree

args = json.loads(sys.argv[sys.argv.index('--') + 1])
PROPS = args['props']
OUT = args.get('out', PROPS)
SIZE = 1024
AO_SHARE = 0.75
WET, MATTE, GLOW = 'wet', 'matte', 'glow'
ROUGHNESS = {WET: 0.34, MATTE: 0.82, GLOW: 0.4}

# barva A, barva B (mísí je šum), barva masky (spálenina, stopka…), hustota šumu, povrch
LOOKS = {
    'stew': ((0.115, 0.032, 0.008), (0.25, 0.085, 0.022), (0.45, 0.2, 0.05), 70, WET),
    'meat': ((0.13, 0.042, 0.018), (0.27, 0.1, 0.042), (0.028, 0.011, 0.007), 90, WET),
    'mushroom': ((0.3, 0.16, 0.075), (0.48, 0.29, 0.14), (0.09, 0.04, 0.018), 80, WET),
    'gills': ((0.5, 0.36, 0.21), (0.62, 0.48, 0.3), (0.22, 0.11, 0.05), 160, WET),
    'leaf': ((0.05, 0.15, 0.018), (0.12, 0.27, 0.035), (0.2, 0.36, 0.08), 120, MATTE),
    'egg': ((0.72, 0.4, 0.045), (0.86, 0.6, 0.13), (0.5, 0.2, 0.03), 75, WET),
    'egg_white': ((0.78, 0.7, 0.52), (0.88, 0.83, 0.68), (0.5, 0.3, 0.1), 60, WET),
    'broth': ((0.52, 0.22, 0.035), (0.72, 0.4, 0.1), (0.85, 0.6, 0.22), 65, WET),
    'fish': ((0.66, 0.46, 0.28), (0.82, 0.68, 0.48), (0.2, 0.13, 0.08), 110, WET),
    'fish_skin': ((0.2, 0.16, 0.11), (0.5, 0.42, 0.3), (0.1, 0.05, 0.025), 230, WET),
    'sauce': ((0.12, 0.006, 0.008), (0.3, 0.018, 0.02), (0.45, 0.05, 0.04), 80, WET),
    'berry': ((0.5, 0.012, 0.014), (0.66, 0.03, 0.025), (0.035, 0.016, 0.012), 60, WET),
    'crust': ((0.42, 0.2, 0.065), (0.66, 0.39, 0.15), (0.2, 0.075, 0.02), 75, MATTE),
    'flake': ((0.82, 0.77, 0.66), (0.92, 0.89, 0.8), (0.6, 0.45, 0.25), 90, MATTE),
    'husk': ((0.085, 0.04, 0.017), (0.3, 0.165, 0.075), (0.035, 0.016, 0.008), 300, MATTE),
    'milk': ((0.8, 0.6, 0.55), (0.9, 0.82, 0.74), (0.62, 0.1, 0.1), 40, WET),
    'wood': ((0.12, 0.065, 0.032), (0.25, 0.15, 0.08), (0.03, 0.018, 0.012), 120, MATTE),
    'tail': ((0.33, 0.13, 0.08), (0.48, 0.23, 0.14), (0.11, 0.035, 0.018), 130, WET),
    'shine': ((0.3, 0.085, 0.006), (0.56, 0.2, 0.012), (0.95, 0.6, 0.12), 55, GLOW),
    'shroom_glow': ((0.95, 0.42, 0.02), (1.0, 0.62, 0.09), (0.85, 0.72, 0.5), 40, GLOW),
}
parts = []
rng = random.Random(1)


def material(key):
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    a, b, c, scale, _ = LOOKS[key]
    mat = bpy.data.materials.new(key)
    mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.clear()
    add, link = tree.nodes.new, tree.links.new
    place = add('ShaderNodeNewGeometry')
    squash = add('ShaderNodeMapping')
    squash.inputs['Scale'].default_value = (1, 1, 0.09) if key in ('husk', 'wood') else (1, 1, 1)
    link(place.outputs['Position'], squash.inputs['Vector'])
    grain = add('ShaderNodeTexNoise')
    grain.inputs['Scale'].default_value = scale
    grain.inputs['Detail'].default_value = 7
    grain.inputs['Roughness'].default_value = 0.62
    link(squash.outputs['Vector'], grain.inputs['Vector'])
    steps = add('ShaderNodeMapRange')
    steps.inputs['From Min'].default_value = 0.34
    steps.inputs['From Max'].default_value = 0.66
    link(grain.outputs['Fac'], steps.inputs['Value'])
    base = add('ShaderNodeMix')
    base.data_type = 'RGBA'
    base.inputs[6].default_value = (*a, 1)
    base.inputs[7].default_value = (*b, 1)
    link(steps.outputs['Result'], base.inputs[0])
    paint = add('ShaderNodeVertexColor')
    paint.layer_name = 'paint'
    split = add('ShaderNodeSeparateColor')
    link(paint.outputs['Color'], split.inputs['Color'])
    rough = add('ShaderNodeMath')
    rough.operation = 'MULTIPLY_ADD'
    rough.inputs[1].default_value = 0.9
    rough.inputs[2].default_value = -0.45
    link(grain.outputs['Fac'], rough.inputs[0])
    edge = add('ShaderNodeMath')
    edge.operation = 'ADD'
    edge.use_clamp = True
    link(split.outputs['Red'], edge.inputs[0])
    link(rough.outputs['Value'], edge.inputs[1])
    gate = add('ShaderNodeMath')
    gate.operation = 'MULTIPLY'
    gate.use_clamp = True
    link(edge.outputs['Value'], gate.inputs[0])
    lift = add('ShaderNodeMath')
    lift.operation = 'MULTIPLY'
    lift.inputs[1].default_value = 4
    lift.use_clamp = True
    link(split.outputs['Red'], lift.inputs[0])
    link(lift.outputs['Value'], gate.inputs[1])
    spot = add('ShaderNodeMix')
    spot.data_type = 'RGBA'
    spot.inputs[7].default_value = (*c, 1)
    link(gate.outputs['Value'], spot.inputs[0])
    link(base.outputs[2], spot.inputs[6])
    bright = add('ShaderNodeVectorMath')
    bright.operation = 'SCALE'
    link(spot.outputs[2], bright.inputs[0])
    double = add('ShaderNodeMath')
    double.operation = 'MULTIPLY'
    double.inputs[1].default_value = 2
    link(split.outputs['Green'], double.inputs[0])
    link(double.outputs['Value'], bright.inputs['Scale'])
    emit = add('ShaderNodeEmission')
    link(bright.outputs['Vector'], emit.inputs['Color'])
    link(emit.outputs['Emission'], add('ShaderNodeOutputMaterial').inputs['Surface'])
    return mat


def piece(look, verts, faces, mask=None, tone=None):
    mesh = bpy.data.meshes.new(look)
    mesh.from_pydata([tuple(v) for v in verts], [], faces)
    mesh.validate()
    layer = mesh.color_attributes.new('paint', 'FLOAT_COLOR', 'POINT')
    tone = tone if tone is not None else rng.uniform(0.86, 1.14)
    for i in range(len(mesh.vertices)):
        layer.data[i].color = (mask[i] if mask else 0, tone / 2, 0, 1)
    for face in mesh.polygons:
        face.use_smooth = True
    mesh.materials.append(material(look))
    obj = bpy.data.objects.new(look, mesh)
    bpy.context.scene.collection.objects.link(obj)
    parts.append(obj)
    return obj


def outward(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def bump(point, scale, seed=0.0):
    return noise.noise(Vector(point) * scale + Vector((seed, seed * 1.7, -seed)))


def turned(at=(0, 0, 0), turn=(0, 0, 0)):
    return Matrix.Translation(Vector(at)) @ Euler([math.radians(a) for a in turn]).to_matrix().to_4x4()


def ball(look, size, at, turn=(0, 0, 0), rough=0.12, detail=2, boxy=0.0, mask=None, tone=None):
    made = bpy.data.meshes.new('ball')
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1)
    bm.to_mesh(made)
    bm.free()
    seed, place = rng.uniform(0, 90), turned(at, turn)
    verts, marks = [], []
    for v in made.vertices:
        p = v.co.normalized()
        if boxy:
            cube = p / max(abs(p.x), abs(p.y), abs(p.z))
            p = p.lerp(cube * 0.86, boxy)
        local = p * (1 + rough * bump(p, 1.6, seed) + rough * 0.5 * bump(p, 4, seed))
        verts.append(place @ Vector((local.x * size[0], local.y * size[1], local.z * size[2])))
        marks.append(mask(p) if mask else 0)
    faces = [tuple(f.vertices) for f in made.polygons]
    bpy.data.meshes.remove(made)
    return piece(look, verts, faces, marks, tone)


def lathe(look, profile, around=28, at=(0, 0, 0), turn=(0, 0, 0), wave=None, mask=None, tone=None):
    place, verts, faces, marks = turned(at, turn), [], [], []
    for i, (r, z) in enumerate(profile):
        for k in range(around):
            angle = math.tau * k / around
            rr, zz = wave(r, z, angle, i) if wave else (r, z)
            verts.append(place @ Vector((math.cos(angle) * rr, math.sin(angle) * rr, zz)))
            marks.append(mask(i, angle) if mask else 0)
    for i in range(len(profile) - 1):
        for k in range(around):
            a, b = i * around + k, i * around + (k + 1) % around
            faces.append((a, b, b + around, a + around))
    return piece(look, verts, faces, marks, tone)


def tube(look, path, radii, sides=8, mask=None, flat=1.0, tone=None):
    verts, faces, marks = [], [], []
    side = Vector((1, 0.13, 0.07))
    for i, p in enumerate(path):
        ahead = (Vector(path[min(i + 1, len(path) - 1)]) - Vector(path[max(i - 1, 0)])).normalized()
        side = (side - ahead * side.dot(ahead)).normalized()
        up = ahead.cross(side)
        for k in range(sides):
            angle = math.tau * k / sides
            verts.append(Vector(p) + (side * math.cos(angle) + up * math.sin(angle) * flat) * radii[i])
            marks.append(mask(i, len(path)) if mask else 0)
    for i in range(len(path) - 1):
        for k in range(sides):
            a, b = i * sides + k, i * sides + (k + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces.append(tuple(reversed(range(sides))))
    faces.append(tuple(range((len(path) - 1) * sides, len(path) * sides)))
    return piece(look, verts, faces, marks, tone)


def leaf(at, turn, length=0.022, wide=0.0062, droop=0.25):
    place, verts, faces, marks = turned(at, turn), [], [], []
    shape = [0.12, 0.72, 1.0, 0.82, 0.45, 0.03]
    for i, w in enumerate(shape):
        x = i / (len(shape) - 1)
        for side in (-1, 0, 1):
            verts.append(place @ Vector((x * length, side * w * wide, (abs(side) * 0.22 * w * wide) - droop * length * x * x)))
            marks.append(0.9 if side == 0 else 0)
    for i in range(len(shape) - 1):
        for k in range(2):
            a = i * 3 + k
            faces.append((a, a + 3, a + 4, a + 1))
    top = piece('leaf', verts, faces, marks)
    under = piece('leaf', [v - Vector((0, 0, 0.0004)) for v in verts], [tuple(reversed(f)) for f in faces], marks, 0.75)
    return top, under


def berry(at, size=0.0085, turn=None):
    turn = turn or (rng.uniform(-50, 50), rng.uniform(-50, 50), rng.uniform(0, 360))
    return ball('berry', (size, size, size * 1.05), at, turn, rough=0.05, mask=lambda p: 1 if p.z > 0.93 else 0)


def flake(at, turn, length=0.013):
    place, verts = turned(at, turn), []
    for i in range(4):
        x = i / 3
        lift = 0.35 * length * math.sin(x * math.pi)
        for side in (-1, 1):
            verts.append(place @ Vector(((x - 0.5) * length, side * 0.0016 * (1 - 0.5 * abs(x - 0.5)), lift)))
    faces = [(i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1) for i in range(3)]
    piece('flake', verts, faces)
    piece('flake', [v - Vector((0, 0, 0.0005)) for v in verts], [tuple(reversed(f)) for f in faces])


def mushroom_slice(at, turn, size=0.013):
    outline = [(-0.16, -0.8), (-0.2, -0.05), (-0.62, -0.12), (-0.95, 0.1), (-0.86, 0.48), (-0.45, 0.8), (0, 0.9),
               (0.45, 0.8), (0.86, 0.48), (0.95, 0.1), (0.62, -0.12), (0.2, -0.05), (0.16, -0.8)]
    place, n = turned(at, turn), len(outline)
    half = 0.0019
    verts = [place @ Vector((x * size, y * size, s * half)) for s in (-1, 1) for x, y in outline]
    verts += [place @ Vector((0, 0.25 * size, s * half)) for s in (-1, 1)]
    faces = []
    for k in range(n):
        j = (k + 1) % n
        faces += [(2 * n, j, k), (2 * n + 1, n + k, n + j), (k, j, n + j, n + k)]
    marks = [0.55 if y > 0.05 else 0.2 for _ in (0, 1) for x, y in outline] + [0, 0]
    return outward(piece('gills', verts, faces, marks))


def mushroom_cap(look, at, turn, size, tone=None):
    profile = [(0.02, 1.0), (0.3, 0.9), (0.62, 0.58), (0.88, 0.16), (1.0, -0.2), (0.92, -0.3), (0.4, -0.16), (0.2, -0.3), (0.17, -1.35), (0.02, -1.4)] if look == 'shroom_glow' else [(0.02, 0.62), (0.34, 0.58), (0.68, 0.42), (0.92, 0.14), (1.0, -0.12), (0.9, -0.26), (0.5, -0.2), (0.3, -0.24), (0.27, -0.62), (0.02, -0.66)]
    seed = rng.uniform(0, 50)
    shape = [(r * size, z * size) for r, z in reversed(profile)]
    top = len(shape) - 6
    char = look == 'mushroom'
    return lathe(look, shape, 14, at, turn,
                 wave=lambda r, z, a, i: (r * (1 + 0.1 * bump((math.cos(a), math.sin(a), i * 0.2), 1.3, seed)), z),
                 mask=lambda i, a: max(0, bump((math.cos(a), math.sin(a), i * 0.5), 1.5, seed) * 1.5) if char and i >= top else (0.8 if i < top - 1 else 0), tone=tone)


def meat_cube(at, turn, size):
    seed = rng.uniform(0, 50)
    return ball('meat', size, at, turn, rough=0.24, detail=3, boxy=0.72,
                mask=lambda p: max(0, 0.2 + bump(p, 1.5, seed) * 1.5 + (0.25 if max(abs(p.x), abs(p.y), abs(p.z)) < 0.72 else 0)))


def stick(height, radius, bend=0.0025):
    path = [(bend * bump((0, 0, z), 9, 3), bend * bump((0, 0, z), 9, 8), z * height) for z in np.linspace(0, 1, 15)]
    tube('wood', path, [radius * (0.9 + 0.25 * bump((0, 0, i), 0.8, 5)) for i in range(13)] + [radius * 0.62, radius * 0.12], 7,
         mask=lambda i, n: 0.7 if i > n - 4 else 0)


class Bowl:
    def __init__(self, level, turn=0):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=f'{PROPS}/coconut_bowl/coconut_bowl.glb')
        made = [o for o in bpy.data.objects if o not in before]
        self.obj = next(o for o in made if o.type == 'MESH')
        world = self.obj.matrix_world.copy()
        self.obj.parent = None
        self.obj.data.transform(Matrix.Rotation(math.radians(turn), 4, 'Z') @ world)
        self.obj.matrix_world = Matrix.Identity(4)
        for other in made:
            if other is not self.obj:
                bpy.data.objects.remove(other)
        mesh = self.obj.data
        self.tree = BVHTree.FromPolygons([v.co.copy() for v in mesh.vertices], [tuple(p.vertices) for p in mesh.polygons])
        self.level = level
        self.hide_bottom()
        layer = mesh.color_attributes.new('paint', 'FLOAT_COLOR', 'POINT')
        for item in layer.data:
            item.color = (0, 0.5, 0, 1)
        mat = mesh.materials[0]
        tree = mat.node_tree
        image = next(n for n in tree.nodes if n.type == 'TEX_IMAGE' and any(l.to_socket.name == 'Base Color' or l.to_node.type == 'MIX' for l in n.outputs[0].links))
        place = tree.nodes.new('ShaderNodeUVMap')
        place.uv_map = mesh.uv_layers[0].name
        tree.links.new(place.outputs[0], image.inputs[0])
        emit = tree.nodes.new('ShaderNodeEmission')
        tree.links.new(image.outputs[0], emit.inputs[0])
        tree.links.new(emit.outputs[0], next(n for n in tree.nodes if n.type == 'OUTPUT_MATERIAL').inputs['Surface'])
        mat.name = 'bowl'
        parts.append(self.obj)

    def wall(self, angle, z):
        way = Vector((math.cos(angle), math.sin(angle), 0))
        hit = self.tree.ray_cast(Vector((0, 0, z)) + way * 0.03, way)
        return 0.03 + hit[3] if hit[0] else 0.064

    def hide_bottom(self):
        bm = bmesh.new()
        bm.from_mesh(self.obj.data)
        gone = []
        for f in bm.faces:
            c = f.calc_center_median()
            flat = Vector((c.x, c.y, 0))
            inward = f.normal.dot(flat.normalized()) < -0.05 if flat.length > 0.012 else f.normal.z > 0.3
            if inward and max(v.co.z for v in f.verts) < self.level - 0.006:
                gone.append(f)
        bmesh.ops.delete(bm, geom=gone, context='FACES')
        bm.to_mesh(self.obj.data)
        bm.free()

    def fill(self, look, waves=0.0012, heap=0.0, spots=0.0):
        rings, around = 9, 36
        seed = rng.uniform(0, 50)
        verts, faces, marks = [Vector((0, 0, self.level + heap))], [], [0]
        for i in range(1, rings + 1):
            share = i / rings
            for k in range(around):
                angle = math.tau * k / around
                r = share * (self.wall(angle, self.level) + 0.0012)
                p = Vector((math.cos(angle) * r, math.sin(angle) * r, self.level))
                edge = 0.0016 * max(0, share - 0.85) / 0.15
                p.z += heap * (1 - share ** 2.2) + waves * bump(p, 85, seed) + waves * 0.6 * bump(p, 190, seed) + edge
                verts.append(p)
                marks.append(max(0, bump(p, 140, seed + 9) * 2 - 0.35) * spots)
        for k in range(around):
            faces.append((0, 1 + k, 1 + (k + 1) % around))
        for i in range(rings - 1):
            for k in range(around):
                a, b = 1 + i * around + k, 1 + i * around + (k + 1) % around
                faces.append((a, a + around, b + around, b))
        piece(look, verts, faces, marks, 1)


def spread(count, radius, gap, start=0.0):
    spots = []
    for _ in range(4000):
        if len(spots) >= count:
            break
        angle, r = rng.uniform(0, math.tau), radius * math.sqrt(rng.uniform(start, 1))
        p = (math.cos(angle) * r, math.sin(angle) * r)
        if all(math.dist(p, q) > gap for q in spots):
            spots.append(p)
    return spots


def any_turn(tilt=25):
    return (rng.uniform(-tilt, tilt), rng.uniform(-tilt, tilt), rng.uniform(0, 360))


def meat_stew():
    bowl = Bowl(0.048, 20)
    bowl.fill('stew', 0.0022, 0.002, 1)
    for x, y in [(-0.024, 0.014), (0.006, 0.033), (0.027, 0.002), (-0.006, -0.012), (-0.033, -0.017), (0.018, -0.031)]:
        meat_cube((x, y, 0.0515), any_turn(28), (rng.uniform(0.0105, 0.0135), rng.uniform(0.009, 0.0115), 0.0085))
    for x, y, turn in [(0.041, 0.022, 20), (-0.012, -0.039, 200), (-0.042, 0.004, 100)]:
        mushroom_slice((x, y, 0.0525), (12, -14, turn), 0.0125)
    for x, y in [(0.012, 0.014), (-0.02, -0.032)]:
        ball('egg_white', (0.0115, 0.0092, 0.0045), (x, y, 0.0545), (8, -10, rng.uniform(0, 360)), 0.05)
        ball('egg', (0.006, 0.006, 0.0035), (x, y, 0.0575), (0, 0, 0), 0.08)
    for x, y, turn in [(-0.008, 0.008, 40), (-0.004, 0.006, 150), (0.03, -0.018, 290)]:
        leaf((x, y, 0.062), (0, -6, turn), 0.019, 0.0052)


def fish_soup():
    bowl = Bowl(0.049, 130)
    bowl.fill('broth', 0.0011, 0, 1)
    path = [(0.014, 0.004, 0.038), (0.006, 0.006, 0.055), (-0.004, 0.009, 0.071), (-0.013, 0.012, 0.084), (-0.019, 0.014, 0.093)]
    tube('fish_skin', path, [0.0155, 0.014, 0.0105, 0.0066, 0.0042], 12, flat=0.5, mask=lambda i, n: 0.3 + 0.08 * i, tone=1.1)
    way = (Vector(path[-1]) - Vector(path[-2])).normalized()
    wide = Vector((1, 0.13, 0.07))
    wide = (wide - way * wide.dot(way)).normalized()
    root, thick = Vector(path[-1]) - way * 0.003, way.cross(wide) * 0.0011
    outline = [(-0.0032, 0), (-0.0085, 0.009), (-0.0155, 0.021), (-0.0115, 0.0215), (-0.006, 0.0165), (0, 0.0125), (0.006, 0.0165), (0.0115, 0.0215), (0.0155, 0.021), (0.0085, 0.009), (0.0032, 0)]
    verts = [root + wide * x + way * y + thick * s for s in (-1, 1) for x, y in outline]
    n = len(outline)
    lobe = [(0, 1, 5), (1, 4, 5), (1, 3, 4), (1, 2, 3)]
    side = [(0, 5, 10)] + lobe + [tuple(10 - q for q in reversed(tri)) for tri in lobe]
    faces = side + [tuple(q + n for q in reversed(tri)) for tri in side]
    faces += [(k + n, k + 1 + n, k + 1, k) for k in range(n - 1)]
    fin = outward(piece('fish_skin', verts, faces, [min(0.7, y * 26) for _ in (0, 1) for x, y in outline], 1.2))
    fin.data.polygons.foreach_set('use_smooth', [False] * len(fin.data.polygons))
    for x, y in [(0.036, 0.01), (0.012, -0.031), (-0.026, -0.022), (-0.034, 0.02), (0.014, 0.038)]:
        seed = rng.uniform(0, 40)
        ball('fish', (0.0135, 0.0098, 0.0062), (x, y, 0.0505), any_turn(16), 0.42, 3, 0.62,
             mask=lambda p: 1 if p.y > 0.5 else 0.42 if math.sin(p.x * 13 + 2.2 * abs(p.y) + seed) > 0.72 else 0)
    for x, y, turn in [(0.024, -0.012, 60), (0.02, -0.014, 190), (-0.014, -0.004, 250), (-0.012, 0.034, 100), (0.03, 0.028, 340)]:
        leaf((x, y, 0.0525), (0, 0, turn), 0.016, 0.005, 0.05)


def berry_meat():
    bowl = Bowl(0.046, 250)
    bowl.fill('sauce', 0.0016, 0.002, 1)
    for at, turn, size in [((-0.019, 0.012, 0.055), (14, 10, 25), (0.024, 0.0175, 0.0125)), ((0.02, 0.017, 0.054), (-12, 12, 110), (0.0205, 0.0165, 0.012)),
                           ((0.003, -0.022, 0.0555), (10, -14, 200), (0.0235, 0.0165, 0.0125))]:
        meat_cube(at, turn, size)
    for x, y, z in [(0.032, -0.012, 0.053), (0.038, -0.001, 0.0515), (-0.03, -0.014, 0.0535), (-0.04, -0.006, 0.0515), (-0.03, -0.029, 0.051), (0.0, 0.037, 0.0525),
                    (0.0, 0.004, 0.067), (0.011, 0.001, 0.0655), (0.004, 0.0135, 0.0645)]:
        berry((x, y, z), rng.uniform(0.0072, 0.0086))
    for turn in (70, 190, 310):
        leaf((0.005, 0.005, 0.068), (0, 4, turn), 0.024, 0.0058)


def scrambled_eggs():
    bowl = Bowl(0.047, 75)
    bowl.fill('egg', 0.006, 0.012, 0.6)
    for x, y in spread(26, 0.047, 0.0115):
        r = math.hypot(x, y)
        z = 0.0485 + 0.0135 * (1 - (r / 0.05) ** 2)
        seed = rng.uniform(0, 50)
        ball('egg' if rng.random() < 0.9 else 'egg_white', (rng.uniform(0.0125, 0.018), rng.uniform(0.0095, 0.0135), rng.uniform(0.005, 0.0068)), (x, y, z), any_turn(24), 0.58, 2,
             mask=lambda p: max(0, bump(p, 1.4, seed) * 1.5 - 0.05))
    for x, y, tilt, turn in [(0.022, 0.014, 24, 30), (-0.02, 0.02, -20, 160), (-0.016, -0.022, 22, 250), (0.02, -0.022, -24, 80), (0.0, 0.0, 10, 300)]:
        mushroom_slice((x, y, 0.0715 - 9 * (x * x + y * y)), (tilt, 14, turn), 0.0135)
    for x, y in spread(5, 0.036, 0.015):
        leaf((x, y, 0.0705 - 7 * (x * x + y * y)), (0, 0, rng.uniform(0, 360)), 0.0085, 0.0026, 0.1)


def glow_soup():
    bowl = Bowl(0.049, 310)
    bowl.fill('shine', 0.0012, 0, 1)
    for at, turn, size in [((-0.02, 0.016, 0.0565), (78, 0, 35), 0.0165), ((0.02, 0.016, 0.0555), (74, 0, 290), 0.0135), ((0.004, -0.022, 0.056), (76, 0, 120), 0.015),
                           ((0.036, -0.018, 0.0535), (20, 14, 0), 0.0095), ((-0.033, -0.02, 0.0535), (-14, -18, 0), 0.0105)]:
        mushroom_cap('shroom_glow', at, turn, size)
    for x, y, turn in [(0.008, 0.034, 20), (0.014, -0.004, 250)]:
        leaf((x, y, 0.053), (0, 0, turn), 0.015, 0.0045, 0.05)


def pirate_skewer():
    stick(0.34, 0.0045)
    z = 0.142
    for kind, size in [('meat', 0.021), ('cap', 0.0235), ('meat', 0.0225), ('cap', 0.022), ('meat', 0.0195)]:
        if kind == 'meat':
            meat_cube((rng.uniform(-0.002, 0.002), rng.uniform(-0.002, 0.002), z + size * 0.82), (rng.uniform(-7, 7), rng.uniform(-7, 7), rng.uniform(0, 90)), (size * 1.12, size, size * 0.86))
            z += size * 1.72
        else:
            mushroom_cap('mushroom', (0, 0, z + size * 0.42), (rng.uniform(-8, 8), rng.uniform(-8, 8), rng.uniform(0, 360)), size)
            z += size * 0.92


def rat_tail_skewer():
    stick(0.34, 0.0045)
    for n in range(3):
        angle = math.tau * n / 3 + 0.4
        way, side = Vector((math.cos(angle), math.sin(angle), 0)), Vector((-math.sin(angle), math.cos(angle), 0))
        path, radii = [], []
        steps = 46
        for i in range(steps):
            t = i / (steps - 1)
            swing = math.sin(t * math.pi * 4.0) * (0.031 - 0.008 * t)
            curl = max(0, t - 0.86) / 0.14
            path.append(way * swing + side * (0.0055 * math.cos(t * math.pi * 4.0) + 0.016 * curl ** 1.5) + Vector((0, 0, 0.142 + 0.016 * n + 0.125 * t + 0.012 * math.sin(curl * 2.4))))
            radii.append((0.0068 * (1 - t) ** 0.75 + 0.0012) * (1.06 if i % 2 else 0.95))
        tube('tail', path, radii, 7, mask=lambda i, count: 0.85 if i < 2 or i > count - 5 else (0.42 if i % 6 == 0 else 0.1))


def berry_pie():
    flutes = 15

    def crimp(r, z, a, i):
        lift = (0.5 + 0.5 * math.cos(a * flutes)) if 2 <= i <= 6 else 0
        return r * (1 + 0.035 * lift * (1 if i < 6 else 0.4)) + 0.0006 * bump((math.cos(a), math.sin(a), i), 2.5, 4), z + 0.0016 * lift * (1 if i > 2 else 0)

    lathe('crust', [(0.001, 0.0), (0.036, 0.0), (0.044, 0.004), (0.051, 0.018), (0.0565, 0.0265), (0.0545, 0.031), (0.0485, 0.0305), (0.0455, 0.025)], 60, wave=crimp,
          mask=lambda i, a: {0: 0.5, 1: 0.5, 4: 0.55, 5: 0.35}.get(i, 0.06) + 0.25 * bump((math.cos(a), math.sin(a), i), 2, 7), tone=1)
    lathe('sauce', [(0.047, 0.0262), (0.032, 0.0275), (0.015, 0.0285), (0.0005, 0.0285)], 26, wave=lambda r, z, a, i: (r, z + 0.001 * bump((r * math.cos(a), r * math.sin(a), 0), 90, 3)),
          mask=lambda i, a: 0.4, tone=1.2)
    berry((0, 0, 0.0345), 0.0088)
    for count, r, z, size, shift in ((6, 0.0178, 0.0335, 0.0086, 0), (11, 0.0355, 0.0318, 0.0084, 0.2)):
        for k in range(count):
            a = math.tau * k / count + shift
            berry((math.cos(a) * r, math.sin(a) * r, z + rng.uniform(-0.0008, 0.0008)), size * rng.uniform(0.94, 1.06))
    for x, y in spread(17, 0.04, 0.0095):
        flake((x, y, 0.0422 - 1.2 * (x * x + y * y)), (rng.uniform(-15, 15), rng.uniform(-15, 15), rng.uniform(0, 360)), rng.uniform(0.009, 0.014))
    for turn in (35, 150):
        leaf((0.0, 0.0, 0.0435), (0, -4, turn), 0.017, 0.0055)


def berry_coconut():
    def rough(r, z, a, i):
        return r * (1 + 0.03 * bump((math.cos(a), math.sin(a), z * 20), 2.5, 2)) + 0.0007 * math.sin(a * 23 + z * 200), z + (0.0016 * bump((math.cos(a), math.sin(a), 0), 4, 6) if i > 7 else 0)

    def rim(r, z, a, i):
        return r * (1 + 0.03 * bump((math.cos(a), math.sin(a), z * 20), 2.5, 2)), z + 0.0016 * bump((math.cos(a), math.sin(a), 0), 4, 6) * (1 if i < 3 else 0)

    lathe('husk', [(0.001, 0.0), (0.018, 0.0015), (0.034, 0.008), (0.047, 0.018), (0.0565, 0.031), (0.0615, 0.045), (0.063, 0.057), (0.0625, 0.066), (0.0605, 0.0705), (0.0565, 0.071)], 40,
          wave=rough, mask=lambda i, a: 0.75 if i >= 8 else 0.12, tone=1.1)
    lathe('flake', [(0.0568, 0.0708), (0.053, 0.0722), (0.0485, 0.0705), (0.0465, 0.062), (0.045, 0.054)], 40, wave=rim, mask=lambda i, a: 0.25 if i == 0 else 0, tone=1)
    lathe('milk', [(0.0475, 0.0605), (0.032, 0.0598), (0.016, 0.0596), (0.0005, 0.0596)], 30, wave=lambda r, z, a, i: (r, z + 0.0006 * bump((r * math.cos(a), r * math.sin(a), 0), 90, 3)),
          mask=lambda i, a: 0.3 + 0.4 * bump((math.cos(a), math.sin(a), i), 2, 1), tone=1)
    for x, y in [(-0.017, 0.012), (-0.006, 0.0225), (0.0025, 0.007), (0.021, 0.013), (0.013, -0.015), (-0.012, -0.019), (-0.029, -0.008), (0.032, -0.009)]:
        berry((x, y, 0.0615), rng.uniform(0.0082, 0.0096))
    for turn in (200, 320, 80):
        leaf((0.004, -0.004, 0.069), (0, -2, turn), 0.019, 0.006)


DISHES = {f.__name__: f for f in (meat_stew, fish_soup, berry_meat, scrambled_eggs, glow_soup, pirate_skewer, rat_tail_skewer, berry_pie, berry_coconut)}


def bake(image, kind):
    bpy.ops.object.bake(type=kind, margin=12, use_clear=True)
    pixels = np.empty(SIZE * SIZE * 4, np.float32)
    image.pixels.foreach_get(pixels)
    return pixels.reshape(SIZE, SIZE, 4).copy()


def finish(key):
    scene = bpy.context.scene
    bpy.ops.object.select_all(action='DESELECT')
    for obj in parts:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    mesh = obj.data
    old = [layer.name for layer in mesh.uv_layers]
    fresh = mesh.uv_layers.new(name='food')
    mesh.uv_layers.active = fresh
    fresh.active_render = True
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.004)
    bpy.ops.object.mode_set(mode='OBJECT')

    image = bpy.data.images.new(f'{key}_color', SIZE, SIZE, float_buffer=True)
    for mat in mesh.materials:
        node = mat.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = image
        mat.node_tree.nodes.active = node
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 1
    color = bake(image, 'EMIT')
    scene.cycles.samples = 48
    world = bpy.data.worlds.new('world')
    world.light_settings.distance = 0.03
    scene.world = world
    shade = bake(image, 'AO')[..., :1]
    rgb = np.clip(color[..., :3] * (1 - AO_SHARE + AO_SHARE * shade), 0, 1)
    encoded = np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * np.maximum(rgb, 1e-6) ** (1 / 2.4) - 0.055)
    final = bpy.data.images.new(key, SIZE, SIZE)
    final.pixels.foreach_set(np.dstack([encoded, np.ones((SIZE, SIZE))]).astype(np.float32).ravel())
    final.update()
    final.pack()

    kinds = [LOOKS[m.name][4] if m.name in LOOKS else MATTE for m in mesh.materials]
    used = sorted(set(kinds))
    slots = [used.index(kinds[p.material_index]) for p in mesh.polygons]
    mesh.materials.clear()
    for kind in used:
        mat = bpy.data.materials.new(f'{key}_{kind}')
        mat.use_nodes = True
        tree = mat.node_tree
        shader = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
        shader.inputs['Roughness'].default_value = ROUGHNESS[kind]
        shader.inputs['Metallic'].default_value = 0
        node = tree.nodes.new('ShaderNodeTexImage')
        node.image = final
        tree.links.new(node.outputs['Color'], shader.inputs['Base Color'])
        if kind == GLOW:
            tree.links.new(node.outputs['Color'], shader.inputs['Emission Color'])
            shader.inputs['Emission Strength'].default_value = 0.55
        mesh.materials.append(mat)
    for face, slot in zip(mesh.polygons, slots):
        face.material_index = slot
    for name in old:
        if name != 'food':
            mesh.uv_layers.remove(mesh.uv_layers[name])
    while mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes[0])
    obj.name = mesh.name = key
    folder = f'{OUT}/{key}'
    os.makedirs(folder, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f'{folder}/{key}.glb', export_format='GLB', export_yup=True, use_selection=True,
                              export_image_format='WEBP', export_image_quality=82)
    mesh.calc_loop_triangles()
    print('HOTOVO', key, len(mesh.loop_triangles), 'trojúhelníků,', os.path.getsize(f'{folder}/{key}.glb') // 1024, 'kB')


for dish in args.get('only') or DISHES:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    parts.clear()
    rng.seed(dish)
    DISHES[dish]()
    finish(dish)
