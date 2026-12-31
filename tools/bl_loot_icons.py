# Ikony kořisti z tvorů (drápy, ocásek, pero, žláza, růžek, krunýř, perla, kel, cetka, šipky, kost), runového kamene, kapitánovy stránky, prstenů a amuletů: tvary i barvy staví kód.
# blender --background --factory-startup --python tools/bl_loot_icons.py -- "C:/.../public/assets/ui/items" [klíče předmětů]
import bpy, sys, math, random
import numpy as np
from mathutils import Vector, noise
from bpy_extras.object_utils import world_to_camera_view

OUT, ONLY = sys.argv[sys.argv.index('--') + 1], sys.argv[sys.argv.index('--') + 2:]


def mix(a, b, t):
    t = max(0, min(1, t))
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def ramp(stops, t):
    for (p, a), (q, b) in zip(stops, stops[1:]):
        if t <= q:
            return mix(a, b, (t - p) / (q - p))
    return stops[-1][1]


def material(rough=0.6, grain=0.25, scale=6, bump=0.15, bump_scale=14, stretch=(1, 1, 1), glow=0, metal=0, coat=0, sss=0):
    m = bpy.data.materials.new('m')
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    s = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    col = n.new('ShaderNodeVertexColor'); col.layer_name = 'col'
    tc = n.new('ShaderNodeTexCoord')
    mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
    l.new(tc.outputs['Object'], mp.inputs[0])
    nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = 6
    l.new(mp.outputs[0], nz.inputs['Vector'])
    mr = n.new('ShaderNodeMapRange'); mr.inputs[1].default_value = 0.3; mr.inputs[2].default_value = 0.7
    mr.inputs[3].default_value = 1 - grain; mr.inputs[4].default_value = 1 + grain
    l.new(nz.outputs[0], mr.inputs[0])
    vm = n.new('ShaderNodeVectorMath'); vm.operation = 'SCALE'
    l.new(col.outputs[0], vm.inputs[0]); l.new(mr.outputs[0], vm.inputs['Scale'])
    l.new(vm.outputs[0], s.inputs['Base Color'])
    if bump:
        bz = n.new('ShaderNodeTexNoise'); bz.inputs['Scale'].default_value = bump_scale; bz.inputs['Detail'].default_value = 5
        l.new(mp.outputs[0], bz.inputs['Vector'])
        b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = min(1, bump * 3); b.inputs['Distance'].default_value = 0.05
        l.new(bz.outputs[0], b.inputs['Height']); l.new(b.outputs[0], s.inputs['Normal'])
    s.inputs['Roughness'].default_value = rough
    s.inputs['Metallic'].default_value = metal
    s.inputs['Coat Weight'].default_value = coat
    s.inputs['Subsurface Weight'].default_value = sss
    s.inputs['Subsurface Scale'].default_value = 0.15
    if glow:
        l.new(vm.outputs[0], s.inputs['Emission Color']); s.inputs['Emission Strength'].default_value = glow
    return m


def build(verts, faces, cols, mat, smooth=True):
    me = bpy.data.meshes.new('x'); me.from_pydata([tuple(v) for v in verts], [], faces)
    a = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(cols):
        a.data[i].color = (*c, 1)
    for p in me.polygons:
        p.use_smooth = smooth
    me.materials.append(mat)
    o = bpy.data.objects.new('x', me); bpy.context.scene.collection.objects.link(o)
    return o


def spline(points, n):
    P = [Vector(p) for p in points]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    for k in range(n):
        u = k / (n - 1) * (len(P) - 3); i = min(int(u), len(P) - 4); t = u - i
        a, b, c, d = P[i:i + 4]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out


def tube(points, radius, color, mat, n=90, sides=28, flat=1.0, wobble=0.0, closed=False, up=(0, 1, 0)):
    path = spline(points, n); verts, cols, faces = [], [], []
    for i, p in enumerate(path):
        t = i / (n - 1)
        d = (path[min(n - 1, i + 1)] - path[max(0, i - 1)]).normalized()
        if closed and i in (0, n - 1):
            d = (path[1] - path[-2]).normalized()
        side = d.cross(Vector(up)).normalized(); front = side.cross(d).normalized()
        for k in range(sides):
            a = math.tau * k / sides
            r = radius(t, a) if radius.__code__.co_argcount == 2 else radius(t)
            q = p + (side * math.cos(a) + front * math.sin(a) * flat) * r
            if wobble:
                q += (q - p) * noise.noise(q * 5) * wobble
            verts.append(q); cols.append(color(t, a) if color.__code__.co_argcount == 2 else color(t))
    for i in range(n - 1):
        for k in range(sides):
            b = (k + 1) % sides
            faces.append((i * sides + k, i * sides + b, (i + 1) * sides + b, (i + 1) * sides + k))
    if not closed:
        faces.append(tuple(range(sides))[::-1]); faces.append(tuple((n - 1) * sides + k for k in range(sides)))
    return build(verts, faces, cols, mat)


def ball(center, size, color, mat, lump=0, freq=3, sub=5, cut=None):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1)
    o = bpy.context.object; V = [v.co.copy() for v in o.data.vertices]; F = [tuple(p.vertices) for p in o.data.polygons]
    bpy.data.objects.remove(o)
    verts, cols = [], []
    for v in V:
        k = 1 + lump * noise.noise(v * freq + Vector(center))
        q = Vector((v.x * size[0], v.y * size[1], v.z * size[2])) * k
        verts.append(q + Vector(center)); cols.append(color(v))
    return build(verts, F, cols, mat)


def tufts(origin, axis, count, length, radius, c0, c1, spread, rng, mat):
    axis = Vector(axis).normalized()
    side = axis.cross(Vector((0, 1, 0))).normalized(); front = side.cross(axis)
    for _ in range(count):
        a = rng.uniform(0, math.tau); r = math.sqrt(rng.random())
        base = Vector(origin) + (side * math.cos(a) + front * math.sin(a)) * radius * r
        d = (axis + (side * math.cos(a) + front * math.sin(a)) * spread * r).normalized()
        L = length * rng.uniform(0.6, 1.1); shade = rng.uniform(0.7, 1.25)
        bend = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), -0.6)) * L * 0.14
        w = radius * 0.1
        tube([base, base + d * L * 0.5, base + d * L + bend], lambda t: w * (1 - t) + 0.001,
             lambda t: tuple(x * shade for x in mix(c0, c1, t)), mat, n=7, sides=5)


def rat_claw():
    m = material(0.32, 0.18, 5, 0.05, 20, coat=0.3)
    st = [(0, (0.50, 0.24, 0.21)), (0.13, (0.46, 0.25, 0.2)), (0.2, (0.43, 0.34, 0.25)), (0.5, (0.12, 0.085, 0.065)), (1, (0.035, 0.028, 0.026))]
    for x, z, s, y in ((-0.72, 0.05, 0.88, 0.1), (0.0, 0.2, 1.05, 0), (0.72, 0.0, 0.92, -0.1)):
        pts = [(x - .28 * s, y, z + .75 * s), (x + .1 * s, y, z + .62 * s), (x + .34 * s, y, z + .12 * s), (x + .24 * s, y, z - .5 * s), (x - .12 * s, y, z - .95 * s)]
        tube(pts, lambda t: s * (0.27 + 0.05 * math.exp(-((t - .1) / .07) ** 2)) * (1 - t) ** 0.72 + .004, lambda t: ramp(st, t), m, flat=0.72)


def rat_tail():
    m = material(0.5, 0.16, 5, 0.08, 18, coat=0.1, sss=0.15)
    pts = [(-1.05, 0, .95), (-.5, 0, .7), (.35, 0, .72), (.95, 0, .35), (.9, .05, -.35), (.25, .1, -.72), (-.5, .05, -.6), (-.8, 0, -.1), (-.42, -.08, .22), (.12, -.1, .16), (.35, -.1, -.12)]
    rings = 74
    tube(pts, lambda t: (0.2 * (1 - t) ** 0.8 + .018) * (1 + 0.055 * math.sin(t * rings * math.tau) * (1 - t * .5)),
         lambda t: tuple(c * (0.86 + 0.16 * math.sin(t * rings * math.tau)) for c in ramp([(0, (.52, .23, .22)), (.5, (.68, .33, .32)), (1, (.76, .45, .42))], t)), m, n=900, sides=24)
    tufts((-1.0, 0, .93), (-1, 0, .42), 170, .42, .2, (.12, .12, .125), (.3, .3, .31), .8, random.Random(3), material(.8, .1, 5, 0))


def koa_feather():
    m = material(0.55, 0.12, 7, 0)
    rng = random.Random(4)
    axis = spline([(-.42, 0, -1.25), (-.22, 0, -.6), (.0, 0, .2), (.32, 0, 1.15)], 240)
    red, orange, teal, deep = (.62, .035, .02), (.8, .17, .03), (.02, .42, .45), (.01, .13, .2)
    for sign in (-1, 1):
        shift = 0
        for i in range(34, 239):
            t = (i - 34) / 205
            if rng.random() < .03:
                shift = rng.uniform(.0, .16)
            shift *= .8
            p = axis[i]; d = (axis[min(239, i + 1)] - axis[i - 1]).normalized()
            out = Vector((d.z, 0, -d.x)) * sign
            L = .43 * (math.sin(math.pi * min(1, t * .87 + .13)) ** .55) * (1 - shift) * rng.uniform(.96, 1.03) + .03
            if t > .97: L *= .8
            V, C = [], []; steps = 9
            for k in range(steps):
                u = k / (steps - 1)
                q = p + out * L * u + d * (L * .75 * u ** 1.35) + Vector((0, -.06 * math.sin(u * 2.4) + .02 * sign * u, 0))
                w = .0105 * (1 - .55 * u)
                V += [q - d * w, q + d * w]
                tip = max(u * 1.02, (t - .62) / .25)
                c = ramp([(0, orange), (.45, red), (.66, (.2, .02, .05)), (.76, deep), (.9, teal), (1, (.05, .62, .6))], tip)
                sh = .82 + .3 * ((i * 7) % 5) / 5
                C += [tuple(x * sh for x in c)] * 2
            build(V, [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(steps - 1)], C, m)
    tube([tuple(axis[i] + Vector((0, -.02, 0))) for i in range(0, 240, 20)] + [tuple(axis[-1])], lambda t: .036 * (1 - t) + .006, lambda t: mix((.72, .62, .45), (.3, .1, .06), t), material(.4, .1, 5, 0), sides=12)
    tufts(axis[36], (-.9, 0, .5), 40, .28, .05, (.5, .42, .36), (.75, .68, .6), .9, rng, m)
    tufts(axis[36], (1, 0, .3), 40, .28, .05, (.5, .42, .36), (.75, .68, .6), .9, rng, m)


def toad_gland():
    sac = material(.2, .1, 3, .04, 7, coat=.7, sss=.25, glow=.1)
    skin = material(.5, .3, 7, .2, 9, coat=.15)
    shape = lambda v: Vector((v.x * (1.02 - .22 * v.z), v.y * .78 * (1 - .15 * v.z), v.z * .92)) * (1 + .07 * noise.noise(v * 1.5 + Vector((3, 0, 0))))
    edge = lambda v: -.18 + .3 * v.x + .22 * noise.noise(v * 2.4) + .07 * noise.noise(v * 7)
    def green(v):
        vein = abs(noise.noise(v * 2.1 + Vector((0, 5, 1)))) + .25 * abs(noise.noise(v * 5))
        c = mix((.09, .25, .01), (.4, .66, .04), .45 + .55 * v.z - .25 * v.x)
        return mix((.035, .13, .01), c, (vein - .015) / .09)
    def cover(name, color, mat, grow, keep):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=7, radius=1)
        o = bpy.context.object; V = [v.co.normalized() for v in o.data.vertices]; F = [tuple(p.vertices) for p in o.data.polygons]
        bpy.data.objects.remove(o)
        F = [f for f in F if all(keep(V[i]) for i in f)]
        used = sorted({i for f in F for i in f}); index = {i: k for k, i in enumerate(used)}
        build([shape(V[i]) * grow(V[i]) for i in used], [tuple(index[i] for i in f) for f in F], [color(V[i]) for i in used], mat)
    cover('sac', green, sac, lambda v: 1, lambda v: True)
    warts = [Vector((random.Random(k).gauss(0, 1), random.Random(k + 50).gauss(-.6, 1), random.Random(k + 90).gauss(-.4, .8))).normalized() for k in range(60)]
    wart = lambda v: max(math.exp(-((v - w).length / .075) ** 2) for w in warts)
    lip = lambda v: max(0, min(1, (edge(v) - v.z) / .1))
    cover('skin', lambda v: mix(mix((.03, .15, .17), (.075, .29, .31), .5 + noise.noise(v * 4)), (.02, .06, .07), wart(v)), skin,
          lambda v: 1 + .07 * lip(v) ** .5 + .055 * wart(v) * lip(v), lambda v: v.z < edge(v))


def toad_horn():
    m = material(.5, .3, 5, .25, 6, stretch=(3, 3, .8))
    st = [(0, (.03, .15, .17)), (.1, (.07, .22, .22)), (.2, (.2, .15, .085)), (.6, (.46, .34, .19)), (1, (.8, .72, .55))]
    tube([(-.45, 0, -.9), (-.3, 0, -.3), (-.02, 0, .3), (.5, 0, .95)],
         lambda t, a: (.55 * (1 - t) ** .85 + .012) * (1 + .06 * math.sin(t * 9 * math.tau) * (1 - t)) * (1 + .05 * math.cos(a * 5)), lambda t: ramp(st, t), m, n=260, sides=60, wobble=.1)
    teal = material(.55, .3, 7, .2, 9); rng = random.Random(5)
    for k in range(30):
        a = math.tau * k / 30 + rng.uniform(-.1, .1); r = .56 * rng.uniform(.95, 1.08); s = rng.uniform(.06, .11)
        ball((-.45 + math.cos(a) * r, math.sin(a) * r, -.86 + rng.uniform(-.06, .1)), (s, s, s * .9), lambda v: mix((.04, .17, .2), (.1, .36, .38), .5 + v.z * .5), teal, .2, sub=3)


def sand_shell():
    m = material(.42, .22, 5, .12, 9, coat=.25)
    N, R = 360, 70; V, C, F = [], [], []
    def outline(a):
        up = math.sin(a); r = 1.0 + .1 * math.cos(2 * a)
        for deg in (22, 48, 74, 106, 132, 158):
            gap = abs(math.degrees(a) - deg); r += .3 * max(0, 1 - gap / 9) ** 1.4
        if up < 0:
            q = Vector((math.cos(a) * 5, math.sin(a) * 5, 2))
            r += (abs(noise.noise(q)) * .42 - .3 + .1 * noise.noise(q * 3)) * min(1, -up * 3)
        return r
    for side in (0, 1):
        for r in range(R):
            u = r / (R - 1)
            for k in range(N):
                a = math.tau * k / N; full = outline(a); rad = full * u
                x, z = math.cos(a) * rad * 1.1, math.sin(a) * rad * .85
                d = math.hypot(x / 1.1, (z + .75) / .85)
                band = d * 4.2 + .25 * noise.noise(Vector((x * 2, z * 2, 1))); step = band - math.floor(band)
                rib = math.exp(-(x / .1) ** 2) + .6 * math.exp(-((abs(x) - .5) / .08) ** 2)
                grain = noise.noise(Vector((x * 9, z * 9, 5)))
                h = .62 * (1 - .8 * x * x - .5 * z * z) + (.075 * step ** 2 + .07 * rib + .03 * grain) * (1 - u ** 8)
                V.append(Vector((x, -h + side * .1, z)))
                c = mix((.085, .036, .014), (.36, .19, .07), step * .9 + .15 + grain * .5); c = mix(c, (.6, .4, .17), rib * .55 + max(0, step - .75) * 1.6)
                if math.sin(a) > 0: c = mix(c, (.045, .02, .01), (rad - 1.02) / .22)
                C.append(c if not side else (.45, .34, .22))
    for side in (0, 1):
        o = side * R * N
        for r in range(R - 1):
            for k in range(N):
                q = (o + r * N + k, o + r * N + (k + 1) % N, o + (r + 1) * N + (k + 1) % N, o + (r + 1) * N + k); F.append(q if side else q[::-1])
    for k in range(N):
        a, b = (R - 1) * N + k, (R - 1) * N + (k + 1) % N; F.append((a, b, b + R * N, a + R * N))
    build(V, F, C, m)

def black_pearl():
    m = material(.3, .12, 2, 0, coat=.35, metal=.75)
    def col(v):
        f = max(0, -v.y); swirl = noise.noise(v * 1.6 + Vector((2, 1, 0)))
        rim = 1 - f
        return mix(mix((.05, .05, .075), (.13, .06, .17), swirl + .5), mix((.03, .26, .24), (.33, .1, .3), .5 + 1.3 * swirl), rim ** 1.1 * .9)
    ball((0, 0, 0), (1, 1, 1), col, m, sub=6)


def boar_tusk():
    m = material(.35, .2, 4, .1, 8, stretch=(1, 1, .5), coat=.35)
    st = [(0, (.2, .12, .06)), (.1, (.42, .3, .16)), (.3, (.72, .6, .4)), (.75, (.85, .77, .6)), (1, (.72, .62, .46))]
    tube([(-.95, 0, -.45), (-.45, 0, -.72), (.25, 0, -.55), (.72, 0, .05), (.78, 0, .85)],
         lambda t, a: (.31 * (1 - t ** 1.7) ** .8 + .006) * (1 + .05 * math.cos(3 * a)) * (1 + .03 * math.exp(-(t / .05) ** 2)),
         lambda t, a: tuple(c * (.72 if noise.noise(Vector((math.cos(a) * 5, math.sin(a) * 5, t * 2.2))) > .36 else 1) for c in ramp(st, t)), m, n=220, sides=64)
    d = Vector((-.5, 0, .27)).normalized(); d = Vector((-1, 0, .5)).normalized()
    ball((-.955, -.01, -.448), (.05, .2, .17), lambda v: (.05, .025, .012), material(.9, .2, 5, .2), .2, sub=3)


def goblin_trinket():
    cord = material(.85, .3, 9, .2, 30); bone = material(.5, .25, 6, .12, 10); bead = material(.3, .2, 5, .05, coat=.4)
    pts = [(math.sin(a) * .95 * (1 - .12 * math.cos(a)), 0.02 * math.sin(3 * a), .28 + math.cos(a) * .92) for a in [math.tau * k / 24 for k in range(25)]]
    tube(pts, lambda t, a: .04 * (1 + .22 * math.sin(a * 2 + t * 260)), lambda t: (.2, .12, .06), cord, n=700, sides=12, closed=True)
    def at(deg):
        a = math.radians(180 + deg); return Vector((math.sin(a) * .95 * (1 - .12 * math.cos(a)), 0, .28 + math.cos(a) * .92))
    ivory = [(0, (.5, .38, .22)), (.3, (.76, .66, .46)), (1, (.85, .78, .62))]
    for deg, L in ((-50, .42), (-25, .55), (25, .55), (50, .42)):
        p = at(deg); x = p.x * .16
        tube([p + Vector((0, -.04, .05)), p + Vector((x, -.08, -L * .5)), p + Vector((x * .2, -.05, -L))], lambda t: .105 * (1 - t) ** .7 + .004, lambda t: ramp(ivory, t), bone, n=40, sides=18)
        tube([p + Vector((-.06, -.03, .03)), p + Vector((0, -.12, 0)), p + Vector((.06, -.03, .03))], lambda t: .035, lambda t: (.26, .16, .08), cord, n=12, sides=8)
    for deg, c in ((-78, (.55, .05, .03)), (-64, (.02, .34, .36)), (-38, (.55, .05, .03)), (-12, (.02, .34, .36)), (12, (.55, .05, .03)), (38, (.02, .34, .36)), (64, (.55, .05, .03)), (78, (.02, .34, .36))):
        ball(at(deg), (.105, .105, .095), lambda v, c=c: c, bead, .08, sub=4)
    p = at(0)
    tube([p + Vector((0, -.05, .04)), p + Vector((0, -.07, -.72))], lambda t: .06 + .055 * (math.exp(-(t / .1) ** 2) + math.exp(-((1 - t) / .1) ** 2)), lambda t: ramp(ivory, .3 + t * .4), bone, n=50, sides=20)
    for s in (-1, 1):
        ball(p + Vector((s * .075, -.07, -.74)), (.095, .09, .09), lambda v: (.8, .71, .53), bone, .1, sub=4)


def bamboo_dart():
    bam = material(.4, .25, 5, .06, 14, stretch=(4, 4, .6), coat=.2); fluff = material(.9, .1, 5, 0); rng = random.Random(6)
    for x0, x1, y, seed in ((-.75, .62, 0, 1), (.62, -.68, .16, 2)):
        A, B = Vector((x0, y, .95)), Vector((x1, y, -1.0)); d = (B - A).normalized()
        nodes = (.24, .5, .74)
        def rad(t):
            r = .062 if t < .8 else .062 * (1 - (t - .8) / .2) ** .8 + .003
            return r * (1 + sum(.3 * math.exp(-((t - k) / .009) ** 2) for k in nodes))
        def col(t):
            c = ramp([(0, (.56, .45, .16)), (.72, (.62, .5, .2)), (.8, (.3, .2, .08)), (.85, (.12, .32, .03)), (1, (.2, .5, .04))], t)
            return mix(c, (.2, .13, .05), sum(.8 * math.exp(-((t - k) / .009) ** 2) for k in nodes))
        tube([A, A.lerp(B, .5), B], rad, col, bam, n=400, sides=20)
        tufts(A + d * .2, -d, 130, .5, .085, (.45, .04, .03), (.72, .16, .06), .75, rng, fluff)
        tube([A + d * .15, A + d * .2, A + d * .26], lambda t: .085, lambda t: (.2, .12, .06), material(.8, .3, 20, .2, 40), n=12, sides=16)


def carved_bone():
    b = material(.5, .22, 4, .14, 7, stretch=(1, 1, .5))
    A, B = Vector((-.72, 0, -.72)), Vector((.72, 0, .72)); d = (B - A).normalized(); s = Vector((d.z, 0, -d.x))
    tint = lambda t: mix((.6, .48, .3), (.82, .74, .56), math.sin(math.pi * t))
    parts = [tube([A, A.lerp(B, .5) + s * .05, B], lambda t: .185 + .12 * (abs(t - .5) * 2) ** 4, tint, b, n=120, sides=40)]
    for p, k, big in ((A, -1, 1), (B, 1, 1.05)):
        for q in (-1, 1):
            parts.append(ball(p + s * .19 * q + d * k * .1, (.27 * big, .25 * big, .27 * big), lambda v: (.68, .57, .38), b, .05, 1.6, sub=5))
    ink = material(.5, .1, 5, 0, glow=1.0)
    glyphs = [[[(-.5, -1), (0, 1), (.5, -1)], [(-.3, 0), (.3, 0)]], [[(0, -1), (0, 1)], [(-.6, .4), (0, 1), (.6, .4)]], [[(-.5, 1), (.5, .3), (-.5, -.3), (.5, -1)]], [[(0, 1), (.55, 0), (0, -1), (-.55, 0), (0, 1)], [(0, .1), (0, -.1)]], [[(-.5, -1), (-.5, 1), (.5, 0), (-.5, -.2)]]]
    mid = A.lerp(B, .5)
    for i, g in enumerate(glyphs):
        c = -.56 + i * .28
        for line in g:
            pts = []
            for (x0, y0), (x1, y1) in zip(line, line[1:]):
                for k in range(8):
                    u = k / 7; gx, gy = x0 + (x1 - x0) * u, y0 + (y1 - y0) * u
                    along = c + gx * .1; across = gy * .115; t = .5 + along / (B - A).length
                    r = .185 + .12 * (abs(t - .5) * 2) ** 4 + .001
                    pts.append(mid + d * along + s * (across + .05 * (1 - (2 * t - 1) ** 2)) + Vector((0, -math.sqrt(max(.0001, r * r - across * across)), 0)))
            for p, q in zip(pts, pts[1:]):
                if (p - q).length > 1e-4:
                    tube([p, q], lambda t: .0175, lambda t: (.5, .035, .015), ink, n=2, sides=8)


def rune_stone():
    m = material(.85, .45, 5, .3, 7)
    size = (.95, .36, 1.15)
    ball((0, 0, 0), size, lambda v: mix((.09, .085, .075), (.42, .39, .33), .45 + .9 * noise.noise(v * 2.2) + .25 * v.z), m, .09, 1.7, sub=6)
    groove = material(.8, .1, 5, 0); glow = material(.4, .05, 5, 0, glow=.9)
    lines = [[(12, 2), (12, 22)], [(12, 5), (17.5, 10), (12, 15), (6.5, 10), (12, 5)], [(7, 19), (12, 15), (17, 19)]]
    for line in lines:
        for (x0, y0), (x1, y1) in zip(line, line[1:]):
            pts = []
            for k in range(14):
                u = k / 13; x, z = (x0 + (x1 - x0) * u - 12) * .062, (12 - y0 - (y1 - y0) * u) * .062
                pts.append((x, -.03 - size[1] * math.sqrt(max(.01, 1 - (x / size[0]) ** 2 - (z / size[2]) ** 2)), z))
            tube(pts, lambda t: .07, lambda t: (.02, .035, .035), groove, n=40, sides=14, flat=.3)
            tube([(x, y - .02, z) for x, y, z in pts], lambda t: .036, lambda t: (.08, .62, .5), glow, n=40, sides=12, flat=.5)


def captain_page():
    paper = material(.9, .16, 4, .12, 9); ink = material(.8, .1, 5, 0)
    def at(x, z):
        curl = .5 * max(0, z - .72) ** 1.4 + .55 * max(0, -.7 - z) ** 1.3 + .3 * max(0, abs(x) - .5) ** 1.5
        return Vector((x, -curl * 1.3 + .05 * math.sin(x * 3 + z * 2), z))
    nx, nz = 90, 120; verts, cols, faces = [], [], []
    for j in range(nz + 1):
        for i in range(nx + 1):
            u, v = i / nx * 2 - 1, j / nz * 2 - 1
            rag = .05 * noise.noise((u * 5, v * 5, 1)) + .025 * noise.noise((u * 17, v * 17, 4))
            verts.append(at(u * (.8 + rag), v * (1.08 + rag)))
            edge = max(abs(u), abs(v)) + .16 * noise.noise((u * 3, v * 3, 7))
            cols.append(ramp([(0, (.66, .5, .29)), (.72, (.58, .41, .21)), (.93, (.25, .14, .06)), (1.2, (.06, .035, .02))], edge))
    for j in range(nz):
        for i in range(nx):
            a = j * (nx + 1) + i; faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    page = build(verts, faces, cols, paper)
    solid = page.modifiers.new('s', 'SOLIDIFY'); solid.thickness = .025; solid.offset = 1
    rng = random.Random(5)
    def stroke(x0, x1, z, wave, thick):
        pts = [at(x0 + (x1 - x0) * k / 40, z + wave * math.sin(k * 1.9 + rng.random())) + Vector((0, -.03, 0)) for k in range(41)]
        tube(pts, lambda t: thick, lambda t: (.045, .025, .015), ink, n=160, sides=8, flat=.4)
    for row in range(8):
        x, z = -.56, .74 - row * .17
        end = .56 if row % 4 != 3 else .1
        while x < end - .08:
            w = min(end - x, .16 + .2 * rng.random()); stroke(x, x + w, z, .022, .017); x += w + .07
    stroke(.12, .56, -.78, .05, .02)


def captain_ring():
    gold = material(.26, .12, 5, .04, 9, metal=1); gem = material(.12, .15, 3, 0, coat=1, glow=.12)
    n = 24
    band = [(.82 * math.cos(k / n * math.tau), 0, .82 * math.sin(k / n * math.tau)) for k in range(n + 1)]
    tilt = [(x, z * .45, z * .9) for x, _, z in band]
    tube(tilt, lambda t: .15, lambda t: (.86, .52, .13), gold, n=200, sides=28, closed=True)
    top = Vector((0, .40, .80))
    ball(top, (.36, .30, .2), lambda p: (.80, .46, .11), gold)
    ball(top + Vector((0, -.08, .13)), (.27, .23, .17), lambda p: (.03, .42, .2), gem)
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        ball(top + Vector((.27 * math.cos(a), -.08 + .22 * math.sin(a), .16)), (.06, .06, .08), lambda p: (.9, .56, .16), gold, sub=3)


def ring_band(mat, color, thick=.15):
    n = 24
    band = [(.82 * math.cos(k / n * math.tau), .37 * math.sin(k / n * math.tau), .74 * math.sin(k / n * math.tau)) for k in range(n + 1)]
    tube(band, lambda t: thick, color, mat, n=200, sides=28, closed=True)
    return Vector((0, .40, .80))


def blue_heart_ring():
    silver = material(.28, .15, 5, .06, 9, metal=1); gem = material(.08, .2, 3, 0, coat=1, glow=.8)
    top = ring_band(silver, lambda t: (.62, .66, .72), .13)
    ball(top, (.34, .28, .16), lambda p: (.55, .6, .68), silver)
    base = top + Vector((0, -.06, .06))
    for x, h, w, lean in ((0, .62, .17, 0), (-.19, .42, .13, -.22), (.2, .46, .13, .24), (-.05, .36, .12, -.05), (.1, .3, .11, .12)):
        y = -.12 if h < .4 else 0
        foot = base + Vector((x, y, 0)); d = Vector((lean, 0, 1)).normalized(); side = Vector((d.z, 0, -d.x))
        V, C = [], []
        for level, r in ((0, w), (.72, w * 1.05), (1, 0)):
            for k in range(6):
                a = math.tau * k / 6
                V.append(foot + d * h * level + (side * math.cos(a) + Vector((0, 1, 0)) * math.sin(a)) * r)
                C.append(mix((.01, .1, .5), (.2, .62, 1), level * .7 + .3 * (k % 2)))
        F = [(r * 6 + k, r * 6 + (k + 1) % 6, r * 6 + 6 + (k + 1) % 6, r * 6 + 6 + k) for r in (0, 1) for k in range(6)]
        build(V, F, C, gem, smooth=False)


def dead_ring():
    iron = material(.5, .4, 6, .2, 12, metal=.9); bone = material(.5, .25, 6, .12, 10); hole = material(.9, .1, 5, 0); ember = material(.4, .1, 5, 0, glow=1.6)
    top = ring_band(iron, lambda t: (.13, .13, .15), .14)
    skull = top + Vector((0, -.05, .1))
    ivory = lambda v: mix((.5, .4, .26), (.86, .8, .64), .6 + .4 * v.z)
    ball(skull + Vector((0, 0, .1)), (.36, .33, .33), ivory, bone, .04)
    ball(skull + Vector((0, -.12, -.17)), (.22, .2, .17), ivory, bone, .04)
    for s in (-1, 1):
        ball(skull + Vector((s * .145, -.27, .07)), (.1, .09, .11), lambda v: (.02, .012, .01), hole, sub=4)
        ball(skull + Vector((s * .145, -.345, .06)), (.036, .03, .036), lambda v: (.75, .05, .02), ember, sub=3)
    ball(skull + Vector((0, -.32, -.07)), (.04, .04, .06), lambda v: (.03, .02, .015), hole, sub=3)
    for k in range(-2, 3):
        ball(skull + Vector((k * .07, -.3 + abs(k) * .025, -.24)), (.031, .03, .06), lambda v: (.85, .78, .6), bone, sub=3)


def neck_cord(color, thick=.045):
    cord = material(.85, .3, 9, .2, 30)
    pts = [(math.sin(a) * .9 * (1 - .14 * math.cos(a)), .02 * math.sin(3 * a), .3 + math.cos(a) * .85) for a in [math.tau * k / 24 for k in range(25)]]
    tube(pts, lambda t, a: thick * (1 + .22 * math.sin(a * 2 + t * 260)), lambda t: color, cord, n=700, sides=12, closed=True)
    return cord, Vector((0, 0, -.55))


def castaway_charm():
    cord, low = neck_cord((.42, .3, .15))
    bone = material(.5, .25, 6, .12, 10); ivory = [(0, (.5, .38, .22)), (.3, (.78, .69, .5)), (1, (.86, .79, .63))]
    for s in (-1, 1):
        a, b = low + Vector((s * .34, -.05 * s, .12)), low + Vector((-s * .3, -.05 * s, -.62))
        tube([a, a.lerp(b, .5), b], lambda t: .07 + .05 * (abs(t - .5) * 2) ** 5, lambda t: ramp(ivory, .3 + t * .5), bone, n=60, sides=20)
        for end in (a, b):
            for q in (-1, 1):
                ball(end + Vector((q * .065, 0, .02)), (.095, .09, .09), lambda v: (.8, .71, .53), bone, .1, sub=4)
    knot = low + Vector((0, 0, -.25))
    for k in range(5):
        z = (k - 2) * .065
        ring = [(knot.x + .17 * math.cos(u), knot.y + .17 * math.sin(u), knot.z + z + .03 * math.sin(u * 2 + k)) for u in [math.tau * i / 12 for i in range(13)]]
        tube(ring, lambda t: .042, lambda t: (.46, .33, .17), cord, n=80, sides=10, closed=True, up=(0, 0, 1))
    tube([low + Vector((0, 0, .04)), knot], lambda t: .05, lambda t: (.42, .3, .15), cord, n=20, sides=12)


def toad_amulet():
    cord, low = neck_cord((.09, .07, .05))
    skin = material(.45, .3, 7, .2, 9, coat=.3); gold = material(.3, .2, 5, .06, 9, metal=1); eye = material(.12, .1, 3, 0, coat=1, glow=.5); dark = material(.3, .1, 3, 0, coat=1)
    c = low + Vector((0, 0, -.32))
    green = lambda v: mix((.03, .17, .13), (.2, .46, .16), .5 + .45 * v.z + .5 * noise.noise(v * 3))
    ball(c, (.46, .25, .34), green, skin, .05)
    ball(c + Vector((0, -.06, -.13)), (.5, .25, .2), lambda v: mix((.3, .42, .16), (.5, .55, .25), .5 - v.z), skin, .04)
    tube([c + Vector((-.45, -.18, -.03)), c + Vector((-.22, -.3, -.1)), c + Vector((0, -.325, -.08)), c + Vector((.22, -.3, -.1)), c + Vector((.45, -.18, -.03))], lambda t: .017, lambda t: (.015, .04, .03), dark, n=50, sides=10)
    for s in (-1, 1):
        at = c + Vector((s * .25, -.12, .25))
        ball(at, (.165, .15, .165), green, skin, .04, sub=4)
        ball(at + Vector((s * .01, -.08, .015)), (.12, .1, .12), lambda v: (.95, .55, .04), eye, sub=4)
        ball(at + Vector((s * .01, -.17, .015)), (.075, .02, .03), lambda v: (.01, .01, .01), dark, sub=3)
    ring = [(.12 * math.cos(u), 0, low.z + .02 + .12 * math.sin(u)) for u in [math.tau * i / 12 for i in range(13)]]
    tube(ring, lambda t: .035, lambda t: (.8, .5, .14), gold, n=70, sides=12, closed=True)


ITEMS = [rat_claw, rat_tail, koa_feather, toad_gland, toad_horn, sand_shell, black_pearl, boar_tusk, goblin_trinket, bamboo_dart, carved_bone, rune_stone, captain_page, captain_ring, blue_heart_ring, dead_ring, castaway_charm, toad_amulet]


def light(name, energy, size, place):
    data = bpy.data.lights.new(name, 'AREA'); data.shape = 'DISK'; data.energy = energy; data.size = size
    o = bpy.data.objects.new(name, data); o.location = place
    o.rotation_euler = (-Vector(place)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.collection.objects.link(o)


for item in ITEMS:
    if ONLY and item.__name__ not in ONLY:
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    item()
    bpy.context.view_layer.update()
    P = [o.matrix_world @ v.co for o in sc.objects if o.type == 'MESH' for v in o.data.vertices]
    view = Vector((.28, -1, .42)).normalized(); rot = (-view).to_track_quat('-Z', 'Y'); R, U = rot @ Vector((1, 0, 0)), rot @ Vector((0, 1, 0))
    xs, ys = [p.dot(R) for p in P], [p.dot(U) for p in P]
    cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = max(max(xs) - min(xs), max(ys) - min(ys)) * 1.1
    cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = R * (max(xs) + min(xs)) / 2 + U * (max(ys) + min(ys)) / 2 + view * 8; cam.rotation_euler = rot.to_euler()
    light('key', 250, 2.2, (-3, -4, 5)); light('rim', 130, 2, (4, 2, 3)); light('fill', 22, 4, (4, -5, 0))
    w = bpy.data.worlds.new('w'); w.use_nodes = True; sc.world = w
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.85, .9, 1, 1); bg.inputs[1].default_value = .24
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True
    sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = 256
    sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.render.filepath = f'{OUT}/{item.__name__}.png'
    bpy.ops.render.render(write_still=True)
