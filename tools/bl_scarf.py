# Vyrobí červený šátek starého piráta (props/scarf/scarf.glb) a kostru v majáku se stejným, vybledlým šátkem
# a roztrhanou košilí (props/skeleton/skeleton_captain.glb). Šátek pirátovi připevní tools/prepareCreatures.mjs.
# blender --background --factory-startup --python tools/bl_scarf.py -- <kořen projektu>
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

ROOT = sys.argv[sys.argv.index('--') + 1]
PROPS = f'{ROOT}/public/assets/props'


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def cloth(name, base, dots, size=256):
    rng = np.random.default_rng(7)
    ys, xs = np.mgrid[0:size, 0:size]
    coarse = rng.random((9, 9))
    gy, gx = ys / size * 8, xs / size * 8
    iy, ix = gy.astype(int), gx.astype(int)
    fy, fx = gy - iy, gx - ix
    blot = (coarse[iy, ix] * (1 - fx) + coarse[iy, ix + 1] * fx) * (1 - fy) + (coarse[iy + 1, ix] * (1 - fx) + coarse[iy + 1, ix + 1] * fx) * fy
    weave = 0.95 + 0.05 * np.sin(xs * math.pi) * np.sin(ys * math.pi) + (rng.random((size, size)) - 0.5) * 0.07
    image = np.ones((size, size, 4), dtype=np.float32)
    image[..., :3] = np.array(base) * (0.72 + 0.45 * blot)[..., None] * weave[..., None]
    if dots:
        step = 32
        row = ys // step
        near = np.hypot((xs + (row % 2) * step / 2) % step - step / 2, ys % step - step / 2)
        image[near < 4.2, :3] = np.array(dots) * (0.8 + 0.3 * blot[near < 4.2])[:, None]
    picture = bpy.data.images.new(name, size, size)
    picture.pixels = np.clip(image, 0, 1).ravel()
    picture.pack()
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    material.use_backface_culling = False
    nodes = material.node_tree.nodes
    shader = nodes['Principled BSDF']
    shader.inputs['Roughness'].default_value = 0.95
    texture = nodes.new('ShaderNodeTexImage')
    texture.image = picture
    material.node_tree.links.new(texture.outputs['Color'], shader.inputs['Base Color'])
    return material


def grid(name, rows, material, closed=False):
    verts = [tuple(p) for row in rows for p, _ in row]
    uvs = [uv for row in rows for _, uv in row]
    wide = len(rows[0])
    faces = []
    for i in range(len(rows) - 1):
        for j in range(wide - 1):
            faces.append((i * wide + j, i * wide + j + 1, (i + 1) * wide + j + 1, (i + 1) * wide + j))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    layer = mesh.uv_layers.new()
    for loop in mesh.loops:
        layer.data[loop.index].uv = uvs[loop.vertex_index]
    for face in mesh.polygons:
        face.use_smooth = True
    mesh.materials.append(material)
    item = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(item)
    return item


def scarf(material, center, half, back_rise, tube, knot_drop, tails, outside=None):
    parts = []
    around, across = 72, 14
    rows = []
    for i in range(around + 1):
        a = i / around * math.tau
        out = Vector((math.sin(a), -math.cos(a), 0))
        middle = center + Vector((out.x * half[0], out.y * half[1], back_rise * (0.5 - 0.5 * math.cos(a))))
        middle.z += 0.006 * math.sin(a * 3 + 0.7)
        pinch = 0.62 + 0.38 * min(1, abs(math.sin(a / 2)) * 3)
        row = []
        for j in range(across + 1):
            b = j / across * math.tau
            fold = 1 + 0.16 * math.sin(b * 4 + a * 2.2) + 0.1 * noise.noise(Vector((math.sin(a) * 4, math.cos(a) * 4, b * 1.3 if j < across else 0)))
            point = middle + out * (math.cos(b) * tube[0] * fold) + Vector((0, 0, math.sin(b) * tube[1] * pinch * fold))
            row.append((point, (i / around * 5, j / across)))
        row[-1] = (row[0][0], row[-1][1])
        rows.append(row)
    parts.append(grid('scarf_ring', rows, material))

    front = center + Vector((0, -half[1] - tube[0] * 0.7, -0.004))
    rows = []
    for i in range(9):
        a = i / 8 * math.pi
        rows.append([(front + Vector((math.sin(a) * math.cos(b) * tube[1] * 0.75, math.sin(a) * math.sin(b) * tube[1] * 0.62, math.cos(a) * tube[1] * 0.9)) * (1 + 0.08 * math.sin(b * 3 + a * 2)), (j / 12, i / 8 * 0.5)) for j, b in ((j, j / 12 * math.tau) for j in range(13))])
    parts.append(grid('scarf_knot', rows, material))

    for side, length, spread in tails:
        rows = []
        for i in range(13):
            t = i / 12
            wide = 0.012 + 0.034 * math.sin(min(1, t * 1.25) * math.pi * 0.55) * (1 - 0.55 * max(0, t - 0.6) / 0.4)
            middle = front + Vector((side * (0.008 + spread * t), -0.004 - 0.008 * math.sin(t * 5), -knot_drop - length * t))
            row = []
            for j in range(7):
                u = j / 6 * 2 - 1
                point = middle + Vector((u * wide, -0.007 * math.cos(u * 4.5) - 0.004 * math.sin(t * 7 + u * 2), -0.012 * abs(u) * t))
                if outside:
                    hit = outside.ray_cast(Vector((point.x, front.y - 0.4, point.z)), Vector((0, 1, 0)))
                    if hit[0]:
                        point.y = min(point.y, hit[0].y - 0.006)
                row.append((point, (j / 6 * 0.6, t * 1.4)))
            rows.append(row)
        parts.append(grid(f'scarf_tail_{side}', rows, material))
    return parts


def join(parts, name):
    bpy.ops.object.select_all(action='DESELECT')
    for item in parts:
        item.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    parts[0].name = name
    return parts[0]


def surface(meshes):
    verts, faces = [], []
    for item in meshes:
        base = len(verts)
        verts += [item.matrix_world @ v.co for v in item.data.vertices]
        faces += [[base + i for i in face.vertices] for face in item.data.polygons]
    return verts, BVHTree.FromPolygons(verts, faces)


def rest():
    for item in bpy.data.objects:
        if item.animation_data:
            item.animation_data_clear()
        if item.type == 'ARMATURE':
            item.data.pose_position = 'REST'
    bpy.context.view_layer.update()


def export(path):
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_image_format='WEBP', use_selection=True, export_yup=True, export_animations=False)


def make_pirate_scarf():
    fresh()
    bpy.ops.import_scene.gltf(filepath=f'{ROOT}/public/assets/creatures/pirate_hermit/pirate_hermit.glb')
    rest()
    body = [item for item in bpy.data.objects if item.type == 'MESH' and len(item.data.vertices) > 2000]
    _, tree = surface(body)
    red = cloth('scarfMat', (0.62, 0.045, 0.035), (0.8, 0.62, 0.45))
    parts = scarf(red, Vector((0, 0.018, 1.532)), (0.079, 0.079), 0.062, (0.015, 0.027), 0.012, [(-1, 0.105, 0.026), (1, 0.125, 0.03)], tree)
    item = join(parts, 'scarf')
    bpy.ops.object.select_all(action='DESELECT')
    item.select_set(True)
    export(f'{PROPS}/scarf/scarf.glb')


def make_captain_skeleton():
    fresh()
    bpy.ops.import_scene.gltf(filepath=f'{PROPS}/skeleton/skeleton.glb')
    bones = [item for item in bpy.data.objects if item.type == 'MESH']
    verts, _ = surface(bones)
    faded = cloth('scarfFadedMat', (0.5, 0.13, 0.1), (0.6, 0.48, 0.37))
    linen = cloth('shirtMat', (0.66, 0.6, 0.49), None)
    top, bottom, turns, levels = 0.155, -0.27, 120, 56
    torso = [v for v in verts if v.y > 0.12 and bottom - 0.05 < v.z < top + 0.03 and abs(v.x) < 0.17]
    radii = np.zeros((levels + 1, turns))
    centers = []
    for i in range(levels + 1):
        z = top + (bottom - top) * i / levels
        ring = [v for v in torso if abs(v.z - z) < 0.035]
        middle = Vector((sum(v.x for v in ring) / len(ring), (min(v.y for v in ring) + max(v.y for v in ring)) / 2, z))
        centers.append(middle)
        for j in range(turns):
            a = j / turns * math.tau
            out = Vector((math.sin(a), -math.cos(a), 0))
            radii[i, j] = max((v - middle).dot(out) for v in ring)
    for _ in range(4):
        radii = (radii * 2 + np.roll(radii, 1, 1) + np.roll(radii, -1, 1)) / 4
        padded = np.pad(radii, ((1, 1), (0, 0)), 'edge')
        radii = (padded[:-2] + 2 * padded[1:-1] + padded[2:]) / 4
    depth = [c.y for c in centers]
    for _ in range(4):
        depth = [(depth[max(0, i - 1)] + 2 * depth[i] + depth[min(levels, i + 1)]) / 4 for i in range(levels + 1)]
    for i, c in enumerate(centers):
        c.x, c.y = 0, depth[i]
    rows = []
    gap = 0.46
    for i in range(-6, levels + 1):
        row = []
        for j in range(turns + 1):
            a = gap + (math.tau - 2 * gap) * j / turns
            k = a / math.tau * turns
            low = max(0, i)
            r = radii[low, int(k) % turns] * (1 - k % 1) + radii[low, (int(k) + 1) % turns] * (k % 1)
            out = Vector((math.sin(a), -math.cos(a), 0))
            r += 0.012 + 0.008 * math.sin(a * 9 + i * 0.16) + 0.012 * noise.noise(Vector((math.sin(a) * 3, math.cos(a) * 3, i * 0.12)))
            point = centers[low] + out * r * (1 + min(0, i) * 0.085)
            point.z -= min(0, i) * 0.007
            row.append((point, (j / turns * 3, i / levels * 2)))
        rows.append(row)
    shirt = grid('shirt', rows, linen)
    edit = bmesh.new()
    edit.from_mesh(shirt.data)
    lost = []
    for face in edit.faces:
        c = face.calc_center_median()
        a = math.atan2(c.x, -(c.y - 0.5))
        torn = -0.18 + 0.07 * noise.noise(Vector((math.sin(a) * 5, math.cos(a) * 5, 3))) + 0.035 * noise.noise(Vector((math.sin(a) * 16, math.cos(a) * 16, 8)))
        arm = min((Vector((side * 0.165, 0.53, 0.08)) - c).length for side in (-1, 1))
        hole = min((Vector(at) - c).length for at in ((0.1, 0.4, -0.06), (-0.12, 0.42, 0.02), (0.05, 0.62, -0.05)))
        if c.z < torn or arm < 0.062 + 0.012 * noise.noise(c * 40) or hole < 0.032 + 0.014 * noise.noise(c * 45):
            lost.append(face)
    bmesh.ops.delete(edit, geom=lost, context='FACES')
    edit.to_mesh(shirt.data)
    edit.free()
    _, tree = surface(bones + [shirt])
    parts = scarf(faded, Vector((0.005, 0.505, 0.158)), (0.078, 0.074), 0.05, (0.015, 0.025), 0.012, [(-1, 0.1, 0.026), (1, 0.13, 0.03)], tree)
    join(parts, 'scarf')
    bpy.ops.object.select_all(action='SELECT')
    export(f'{PROPS}/skeleton/skeleton_captain.glb')


os.makedirs(f'{PROPS}/scarf', exist_ok=True)
make_pirate_scarf()
make_captain_skeleton()
