# Vyfotí model přesně shora jen s jeho barvou (bez světel a stínů), průhledné pozadí. Pro skládání textur z modelů.
# blender --background --factory-startup --python tools/bl_topview.py -- '{"src": "...glb", "out": "...png", "pxPerMeter": 4000}'
import bpy, json, sys
from mathutils import Vector

args = json.loads(sys.argv[sys.argv.index('--') + 1])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=args['src'])
scene = bpy.context.scene

meshes = [o for o in scene.objects if o.type == 'MESH']
corners = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
lo = Vector((min(c.x for c in corners), min(c.y for c in corners), min(c.z for c in corners)))
hi = Vector((max(c.x for c in corners), max(c.y for c in corners), max(c.z for c in corners)))
size = hi - lo
long_x = size.x >= size.y
span = max(size.x, size.y)

cam_data = bpy.data.cameras.new('cam')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = span
cam = bpy.data.objects.new('cam', cam_data)
scene.collection.objects.link(cam)
cam.location = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, hi.z + 1))
cam.rotation_euler = (0, 0, 0 if long_x else 1.5707963)
scene.camera = cam

ppm = args.get('pxPerMeter', 4000)
scene.render.resolution_x = round(span * ppm)
scene.render.resolution_y = round(min(size.x, size.y) * ppm)
scene.render.engine = 'BLENDER_WORKBENCH'
shading = scene.display.shading
shading.light = 'FLAT'
shading.color_type = 'TEXTURE'
scene.render.film_transparent = True
scene.render.dither_intensity = 0
scene.view_settings.view_transform = 'Standard'
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.filepath = args['out']
bpy.ops.render.render(write_still=True)
