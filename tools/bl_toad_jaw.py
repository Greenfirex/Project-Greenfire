# Rozřízne Kvakounovi (poison_toad) srostlou tlamu z Meshy: spodní čelist dostane vlastní kost `jaw`
# a dovnitř tlamy tmavou výplň, model se uloží bez animací (ty mu vrátí tools/prepareCreatures.mjs).
# blender --background --factory-startup --python tools/bl_toad_jaw.py -- '{"src": "...glb", "out": "...glb"}'
import bpy, bmesh, sys, json, math
from mathutils import Vector

args = json.loads(sys.argv[sys.argv.index('--') + 1])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=args['src'], merge_vertices=True)
scene = bpy.context.scene
for o in list(scene.objects):
    if o.type == 'MESH' and o.parent is None:
        bpy.data.objects.remove(o)
arm = next(o for o in scene.objects if o.type == 'ARMATURE')
body = next(o for o in scene.objects if o.type == 'MESH')
arm.data.pose_position = 'POSE'
if arm.animation_data:
    arm.animation_data.action = None
for pb0 in arm.pose.bones:
    pb0.location = (0, 0, 0)
    pb0.rotation_mode = 'QUATERNION'
    pb0.rotation_quaternion = (1, 0, 0, 0)
    pb0.scale = (1, 1, 1)
bpy.context.view_layer.update()

FRONT_Y, FRONT_Z = -0.49, 0.896
CORNER_Y, CORNER_Z = -0.31, 0.841
REGION_Y = -0.27
SLOPE = (CORNER_Z - FRONT_Z) / (CORNER_Y - FRONT_Y)
LIP = args.get('lip', 0.07)
THROAT = args.get('throat', 0.17)
CORNER_FADE = (-0.38, -0.31)

def cut_z(y):
    return FRONT_Z + (min(y, CORNER_Y) - FRONT_Y) * SLOPE

mw = body.matrix_world
head_group = body.vertex_groups.get('head_02')
me = body.data
bm = bmesh.new()
bm.from_mesh(me)
deform = bm.verts.layers.deform.active
head_index = head_group.index

def head_weight(v):
    return v[deform].get(head_index, 0.0)

def world(v):
    return mw @ v.co

for step in range(args.get('subdiv', 1)):
    pick = set()
    for f in bm.faces:
        c = mw @ f.calc_center_median()
        if c.y < CORNER_Y + 0.03 and -args.get('sub_below', 0.03) < c.z - cut_z(c.y) < args.get('sub_above', 0.025) and min(head_weight(v) for v in f.verts) >= 0.5:
            pick.update(f.edges)
    bmesh.ops.subdivide_edges(bm, edges=list(pick), cuts=1, use_grid_fill=True, smooth=0.0)
bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
print('FACES', len(bm.faces))

lower = set()
region = set()
for f in bm.faces:
    c = mw @ f.calc_center_median()
    if c.y > REGION_Y or c.z < cut_z(c.y) - 0.3:
        continue
    if min(head_weight(v) for v in f.verts) < 0.5:
        continue
    region.add(f)
    if c.z < cut_z(c.y):
        lower.add(f)

BAG = args.get('bag', 0.018)
def in_band(f):
    c = mw @ f.calc_center_median()
    return c.y < CORNER_Y + 0.02 and -args.get('bag_below', 0.06) < c.z - cut_z(c.y) < args.get('bag_above', 0.03)
band = [f for f in region if in_band(f)]
made = bmesh.ops.duplicate(bm, geom=band)
bag_faces = [g for g in made['geom'] if isinstance(g, bmesh.types.BMFace)]
bag_verts = set(v for f in bag_faces for v in f.verts)
bm.normal_update()
for v in bag_verts:
    v.co -= v.normal * BAG
bmesh.ops.reverse_faces(bm, faces=bag_faces)
for f in bag_faces:
    f.material_index = 1
print('BAG', len(bag_faces))

def key(v):
    return tuple(round(c, 6) for c in v.co)

lip_keys = set()
for v in bm.verts:
    if v in bag_verts or world(v).y > CORNER_Y - 0.01:
        continue
    faces = list(v.link_faces)
    near_lip = world(v).z > cut_z(world(v).y) - 0.06
    if near_lip and any(f in lower for f in faces) and any(f not in lower for f in faces):
        lip_keys.add(key(v))
made = bmesh.ops.split(bm, geom=list(lower), use_only_faces=False)
lower = set(g for g in made['geom'] if isinstance(g, bmesh.types.BMFace))
by_key = {}
for v in bm.verts:
    if v in bag_verts:
        continue
    by_key.setdefault(key(v), []).append(v)
weld = [v for k, group in by_key.items() if len(group) > 1 and k not in lip_keys for v in group]
bmesh.ops.remove_doubles(bm, verts=weld, dist=1e-6)
print('LIP', len(lip_keys), 'region', len(region), 'lower', len(lower))
rim = [e for e in bm.edges if e.is_boundary and not any(v in bag_verts for v in e.verts)]
rim_verts = set(v for e in rim for v in e.verts if world(v).y < CORNER_Y - 0.015)
for step in range(args.get('relax', 6)):
    moved = {}
    for v in rim_verts:
        nb = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
        if len(nb) != 2:
            continue
        avg = (nb[0].co + nb[1].co) / 2
        moved[v] = v.co.lerp(avg, 0.5)
    for v, co in moved.items():
        v.co = co
print('RIM', len(rim_verts))

def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)

bpy.ops.object.mode_set(mode='OBJECT')
jaw_weights = {}
for v in bm.verts:
    faces = list(v.link_faces)
    if not faces:
        continue
    p = world(v)
    if p.y > CORNER_FADE[1]:
        continue
    in_bag = v in bag_verts
    upper_side = (not in_bag) and any(f not in lower for f in faces)
    below = cut_z(p.y) - p.z
    if upper_side or (in_bag and below <= 0):
        continue
    w = 1 - smooth((below - LIP) / (THROAT - LIP))
    if in_bag:
        w *= smooth(below / args.get('ramp', 0.05))
    w *= 1 - smooth((p.y - CORNER_FADE[0]) / (CORNER_FADE[1] - CORNER_FADE[0]))
    w *= min(1.0, head_weight(v) * 1.2)
    if w > 0.01:
        jaw_weights[v.index] = w
bag_mat = bpy.data.materials.new('mouth_inside')
bag_mat.use_nodes = True
bag_mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.09, 0.015, 0.02, 1)
bag_mat.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.75
me.materials.append(bag_mat)
bm.to_mesh(me)
bm.free()

jaw_group = body.vertex_groups.new(name='jaw')
for index, w in jaw_weights.items():
    vert = me.vertices[index]
    for g in vert.groups:
        g.weight *= (1 - w)
    jaw_group.add([index], w, 'REPLACE')
print('JAW VERTS', len(jaw_weights))
bpy.context.view_layer.objects.active = body
body.select_set(True)
bpy.ops.mesh.customdata_custom_splitnormals_clear()
me.shade_smooth()

bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
eb = arm.data.edit_bones
inv = arm.matrix_world.inverted()
jaw = eb.new('jaw')
jaw.head = inv @ Vector((0, CORNER_Y + 0.02, CORNER_Z))
jaw.tail = inv @ Vector((0, FRONT_Y, CORNER_Z - 0.01))
jaw.roll = 0
jaw.parent = eb['head_02']
bpy.ops.object.mode_set(mode='OBJECT')

if args.get('preview'):
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = scene.render.resolution_y = 700
    world_data = bpy.data.worlds.new('w')
    scene.world = world_data
    world_data.use_nodes = True
    world_data.node_tree.nodes['Background'].inputs[0].default_value = (0.8, 0.8, 0.8, 1)
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 3
    sun.rotation_euler = (math.radians(50), 0, math.radians(30))
    scene.collection.objects.link(sun)
    target = Vector(args['target'])
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = args['scale']
    scene.collection.objects.link(cam)
    dv = Vector(args['view']).normalized()
    cam.location = target + dv * 3
    cam.rotation_euler = (-dv).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam

    pb = arm.pose.bones['jaw']
    pb.rotation_mode = 'XYZ'
    chin = max(jaw_weights, key=lambda i: (jaw_weights[i], -me.vertices[i].co.z))
    def chin_z(angle):
        pb.rotation_euler = (angle, 0, 0)
        bpy.context.view_layer.update()
        e = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
        return (body.matrix_world @ e.data.vertices[chin].co).z
    sign = 1 if chin_z(0.3) < chin_z(0) else -1
    for label, degrees in args['angles']:
        pb.rotation_euler = (sign * math.radians(degrees), 0, 0)
        bpy.context.view_layer.update()
        scene.render.filepath = args['preview'] + label + '.png'
        bpy.ops.render.render(write_still=True)

for o in list(scene.objects):
    if o not in (arm, body):
        bpy.data.objects.remove(o)
for pb0 in arm.pose.bones:
    pb0.rotation_mode = 'QUATERNION'
    pb0.rotation_quaternion = (1, 0, 0, 0)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=args['out'], export_format='GLB', use_selection=True, export_animations=False, export_skins=True, export_yup=True)
