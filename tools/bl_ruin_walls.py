# Zjednoduší díly zdí ruin z Meshy a z vybraných složí i krátkou verzi (oba konce dílu přisunuté k sobě).
# blender --background --factory-startup --python tools/bl_ruin_walls.py -- '{"out": "...glb", "tris": 1300, "walls": [{"key": ..., "src": ..., "short": true}]}'
import bpy, bmesh, sys, json

SHORT_KEEP = 0.27
SHORT_OVERLAP = 0.02

args = json.loads(sys.argv[sys.argv.index('--') + 1])
bpy.ops.wm.read_factory_settings(use_empty=True)


def triangles(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


def half(obj, side, width):
    mesh = obj.data.copy()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    cut = side * width * (0.5 - SHORT_KEEP)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(cut, 0, 0), plane_no=(-side, 0, 0), clear_outer=True)
    bmesh.ops.translate(bm, verts=bm.verts[:], vec=(-cut - side * width * SHORT_OVERLAP, 0, 0))
    bm.to_mesh(mesh)
    bm.free()
    part = bpy.data.objects.new('part', mesh)
    bpy.context.collection.objects.link(part)
    return part


for wall in args['walls']:
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=wall['src'])
    added = [o for o in bpy.data.objects if o not in before]
    obj = [o for o in added if o.type == 'MESH'][0]
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    obj.name = wall['key']
    if obj.data.has_custom_normals:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=0.0002)
    bpy.ops.object.mode_set(mode='OBJECT')
    mod = obj.modifiers.new('dec', 'DECIMATE')
    mod.ratio = min(1, args['tris'] / triangles(obj))
    mod.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.ops.object.shade_smooth()
    obj.data.materials[0].name = wall['key']
    print('WALL', obj.name, triangles(obj))
    if wall.get('short'):
        width = obj.dimensions.x
        parts = [half(obj, side, width) for side in (-1, 1)]
        bpy.ops.object.select_all(action='DESELECT')
        for part in parts:
            part.select_set(True)
        bpy.context.view_layer.objects.active = parts[0]
        bpy.ops.object.join()
        parts[0].name = wall['key'] + '_short'
        print('WALL', parts[0].name, triangles(parts[0]))

bpy.ops.export_scene.gltf(filepath=args['out'], export_format='GLB')
