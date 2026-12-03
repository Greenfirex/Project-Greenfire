# Připraví chýši z Meshy v Blenderu: smaže vodorovnou podlahu uvnitř, rozřízne model ve výšce cut (podíl výšky)
# na spodek hut_lower a vršek hut_upper, oba zjednoduší a uloží jako glb:
# blender --background --factory-startup --python tools/bl_hut.py -- '{"src": ..., "out": ..., "ratio": 0.3, "cut": 0.27, "floorHeight": 0.05, "floorReach": 0.6}'
import bpy, bmesh, sys, json
from mathutils import Vector

args = json.loads(sys.argv[sys.argv.index('--') + 1])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=args['src'])
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1:
    bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

bm = bmesh.new()
bm.from_mesh(obj.data)
xs = [v.co.x for v in bm.verts]
ys = [v.co.y for v in bm.verts]
zs = [v.co.z for v in bm.verts]
lo, hi = min(zs), max(zs)
height = hi - lo
cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
half = max(max(xs) - min(xs), max(ys) - min(ys)) / 2
floor = []
for face in bm.faces:
    c = face.calc_center_median()
    if c.z < lo + args['floorHeight'] * height and abs(face.normal.z) > 0.7 and Vector((c.x - cx, c.y - cy)).length < args['floorReach'] * half:
        floor.append(face)
bmesh.ops.delete(bm, geom=floor, context='FACES')
print('FLOOR_FACES', len(floor))
cut = lo + args['cut'] * height
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, cut), plane_no=(0, 0, 1))
bm.to_mesh(obj.data)
bm.free()

for vert in obj.data.vertices:
    vert.select = False
for edge in obj.data.edges:
    edge.select = False
for poly in obj.data.polygons:
    poly.select = poly.center.z > cut
    if poly.select:
        for index in poly.vertices:
            obj.data.vertices[index].select = True
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.separate(type='SELECTED')
bpy.ops.object.mode_set(mode='OBJECT')
parts = [o for o in bpy.data.objects if o.type == 'MESH']
for o in parts:
    o.name = 'hut_lower' if o == obj else 'hut_upper'
    o.data.name = o.name
    mod = o.modifiers.new('dec', 'DECIMATE')
    mod.ratio = args['ratio']
    mod.use_collapse_triangulate = True
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=mod.name)
    print('TRIS', o.name, sum(len(p.vertices) - 2 for p in o.data.polygons))
bpy.ops.export_scene.gltf(filepath=args['out'], export_format='GLB')
