# Vyrobí model léčivého lektvaru: baculatá skleněná lahvička s červenou třpytivou tekutinou, provázkem a zátkou.
# Umí i láhev na vodu (size bottle) s náplní water, juice (bobulová šťáva), tea (bylinkový čaj), grog nebo empty.
# Lektvar umí barvy red, blue, green a violet; tvary cone a shoulder patří k lahvičkám z Morganiny poličky.
# Velikosti: small je štíhlá kapka s tenkým hrdlem, medium kulatá lahvička, large široká kónická baňka.
# Hrdlo střední a velké má stejné rozměry jako zelená láhev od rumu, aby v ruce sedělo stejné držení.
# blender --background --factory-startup --python tools/bl_potion.py -- '{"out": "...glb", "size": "medium"}'
import bpy, json, sys, math
import numpy as np

args = json.loads(sys.argv[sys.argv.index('--') + 1])
SEGMENTS = 28
SIZE = 512
HEIGHT = 0.31
LIQUID_TOP = 0.158
NECK_FROM = 0.158
BODIES = {
    'small': [(0.0, 0.004), (0.022, 0.0), (0.032, 0.004), (0.040, 0.016), (0.044, 0.034), (0.043, 0.055), (0.038, 0.078),
              (0.031, 0.1), (0.025, 0.118), (0.0215, 0.13)],
    'medium': [(0.0, 0.004), (0.036, 0.0), (0.047, 0.004), (0.062, 0.02), (0.074, 0.042), (0.079, 0.068), (0.077, 0.094),
               (0.068, 0.12), (0.053, 0.142), (0.038, 0.158)],
    'large': [(0.0, 0.004), (0.085, 0.0), (0.102, 0.005), (0.115, 0.022), (0.117, 0.042), (0.110, 0.068), (0.096, 0.1),
              (0.079, 0.135), (0.061, 0.17), (0.047, 0.2), (0.038, 0.228)],
    'cone': [(0.0, 0.004), (0.066, 0.0), (0.080, 0.005), (0.087, 0.018), (0.087, 0.032), (0.080, 0.056), (0.070, 0.084),
             (0.060, 0.112), (0.050, 0.140), (0.042, 0.166), (0.038, 0.190)],
    'shoulder': [(0.0, 0.004), (0.040, 0.0), (0.050, 0.004), (0.054, 0.016), (0.059, 0.044), (0.067, 0.076), (0.073, 0.100),
                 (0.071, 0.118), (0.060, 0.140), (0.046, 0.164), (0.038, 0.190)],
    'bottle': [(0.0, 0.012), (0.045, 0.0), (0.056, 0.003), (0.063, 0.014), (0.065, 0.03), (0.064, 0.075), (0.065, 0.12),
               (0.064, 0.145), (0.059, 0.167), (0.05, 0.186), (0.042, 0.199), (0.038, 0.21)],
}
NECK_SCALES = {'small': 0.6, 'medium': 1.0, 'large': 1.0, 'cone': 1.0, 'shoulder': 1.0, 'bottle': 1.0}
TINTS = {'blue': (0.05, 0.42, 1.0), 'green': (0.10, 0.88, 0.20), 'violet': (0.50, 0.13, 1.0)}
DRINKS = {
    'water': ((0.018, 0.13, 0.27), (0.06, 0.34, 0.50), (0.05, 0.13, 0.15), (0.30, 0.38, 0.38)),
    'juice': ((0.16, 0.004, 0.012), (0.50, 0.022, 0.035), (0.16, 0.03, 0.03), (0.42, 0.16, 0.16)),
    'tea': ((0.10, 0.085, 0.008), (0.33, 0.30, 0.035), (0.10, 0.12, 0.02), (0.34, 0.36, 0.18)),
    'grog': ((0.12, 0.028, 0.006), (0.44, 0.13, 0.022), (0.16, 0.06, 0.015), (0.44, 0.28, 0.14)),
}
KIND = args.get('size', 'medium')
FILL = args.get('fill', 'potion')
TINT = TINTS.get(args.get('color', 'red'))
BODY = BODIES[KIND]
BODY_TOP = BODY[-1][1]
NECK_SCALE = NECK_SCALES[KIND]
NECK = [(0.030, 0.172), (0.028, 0.19), (0.028, 0.243), (0.035, 0.25), (0.037, 0.258), (0.034, 0.266), (0.024, 0.269)]
CORK = [(0.024, 0.266), (0.0235, 0.284), (0.025, 0.304), (0.021, 0.31), (0.0, 0.31)]
TWINE = [(0.0275, 0.190), (0.0325, 0.193), (0.0325, 0.198), (0.029, 0.2005), (0.0325, 0.203), (0.0325, 0.208),
         (0.029, 0.2105), (0.0325, 0.213), (0.0325, 0.218), (0.0275, 0.221)]

bpy.ops.wm.read_factory_settings(use_empty=True)


def neck(profile):
    return [(r * NECK_SCALE, BODY_TOP + (z - NECK_FROM) * NECK_SCALE) for r, z in profile]


def painted_height(z):
    return z * NECK_FROM / BODY_TOP if z <= BODY_TOP else NECK_FROM + (z - BODY_TOP) / NECK_SCALE


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def paint():
    v, u = np.mgrid[0:SIZE, 0:SIZE] / SIZE
    z = v * HEIGHT
    around = u * math.tau
    swirl = 0.5 + 0.5 * np.sin(around * 2 + z * 70 + 1.4 * np.sin(around * 3 - z * 45))
    swirl = 0.65 * swirl + 0.35 * (0.5 + 0.5 * np.sin(around * 5 - z * 110 + 2 * np.sin(around + z * 60)))
    level = LIQUID_TOP + 0.002 * np.sin(around * 2)
    liquid = 1 - smooth(level - 0.002, level + 0.002, z)
    rim = np.exp(-((z - level) / 0.003) ** 2)
    body = 0.45 + 0.55 * np.exp(-((z - 0.075) / 0.055) ** 2)
    heat = (body * (0.25 + 0.75 * swirl ** 1.4))[..., None]
    red = np.array([0.13, 0.003, 0.006]) * (1 - heat) + np.array([0.46, 0.012, 0.012]) * heat
    empty = np.array([0.17, 0.075, 0.065])
    color = red * liquid[..., None] + empty * (1 - liquid[..., None])
    glow = np.array([1.0, 0.03, 0.02]) * heat * liquid[..., None] * 0.45
    rng = np.random.default_rng(5)
    vein = np.exp(-((swirl - 0.62) / 0.07) ** 2)[..., None] * liquid[..., None] * body[..., None]
    color = color + np.array([0.34, 0.075, 0.03]) * vein
    glow = glow + np.array([0.24, 0.05, 0.015]) * vein
    for k in range(190):
        bu, bz = rng.uniform(0, 1), rng.uniform(0.012, 0.15)
        size = rng.uniform(0.0045, 0.0085) if k < 22 else rng.uniform(0.0007, 0.0015)
        du = np.abs(u - bu)
        du = np.minimum(du, 1 - du) * 0.44
        dz = np.abs(z - bz)
        if k < 22:
            spark = np.clip(1 - (np.sqrt(du / size) + np.sqrt(dz / size)), 0, 1) ** 0.6
        else:
            spark = np.exp(-(du ** 2 + dz ** 2) / size ** 2)
        spark = spark[..., None] * liquid[..., None]
        color = color * (1 - spark) + np.array([1.0, 0.72, 0.42]) * spark
        glow = glow * (1 - spark) + np.array([0.95, 0.55, 0.26]) * spark
    for _ in range(18):
        bu, bz, br = rng.uniform(0, 1), rng.uniform(0.02, 0.15), rng.uniform(0.0012, 0.0032)
        du = np.abs(u - bu)
        du = np.minimum(du, 1 - du) * 0.44
        spot = np.exp(-((du ** 2 + (z - bz) ** 2) / br ** 2) ** 2)[..., None] * liquid[..., None]
        color = color * (1 - 0.6 * spot) + np.array([1.0, 0.42, 0.32]) * 0.6 * spot
        glow = glow + np.array([0.35, 0.09, 0.05]) * spot
    color = color + np.array([0.45, 0.16, 0.13]) * rim[..., None]
    return np.clip(color, 0, 1), np.clip(glow, 0, 1)


def tinted(rgb):
    if TINT is None:
        return rgb
    pale = np.minimum(rgb[..., 1], rgb[..., 2])[..., None]
    return np.clip((rgb[..., :1] - pale) * np.array(TINT) + pale * (0.45 + 0.75 * np.array(TINT)), 0, 1)


def paint_bottle(drink):
    full = drink is not None
    v, u = np.mgrid[0:SIZE, 0:SIZE] / SIZE
    z = v * HEIGHT
    around = u * math.tau
    rng = np.random.default_rng(11)
    tone = 0.5 + 0.5 * np.sin(around * 3 + 1.2 * np.sin(z * 40 + around))
    glass = np.array([0.12, 0.215, 0.18]) * (0.75 + 0.4 * tone[..., None])
    foot = 1 - smooth(0.0, 0.016, z)
    glass = glass * (1 - 0.45 * foot[..., None])
    color = glass
    if full:
        level = 0.137 + 0.0012 * np.sin(around * 2)
        water = (1 - smooth(level - 0.0015, level + 0.0015, z))[..., None]
        depth = np.clip(z / 0.137, 0, 1)[..., None]
        ripple = np.sin(around * 4 + z * 95 + 1.6 * np.sin(around * 3 - z * 60)) * np.sin(around * 3 - z * 70 + 1.3 * np.sin(around * 2 + z * 50))
        light = np.exp(-(ripple / 0.13) ** 2)[..., None]
        deep, shallow, shine, edge = (np.array(tone) for tone in drink)
        liquid = deep * (1 - depth) + shallow * depth + shine * light
        color = glass * (1 - water) + liquid * water
        rim = np.exp(-((z - level) / 0.0022) ** 2)[..., None]
        color = color + edge * rim
    for k in range(34 if full else 16):
        bu, bz, br = rng.uniform(0, 1), rng.uniform(0.012, 0.13), rng.uniform(0.0009, 0.0026)
        du = np.abs(u - bu)
        du = np.minimum(du, 1 - du) * 0.41
        spot = np.exp(-((du ** 2 + (z - bz) ** 2) / br ** 2) ** 2)[..., None]
        color = color * (1 - 0.5 * spot) + np.array([0.62, 0.80, 0.82]) * 0.5 * spot
    for at, wide, power in ((0.10, 0.016, 0.34), (0.145, 0.006, 0.2), (0.43, 0.012, 0.26), (0.72, 0.016, 0.34), (0.765, 0.006, 0.2)):
        streak = np.exp(-((u - at) / wide) ** 4) * smooth(0.02, 0.04, z) * (1 - smooth(0.13, 0.15, z))
        color = color + np.array([0.8, 0.95, 0.92]) * power * streak[..., None]
    return np.clip(color, 0, 1)


def picture(name, rgb):
    encoded = np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * np.maximum(rgb, 1e-6) ** (1 / 2.4) - 0.055)
    image = bpy.data.images.new(name, SIZE, SIZE)
    image.colorspace_settings.name = 'sRGB'
    image.pixels = np.dstack([encoded, np.ones((SIZE, SIZE))]).astype(np.float32).ravel()
    image.pack()
    return image


def material(name, color, roughness, image=None, glow=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    shader = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = 0
    for source, socket in ((image, 'Base Color'), (glow, 'Emission Color')):
        if not source:
            continue
        node = tree.nodes.new('ShaderNodeTexImage')
        node.image = source
        tree.links.new(node.outputs['Color'], shader.inputs[socket])
    if glow:
        shader.inputs['Emission Strength'].default_value = 1
    return mat


def lathe(name, profile, mat):
    verts, faces, coords = [], [], []
    for r, z in profile:
        for k in range(SEGMENTS + 1):
            angle = math.tau * k / SEGMENTS
            verts.append((math.cos(angle) * r, math.sin(angle) * r, z))
            coords.append((k / SEGMENTS, painted_height(z) / HEIGHT))
    row = SEGMENTS + 1
    for i in range(len(profile) - 1):
        for k in range(SEGMENTS):
            a, b = i * row + k, i * row + k + 1
            if profile[i][0] == 0:
                faces.append((a, b + row, a + row))
            elif profile[i + 1][0] == 0:
                faces.append((a, b, a + row))
            else:
                faces.append((a, b, b + row, a + row))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    layer = mesh.uv_layers.new(name='UVMap')
    for loop in mesh.loops:
        layer.data[loop.index].uv = coords[loop.vertex_index]
    normals = []
    for i, (r, z) in enumerate(profile):
        r0, z0 = profile[max(0, i - 1)]
        r1, z1 = profile[min(len(profile) - 1, i + 1)]
        out, up = z1 - z0, r0 - r1
        length = math.hypot(out, up) or 1
        if r == 0:
            out, up, length = 0, -1 if i == 0 else 1, 1
        for k in range(row):
            angle = math.tau * k / SEGMENTS
            normals.append((math.cos(angle) * out / length, math.sin(angle) * out / length, up / length))
    for face in mesh.polygons:
        face.use_smooth = True
    mesh.normals_split_custom_set_from_vertices(normals)
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)


if FILL == 'potion':
    color, glow = paint()
    glass = material('potion_glass', (1, 1, 1), 0.14, picture('potion_color', tinted(color)), picture('potion_glow', tinted(glow)))
else:
    glass = material('bottle_glass', (1, 1, 1), 0.16, picture('bottle_color', paint_bottle(DRINKS.get(FILL))))
lathe('potion_glass', BODY + neck(NECK), glass)
lathe('potion_cork', neck(CORK), material('potion_cork', (0.36, 0.21, 0.105), 0.9))
lathe('potion_twine', neck(TWINE), material('potion_twine', (0.42, 0.29, 0.14), 0.95))
bpy.ops.export_scene.gltf(filepath=args['out'], export_format='GLB', export_yup=True)
