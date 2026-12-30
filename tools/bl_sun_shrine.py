# Převede kusy ruin ze Zlomeného kruhu z pracovních scén v _sources na modely do hry: sloučí dílky, zjednoduší je a zapeče barvy se stíny do jedné textury.
# Velký zlomený prstenec a jeho spadlý kus staví skript sám ze stejných materiálů.
# Spuštění z rootu: blender --background --factory-startup --python tools/bl_sun_shrine.py -- <složka> [jména kusů]
# Rozměry zůstávají v metrech a zem je na nule. Co má ve hře zářit (oči, uhlíky), dostane vlastní materiál „glow“.
import bmesh
import bpy
import math
import os
import random
import sys
import numpy as np
from mathutils import Matrix

ARGS = sys.argv[sys.argv.index('--') + 1:]
OUT, ONLY = os.path.abspath(ARGS[0]), ARGS[1:]
os.makedirs(OUT, exist_ok=True)

RUINS, RELICS = '_sources/ruin_study/ruins.blend', '_sources/relic_study/relics.blend'
PIECES = {
    'altar': dict(file=RUINS, group='01', triangles=4000, size=1024),
    'keeper': dict(file=RUINS, group='02', triangles=5500, size=1024, eyes=True),
    'fire_bowl': dict(file=RUINS, group='03', triangles=3500, size=1024),
    'pedestal': dict(file=RUINS, group='04', triangles=3000, size=512),
    'pillar': dict(file=RUINS, group='05', triangles=3200, size=1024),
    'pillar_fallen': dict(file=RUINS, group='05', triangles=2600, size=512, fallen=True),
    'stele': dict(file=RUINS, group='06', triangles=3200, size=1024),
    'jar': dict(file=RELICS, group='01', triangles=2000, size=512),
    'herbs': dict(file=RELICS, group='02', triangles=3000, size=512),
    'candles': dict(file=RELICS, group='03', triangles=1800, size=512),
    'ring': dict(file=RUINS, shape='ring', triangles=9000, size=2048),
    'ring_chunk': dict(file=RUINS, shape='chunk', triangles=1200, size=512),
}
GLOWS = {'eyes': (0.1, 0.85, 0.68), 'Embers': (1.0, 0.2, 0.02), 'Flame': (1.0, 0.5, 0.12), 'Runes': (0.1, 1.0, 0.55)}
RING = dict(inner=6.75, outer=9, depth=0.95, middle=9.2, wedges=18, missing=(1, 2), turn=5)


def triangles(obj):
    return sum(len(face.vertices) - 2 for face in obj.data.polygons)


def choose(*objects):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def glow(name):
    material = bpy.data.materials.new('glow')
    material.use_nodes = True
    shader = next(n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    color = (*GLOWS[name], 1)
    shader.inputs['Base Color'].default_value = tuple(v * 0.25 for v in color[:3]) + (1,)
    shader.inputs['Emission Color'].default_value = color
    shader.inputs['Emission Strength'].default_value = 1
    shader.inputs['Roughness'].default_value = 0.7
    return material


def solid(name, corners, material, bevel=0.0):
    mesh = bpy.data.meshes.new(name)
    shape = bmesh.new()
    front = [shape.verts.new(c[0]) for c in corners]
    back = [shape.verts.new(c[1]) for c in corners]
    shape.faces.new(front)
    shape.faces.new(back[::-1])
    for i in range(len(corners)):
        j = (i + 1) % len(corners)
        shape.faces.new((front[j], front[i], back[i], back[j]))
    bmesh.ops.recalc_face_normals(shape, faces=shape.faces)
    if bevel:
        bmesh.ops.bevel(shape, geom=shape.edges[:], offset=bevel, segments=1, affect='EDGES')
    shape.to_mesh(mesh)
    shape.free()
    mesh.materials.append(material)
    return bpy.data.objects.new(name, mesh)


def block(middle, size, material, bevel=0.0, spin=0.0):
    x, y, z = middle
    w, d, h = (v / 2 for v in size)
    flat = [(-w, -h), (w, -h), (w, h), (-w, h)]
    turned = [(a * math.cos(spin) - b * math.sin(spin), a * math.sin(spin) + b * math.cos(spin)) for a, b in flat]
    return solid('Block', [((x + a, y - d, z + b), (x + a, y + d, z + b)) for a, b in turned], material, bevel)


def wedge(start, end, inner, outer, depth, material, bevel=0.0, skew=0.0):
    turns = [math.radians(start + (end - start) * i / 4) for i in range(5)]
    line = [(outer, t) for t in turns] + [(inner, t) for t in reversed(turns)]
    points = [(r * math.cos(t), RING['middle'] + r * math.sin(t)) for r, t in line]
    return solid('Wedge', [((x, skew - depth, z), (x, skew + depth, z)) for x, z in points], material, bevel)


def ring_wedge(index, rng):
    kinds = bpy.data.materials
    step = 360 / RING['wedges']
    start = index * step + RING['turn']
    inner, outer, depth = RING['inner'], RING['outer'] + rng.uniform(-0.1, 0.1), RING['depth'] + rng.uniform(-0.05, 0.05)
    parts = [wedge(start + 0.35, start + step - 0.35, inner, outer, depth, kinds['Limestone' if index % 2 else 'Weathered granite'], 0.09)]
    parts.append(wedge(start + 1.4, start + step - 1.4, inner + 0.62, outer - 0.62, depth + 0.03, kinds['Basalt']))
    parts.append(wedge(start + 0.7, start + step - 0.7, inner + 0.24, inner + 0.4, depth + 0.05, kinds['Ancient bronze']))
    turn = math.radians(start + step / 2)
    middle = (inner + outer) / 2
    at = (middle * math.cos(turn), 0, RING['middle'] + middle * math.sin(turn))
    parts.append(block(at, (0.86, 2 * depth + 0.12, 0.86), kinds['Ancient bronze'], 0, turn + math.pi / 4))
    parts.append(block(at, (0.62, 2 * depth + 0.18, 0.62), kinds['Runes'], 0, turn + math.pi / 4))
    for side in (-1, 1):
        beside = turn + side * math.radians(step * 0.31)
        spot = (middle * math.cos(beside), 0, RING['middle'] + middle * math.sin(beside))
        parts.append(block(spot, (0.34, 2 * depth + 0.12, 0.34), kinds['Verdigris'], 0, beside + math.pi / 4))
    return parts


def build(shape):
    kinds = bpy.data.materials
    kinds['Embers'].copy().name = 'Runes'
    rng = random.Random(7)
    if shape == 'chunk':
        parts = ring_wedge(4, rng)
        for part in parts:
            part.data.transform(Matrix.Rotation(math.radians(80), 4, 'X') @ Matrix.Translation((0, 0, -RING['middle'] - 7.9)))
        low = min(v.co.z for v in parts[0].data.vertices)
        for part in parts:
            part.data.transform(Matrix.Translation((0, 0, -low - 0.25)))
        return parts
    parts = []
    for index in range(RING['wedges']):
        if index not in RING['missing']:
            parts += ring_wedge(index, rng)
    for side in (-1, 1):
        parts.append(block((side * 3.35, 0, 0.35), (4.9, 4.1, 0.9), kinds['Basalt'], 0.12))
        parts.append(block((side * 3.2, 0, 1.5), (4.3, 3.4, 1.7), kinds['Limestone'], 0.12))
        parts.append(block((side * 3.2, 0, 2.5), (4.7, 3.8, 0.45), kinds['Weathered granite'], 0.1))
        for face in (-1, 1):
            parts.append(block((side * 3.2, face * 1.7, 1.55), (3.3, 0.08, 0.9), kinds['Basalt']))
            for i in (-1, 0, 1):
                parts.append(block((side * 3.2 + i * 1.0, face * 1.74, 1.55), (0.42, 0.1, 0.42), kinds['Ancient bronze' if i else 'Verdigris'], 0, math.pi / 4))
    parts.append(block((0, 0, 1.25), (1.9, 2.4, 2.9), kinds['Basalt'], 0.08))
    parts.append(block((0, 0, 1.45), (0.9, 2.6, 2.2), kinds['Runes']))
    return parts


def gather(piece):
    if piece.get('shape'):
        parts = build(piece['shape'])
        return join(parts)

    group = next(c for c in bpy.data.collections if c.name.startswith(piece['group']))
    root = next(o for o in group.objects if o.type == 'EMPTY')
    home = root.matrix_world.inverted()
    graph = bpy.context.evaluated_depsgraph_get()
    parts = []
    for source in [o for o in group.objects if o.type == 'MESH']:
        for tool in source.modifiers:
            if tool.type == 'BEVEL':
                tool.segments = 1
    graph.update()
    for source in [o for o in group.objects if o.type == 'MESH']:
        mesh = bpy.data.meshes.new_from_object(source.evaluated_get(graph))
        mesh.transform(home @ source.matrix_world)
        low = min(v.co.z for v in mesh.vertices)
        if piece.get('fallen') and (low < 0.19 or source.name.startswith(('Lichen', 'Leaf', 'Frond'))):
            continue
        middle = sum(v.co.z for v in mesh.vertices) / len(mesh.vertices)
        if piece.get('eyes') and mesh.materials[0].name == 'Verdigris' and abs(middle - 1.121) < 0.01:
            mesh.materials[0] = bpy.data.materials.get('eyeglow') or bpy.data.materials['Embers'].copy()
            mesh.materials[0].name = 'eyeglow'
        parts.append(bpy.data.objects.new(source.name, mesh))
    return join(parts)


def join(parts):
    for part in parts:
        bpy.context.scene.collection.objects.link(part)
    for other in [o for o in bpy.data.objects if o not in parts]:
        bpy.data.objects.remove(other)
    choose(*parts)
    bpy.ops.object.join()
    return bpy.context.view_layer.objects.active


def prepare(obj, piece):
    if piece.get('fallen'):
        obj.data.transform(Matrix.Rotation(math.radians(90), 4, 'X'))
        low = min(v.co.z for v in obj.data.vertices)
        along = [v.co.y for v in obj.data.vertices]
        obj.data.transform(Matrix.Translation((0, -(min(along) + max(along)) / 2, -low - 0.07)))
    count = triangles(obj)
    if count > piece['triangles']:
        tool = obj.modifiers.new('fewer', 'DECIMATE')
        tool.ratio = piece['triangles'] / count
        bpy.ops.object.modifier_apply(modifier='fewer')
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
    for layer in list(obj.data.uv_layers):
        obj.data.uv_layers.remove(layer)
    obj.data.uv_layers.new(name='UVMap')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.003)
    bpy.ops.object.mode_set(mode='OBJECT')
    return count


def bake(obj, kind, size):
    image = bpy.data.images.new(kind, size, size, float_buffer=True)
    image.colorspace_settings.name = 'Non-Color'
    for slot in obj.material_slots:
        nodes = slot.material.node_tree.nodes
        spot = nodes.new('ShaderNodeTexImage')
        spot.image = image
        nodes.active = spot
    bpy.ops.object.bake(type=kind, margin=4, use_clear=True)
    data = np.empty(size * size * 4, np.float32)
    image.pixels.foreach_get(data)
    return data.reshape(size, size, 4)[..., :3]


def plain(obj):
    for slot in obj.material_slots:
        nodes, links = slot.material.node_tree.nodes, slot.material.node_tree.links
        shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
        light = nodes.new('ShaderNodeEmission')
        source = shader.inputs['Base Color']
        if source.links:
            links.new(source.links[0].from_socket, light.inputs['Color'])
        else:
            light.inputs['Color'].default_value = source.default_value
        out = next(n for n in nodes if n.type == 'OUTPUT_MATERIAL')
        links.new(light.outputs[0], out.inputs['Surface'])


def dress(obj, name, piece):
    shade = bake(obj, 'AO', piece['size'])
    plain(obj)
    color = np.clip(bake(obj, 'EMIT', piece['size']), 0, 1)
    color = color * (0.4 + 0.6 * np.clip(shade, 0, 1))
    color = np.where(color <= 0.0031308, color * 12.92, 1.055 * np.power(np.maximum(color, 1e-6), 1 / 2.4) - 0.055)
    size = piece['size']
    image = bpy.data.images.new(name, size, size)
    image.pixels = np.concatenate([np.clip(color, 0, 1), np.ones((size, size, 1))], -1).astype(np.float32).ravel()
    image.pack()
    surface = bpy.data.materials.new(name)
    surface.use_nodes = True
    nodes = surface.node_tree.nodes
    shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Roughness'].default_value = 0.85
    picture = nodes.new('ShaderNodeTexImage')
    picture.image = image
    surface.node_tree.links.new(picture.outputs[0], shader.inputs['Base Color'])
    kinds = {'eyeglow': 'eyes', 'Embers': 'Embers', 'Flame': 'Flame', 'Runes': 'Runes'}
    names = [slot.material.name.split('.')[0] for slot in obj.material_slots]
    lit = [kinds.get(key) for key in names]
    shining = np.array([1 if lit[face.material_index] else 0 for face in obj.data.polygons], np.int32)
    first = next((key for key in lit if key), None)
    obj.data.materials.clear()
    obj.data.materials.append(surface)
    if first:
        obj.data.materials.append(glow(first))
    obj.data.polygons.foreach_set('material_index', shining)


def photograph(obj, name):
    scene = bpy.context.scene
    scene.render.resolution_x = scene.render.resolution_y = 460
    scene.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new('sky')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.6, 0.68, 0.78, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.6
    scene.world = world
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 2.4
    sun.rotation_euler = (math.radians(40), 0, math.radians(-35))
    scene.collection.objects.link(sun)
    camera = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = max(obj.dimensions) * 1.45
    camera.location = (3, -8, 6 + obj.dimensions.z / 2)
    camera.rotation_euler = (math.radians(55), 0, math.radians(20.5))
    scene.collection.objects.link(camera)
    scene.camera = camera
    scene.render.filepath = os.path.join(OUT, f'{name}.png')
    bpy.ops.render.render(write_still=True)


for name, piece in PIECES.items():
    if ONLY and name not in ONLY:
        continue
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(piece['file']))
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24
    model = gather(piece)
    before = prepare(model, piece)
    dress(model, name, piece)
    model.name = model.data.name = name
    choose(model)
    print('MODEL', name, before, '->', triangles(model), 'rozměr', [round(v, 2) for v in model.dimensions])
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f'{name}.glb'), use_selection=True, export_format='GLB', export_yup=True,
                              export_image_format='WEBP', export_image_quality=85)
    photograph(model, name)
