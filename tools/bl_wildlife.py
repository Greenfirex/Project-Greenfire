# Postaví v Blenderu drobná zvířata (ještěrka, motýl, vážka, žába, netopýr, papoušek, racek), zapeče barvy do textury a vyfotí je.
# Spuštění: blender --background --factory-startup --python bl_wildlife.py -- <složka> [lizard butterfly dragonfly frog bat parrot gull]
# Pták, žába a netopýr jsou jeden soubor se dvěma tvary: sedící má texturu v levé půlce obrázku, letící v pravé; hra podle toho kreslí jen jeden.
import bpy
import bmesh
import math
import os
import sys
import numpy as np
from mathutils import Vector, noise

ARGS = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(ARGS[0])
WANTED = ARGS[1:] or ['lizard', 'butterfly', 'dragonfly', 'frog', 'bat', 'parrot', 'gull']
TEXTURE = 512
os.makedirs(OUT, exist_ok=True)


def linear(rgb):
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb)


def hexc(text):
    return tuple(int(text[i:i + 2], 16) / 255 for i in (0, 2, 4))


def mix(a, b, t):
    t = max(0.0, min(1.0, t))
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def step(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def step_down(a, b, x):
    return 1 - step(b, a, x)


def shade(c, k):
    return tuple(max(0.0, min(1.0, x * k)) for x in c)


def catmull(rows, count):
    pts = np.array(rows, dtype=float)
    gaps = np.maximum(np.linalg.norm(np.diff(pts[:, :3], axis=0), axis=1), 1e-5)
    at = np.concatenate([[0], np.cumsum(gaps)])
    out = []
    for s in np.linspace(0, at[-1], count):
        i = int(min(len(gaps) - 1, max(0, np.searchsorted(at, s, side='right') - 1)))
        t = (s - at[i]) / gaps[i]
        p1, p2 = pts[i], pts[i + 1]
        m1 = (pts[i + 1] - pts[i - 1]) / (at[i + 1] - at[i - 1]) if i > 0 else (p2 - p1) / gaps[i]
        m2 = (pts[i + 2] - pts[i]) / (at[i + 2] - at[i]) if i + 2 < len(pts) else (p2 - p1) / gaps[i]
        h = gaps[i]
        out.append((2 * t**3 - 3 * t**2 + 1) * p1 + (t**3 - 2 * t**2 + t) * h * m1
                   + (-2 * t**3 + 3 * t**2) * p2 + (t**3 - t**2) * h * m2)
    return out


class Model:
    def __init__(self, name):
        self.name = name
        self.verts = []
        self.faces = []
        self.parts = []
        self.info = []

    def add(self, verts, faces, part, info):
        base = len(self.verts)
        self.verts += [tuple(v) for v in verts]
        self.info += info
        self.faces += [tuple(base + i for i in f) for f in faces]
        self.parts += [part] * len(faces)

    def tube(self, rows, rings, sides, part, up=(0, 0, 1), fixed_side=None):
        path = catmull(rows, rings)
        verts, faces, info = [], [], []
        for i, row in enumerate(path):
            here = Vector(row[:3])
            ahead = Vector(path[min(i + 1, rings - 1)][:3]) - Vector(path[max(i - 1, 0)][:3])
            ahead.normalize()
            side = ahead.cross(Vector(up))
            side = Vector(fixed_side) if fixed_side else side.normalized() if side.length > 1e-4 else Vector((1, 0, 0))
            top = side.cross(ahead).normalized()
            for k in range(sides):
                a = 2 * math.pi * k / sides
                c, s = math.cos(a), math.sin(a)
                verts.append(here + side * c * max(row[3], 1e-4) + top * s * max(row[4] if s > 0 else row[5], 1e-4))
                info.append((i / (rings - 1), s, c))
        for i in range(rings - 1):
            for k in range(sides):
                n = (k + 1) % sides
                a, b, c, d = i * sides + k, i * sides + n, (i + 1) * sides + n, (i + 1) * sides + k
                faces.append((a, b, c, d))
        faces.append(tuple(range(sides)))
        faces.append(tuple((rings - 1) * sides + k for k in reversed(range(sides))))
        self.add(verts, faces, part, info)

    def ball(self, center, radii, part, segs=10, rings=6):
        verts, faces, info = [], [], []
        for r in range(rings + 1):
            p = math.pi * r / rings
            for s in range(segs):
                a = 2 * math.pi * s / segs
                n = (math.sin(p) * math.cos(a), math.sin(p) * math.sin(a), math.cos(p))
                verts.append([center[i] + n[i] * radii[i] for i in range(3)])
                info.append((r / rings, n[2], n[0]))
        for r in range(rings):
            for s in range(segs):
                n = (s + 1) % segs
                faces.append((r * segs + s, (r + 1) * segs + s, (r + 1) * segs + n, r * segs + n))
        self.add(verts, faces, part, info)

    def feather(self, root, tip, width, normal, part, droop=0.0, steps=5, camber=0.18):
        root, tip, normal = Vector(root), Vector(tip), Vector(normal).normalized()
        along = tip - root
        side = along.normalized().cross(normal).normalized()
        verts, faces, info = [], [], []
        for i in range(steps + 1):
            t = i / steps
            w = width * (0.55 + 0.45 * min(1, t * 2.5)) * math.sqrt(max(0.0, 1 - max(0, (t - 0.55) / 0.45) ** 3.2))
            w = max(w, width * 0.12)
            mid = root + along * t - normal * droop * t * t
            for k in (-1, 0, 1):
                verts.append(mid + side * k * w + normal * (camber * w if k == 0 else 0))
                info.append((t, 0, k))
        for i in range(steps):
            for k in range(2):
                a = i * 3 + k
                faces.append((a, a + 3, a + 4, a + 1))
        self.add(verts, faces, part, info)


def lizard():
    m = Model('lizard')
    m.tube([
        (0, -0.300, 0.070, 0.008, 0.005, 0.005),
        (0, -0.290, 0.071, 0.020, 0.012, 0.012),
        (0, -0.262, 0.074, 0.030, 0.021, 0.017),
        (0, -0.228, 0.077, 0.041, 0.031, 0.021),
        (0, -0.195, 0.076, 0.046, 0.030, 0.023),
        (0, -0.160, 0.070, 0.036, 0.026, 0.024),
        (0, -0.115, 0.064, 0.043, 0.029, 0.029),
        (0, -0.050, 0.059, 0.055, 0.033, 0.033),
        (0, 0.020, 0.056, 0.058, 0.034, 0.034),
        (0, 0.090, 0.054, 0.051, 0.032, 0.031),
        (0, 0.150, 0.050, 0.040, 0.029, 0.027),
        (0, 0.210, 0.043, 0.030, 0.024, 0.023),
        (0, 0.320, 0.031, 0.021, 0.018, 0.018),
        (0, 0.460, 0.020, 0.013, 0.012, 0.012),
        (0, 0.600, 0.012, 0.007, 0.007, 0.007),
        (0, 0.700, 0.008, 0.002, 0.002, 0.002),
    ], 34, 12, 'body')
    for s in (-1, 1):
        m.ball((s * 0.034, -0.232, 0.092), (0.011, 0.015, 0.013), 'eye', 8, 5)
        m.tube([(s * 0.018, -0.256, 0.092, 0.006, 0.003, 0.006), (s * 0.029, -0.234, 0.100, 0.008, 0.004, 0.007),
                (s * 0.028, -0.205, 0.093, 0.006, 0.003, 0.007)], 5, 6, 'brow')
        m.tube([(s * 0.026, -0.108, 0.058, 0.023, 0.020, 0.020), (s * 0.070, -0.094, 0.066, 0.018, 0.017, 0.017),
                (s * 0.102, -0.082, 0.058, 0.014, 0.014, 0.014), (s * 0.116, -0.104, 0.034, 0.010, 0.010, 0.010),
                (s * 0.124, -0.128, 0.010, 0.010, 0.007, 0.007)], 12, 7, 'leg')
        m.tube([(s * 0.020, 0.135, 0.050, 0.026, 0.024, 0.022), (s * 0.066, 0.108, 0.064, 0.024, 0.021, 0.021),
                (s * 0.106, 0.090, 0.060, 0.018, 0.018, 0.018), (s * 0.116, 0.124, 0.038, 0.012, 0.012, 0.012),
                (s * 0.124, 0.160, 0.012, 0.010, 0.008, 0.008)], 13, 7, 'leg')
        for angle, length in ((-50, .030), (-22, .042), (5, .046), (32, .040), (62, .028)):
            a = math.radians(angle)
            x, y = s * 0.124, -0.126
            dx, dy = s * math.sin(a), -math.cos(a)
            m.tube([(x, y, 0.009, .0052, .005, .005), (x + dx * length * .55, y + dy * length * .55, 0.010, .0040, .004, .004),
                    (x + dx * length, y + dy * length, 0.003, .0012, .0012, .0012)], 4, 5, 'toe')
        for angle, length in ((-15, .034), (12, .052), (34, .062), (58, .052), (95, .032)):
            a = math.radians(angle)
            x, y = s * 0.124, 0.158
            dx, dy = s * math.sin(a), -math.cos(a)
            m.tube([(x, y, 0.010, .0056, .005, .005), (x + dx * length * .55, y + dy * length * .55, 0.011, .0042, .004, .004),
                    (x + dx * length, y + dy * length, 0.003, .0012, .0012, .0012)], 4, 5, 'toe')
    return m


BRONZE, DARK, CREAM = hexc('8a6a35'), hexc('2c2415'), hexc('e9d79a')
BELLY, TEAL, TEALDARK, MOSS = hexc('d8c99a'), hexc('1fa7a0'), hexc('0d5a66'), hexc('6f7d2f')


def paint_lizard(part, p, info):
    x, y, z = p
    if part == 'eye':
        d = info[1]
        return hexc('fff7df') if d > 0.62 and y < -0.234 else hexc('140d08')
    cells = noise.voronoi(Vector((x * 95, y * 95, z * 95)))[0]
    scale = 0.80 + 0.32 * step(0.02, 0.30, cells[1] - cells[0])
    soft = noise.noise(Vector((x * 22, y * 22, z * 22)))
    if part == 'brow':
        return shade(mix(BRONZE, MOSS, 0.3), 0.9 * scale)
    if part in ('leg', 'toe'):
        spots = step(0.15, 0.4, noise.noise(Vector((x * 55, y * 55, z * 55 + 9))))
        c = mix(mix(BRONZE, MOSS, 0.45 + soft * 0.5), DARK, spots * 0.7)
        return shade(mix(c, DARK, 0.35 if part == 'toe' else 0), scale)
    up, side = info[1], abs(info[2])
    back = mix(BRONZE, MOSS, 0.35 + soft * 0.7)
    blotch = step(0.35, 0.8, math.sin(y * 85 + soft * 2.0)) * step(-0.17, -0.13, y) * step(0.86, 0.6, 1 - side + 0.35)
    c = mix(back, DARK, blotch * 0.75)
    flank = step(0.80, 0.90, side) if up > 0 else 1
    c = mix(c, shade(DARK, 1.25), flank * 0.85)
    stripe = step(0.66, 0.74, side) * (1 - step(0.82, 0.88, side)) if up > 0 else 0
    c = mix(c, CREAM, stripe * 0.95)
    middle = (1 - step(0.05, 0.13, side)) if up > 0 else 0
    c = mix(c, CREAM, middle * 0.55 * step(-0.2, -0.15, y))
    if up < 0:
        c = mix(c, BELLY, step(0.15, 0.55, -up))
    tail = step(0.14, 0.32, y)
    ring = 0.5 + 0.5 * math.sin(y * 120)
    tail_color = mix(TEAL, TEALDARK, step(0.6, 0.95, ring) * 0.7)
    c = mix(c, tail_color, tail * (0.95 if stripe < 0.5 else 0.7))
    if y < -0.19:
        c = mix(c, mix(BRONZE, hexc('b4632a'), 0.55), 0.55 * step(-0.19, -0.24, y) if up > 0 else 0)
        mouth = step(0.10, 0.02, abs(up + 0.12)) if y < -0.212 else 0
        c = mix(c, DARK, mouth * 0.8)
    return shade(c, scale)


RED, DEEPRED, YELLOW = hexc('d3261d'), hexc('8f1213'), hexc('f3b91f')
BLUE, DEEPBLUE, GREEN = hexc('1d62c4'), hexc('123a86'), hexc('3c9a45')
FACE, BEAK, BLACK, FOOT = hexc('f1e6d8'), hexc('e9dcc0'), hexc('1b1715'), hexc('5b5148')


def head(m, cx, cy, cz, pitch):
    c, s = math.cos(pitch), math.sin(pitch)

    def at(y, z):
        return (cx, cy + y * c - z * s, cz + y * s + z * c)
    m.ball((cx, cy, cz), (0.066, 0.080, 0.070), 'head', 14, 10)

    def row(y, z, w, u, d):
        return (*at(y, z), w, u, d)
    m.tube([row(-0.045, 0.012, .034, .032, .030), row(-0.080, 0.014, .030, .028, .026), row(-0.112, 0.000, .022, .020, .018),
            row(-0.130, -0.026, .013, .012, .011), row(-0.130, -0.050, .003, .003, .003)], 10, 8, 'beak', fixed_side=(-1, 0, 0))
    m.tube([row(-0.050, -0.026, .024, .014, .016), row(-0.080, -0.032, .020, .010, .014), row(-0.102, -0.036, .009, .005, .007)], 5, 7, 'jaw', fixed_side=(-1, 0, 0))
    for side in (-1, 1):
        ex, ey, ez = side * 0.0595, *at(-0.030, 0.018)[1:]
        m.ball((cx + ex, ey, ez), (0.006, 0.0125, 0.0125), 'eye', 10, 6)
        m.ball((cx + ex + side * 0.0035, ey, ez), (0.0045, 0.0072, 0.0072), 'pupil', 8, 5)


def tail(m, root, direction, up, spread, lengths):
    direction, up = Vector(direction).normalized(), Vector(up).normalized()
    side = direction.cross(up).normalized()
    count = len(lengths)
    for i, length in enumerate(lengths):
        k = i - (count - 1) / 2
        lift = -abs(k) * 0.005
        start = Vector(root) + side * k * 0.012 + up * lift
        d = (direction + side * k * spread).normalized()
        m.feather(start, start + d * length, 0.021, up, 'tail', 0.02, 6)


def parrot_sit():
    m = Model('parrot_sit')
    m.tube([(0, -0.165, 0.475, .050, .050, .050), (0, -0.160, 0.430, .062, .060, .058), (0, -0.145, 0.365, .078, .072, .074),
            (0, -0.095, 0.290, .088, .080, .082), (0, -0.020, 0.225, .076, .070, .070), (0, 0.055, 0.180, .050, .046, .044),
            (0, 0.120, 0.150, .024, .020, .018)], 16, 14, 'body', (0, 1, 0.6))
    head(m, 0, -0.178, 0.500, math.radians(6))
    axis = Vector((0, 0.86, -0.36)).normalized()
    up = Vector((0, 0.36, 0.86)).normalized()
    tail(m, (0, 0.075, 0.185), axis, up, 0.035, [.30, .42, .50, .54, .50, .42, .30])
    for s in (-1, 1):
        out = Vector((s * 0.80, 0.25, 0.55)).normalized()
        m.tube([(s * .058, -0.150, 0.400, .012, .018, .018), (s * .082, -0.125, 0.355, .018, .050, .050),
                (s * .090, -0.070, 0.300, .018, .062, .058), (s * .080, 0.000, 0.250, .015, .052, .048),
                (s * .058, 0.075, 0.205, .010, .030, .030), (s * .040, 0.135, 0.175, .004, .010, .010)], 12, 10, 'wing')
        for i in range(6):
            t = i / 5
            root = Vector((s * (.092 - .010 * t), -0.055 + 0.035 * t, 0.300 - 0.045 * t + 0.02 * (1 - t)))
            tip = Vector((s * (.030 + .020 * t), 0.300 - 0.170 * t, 0.142 - 0.012 * t))
            m.feather(root + out * (.004 - .001 * i), tip + out * (.012 - .002 * i), .026, out, 'flight', 0, 5)
        for i in range(5):
            t = i / 4
            root = Vector((s * .092, -0.105 + 0.045 * t, 0.365 - 0.085 * t))
            tip = root + Vector((s * -.012, 0.135, -0.070))
            m.feather(root + out * .016, tip + out * .024, .025, out, 'covert', 0, 4)
        m.tube([(s * .040, -0.060, 0.225, .030, .032, .032), (s * .043, -0.055, 0.150, .024, .026, .026),
                (s * .045, -0.050, 0.085, .012, .013, .013)], 6, 8, 'thigh', (0, 1, 0))
        m.tube([(s * .045, -0.050, 0.100, .009, .009, .009), (s * .046, -0.055, 0.018, .010, .010, .010)], 3, 6, 'foot', (0, 1, 0))
        for dx, dy in ((-.35, -1), (.35, -1), (-.45, .9), (.45, .9)):
            length = .055
            x, y = s * .046, -0.055
            m.tube([(x, y, .014, .009, .009, .009), (x + dx * length * .6, y + dy * length * .6, .013, .007, .008, .008),
                    (x + dx * length, y + dy * length, .003, .002, .002, .002)], 4, 5, 'foot')
    return m


def parrot_fly():
    m = Model('parrot_fly')
    m.tube([(0, -0.250, 0.018, .046, .046, .044), (0, -0.205, 0.010, .058, .054, .056), (0, -0.135, 0.000, .074, .062, .072),
            (0, -0.050, -0.004, .076, .060, .074), (0, 0.040, 0.000, .058, .046, .054), (0, 0.120, 0.006, .034, .028, .030),
            (0, 0.170, 0.008, .014, .012, .012)], 16, 14, 'body')
    head(m, 0, -0.285, 0.026, math.radians(14))
    tail(m, (0, 0.100, 0.014), (0, 1, -0.03), (0, 0.03, 1), 0.085, [.32, .42, .50, .54, .50, .42, .32])
    for s in (-1, 1):
        m.tube([(s * .035, -0.150, 0.030, .040, .022, .022), (s * .130, -0.168, 0.036, .036, .017, .015),
                (s * .250, -0.195, 0.036, .027, .012, .010), (s * .360, -0.170, 0.032, .017, .008, .007),
                (s * .440, -0.125, 0.028, .006, .004, .004)], 10, 8, 'wing')
        for i in range(8):
            t = i / 7
            root = Vector((s * (.262 + .150 * t), -0.180 + .045 * t, 0.030 - .0016 * i))
            a = math.radians(12 + 62 * t)
            length = .270 + .055 * math.sin(math.pi * (0.25 + 0.6 * t))
            m.feather(root, root + Vector((s * math.sin(a), math.cos(a), 0)) * length, .027, (0, 0, 1), 'flight', .012, 5)
        for i in range(7):
            t = i / 6
            root = Vector((s * (.060 + .195 * t), -0.150 - .030 * t, 0.026 + .0012 * i))
            a = math.radians(-2 + 14 * t)
            m.feather(root, root + Vector((s * math.sin(a), math.cos(a), 0)) * (.225 + .035 * t), .030, (0, 0, 1), 'flight', .010, 4)
        for i in range(11):
            t = i / 10
            root = Vector((s * (.055 + .315 * t), -0.160 - .030 * math.sin(math.pi * t), 0.040 + .001 * (i % 2)))
            a = math.radians(-2 + 48 * t * t)
            m.feather(root, root + Vector((s * math.sin(a), math.cos(a), -.05)) * (.135 - .025 * t), .027, (0, 0, 1), 'covert', .004, 4)
        m.tube([(s * .030, 0.030, -0.030, .016, .016, .016), (s * .028, 0.100, -0.022, .011, .011, .011),
                (s * .026, 0.150, -0.016, .006, .006, .006)], 4, 6, 'foot')
    return m


def paint_parrot(part, p, info, fly):
    x, y, z = p
    t, up, k = info
    grain = 0.90 + 0.16 * noise.noise(Vector((x * 45, y * 45, z * 45)))
    cells = noise.voronoi(Vector((x * 38, y * 38, z * 38)))[0]
    plume = grain * (0.95 + 0.07 * step(0.0, 0.5, cells[1] - cells[0]))
    if part == 'eye':
        return hexc('f4e27a')
    if part == 'pupil':
        return BLACK
    if part == 'beak':
        return shade(mix(BEAK, BLACK, step(0.66, 0.95, t)), grain)
    if part == 'jaw':
        return shade(BLACK, 1.2)
    if part == 'foot':
        return shade(FOOT, grain)
    if part == 'head':
        cy, cz = (-0.285, 0.026) if fly else (-0.178, 0.500)
        dy, dz = y - cy, z - cz
        patch = step_down(0.046, 0.038, math.hypot((dy + 0.036) * 1.0, (dz + 0.004) * 1.15)) * step(0.022, 0.036, abs(x))
        lines = 0.86 if math.sin(dz * 520) > 0.55 and dz < 0.006 else 1.0
        return mix(shade(RED, plume), shade(FACE, lines), patch)
    if part == 'body':
        rump = step(0.03, 0.10, y)
        return shade(mix(RED, BLUE, rump if (z > 0.0 if fly else True) else rump * 0.4), plume)
    if part == 'thigh':
        return shade(RED, plume * 0.92)
    if part == 'wing':
        return shade(mix(RED, DEEPRED, 0.15), plume)
    barb = 0.94 + 0.07 * math.sin((t * 60 + abs(k) * 7))
    edge = 1 - 0.28 * step(0.55, 1.0, abs(k))
    shaft = 0.72 if abs(k) < 0.07 else 1.0
    if part == 'covert':
        c = mix(YELLOW, GREEN, step(0.60, 0.92, t))
        c = mix(RED, c, step(0.10, 0.34, t))
    elif part == 'flight':
        c = mix(BLUE, DEEPBLUE, step(0.45, 1.0, t))
    else:
        c = mix(RED, DEEPRED, step(0.2, 1.0, t) * 0.5)
        c = mix(c, BLUE, step(0.80, 0.97, t))
    return shade(c, barb * edge * shaft * grain)


def gull_head(m, cy, cz, pitch):
    c, s = math.cos(pitch), math.sin(pitch)

    def at(x, y, z):
        return (x, cy + y * c - z * s, cz + y * s + z * c)
    m.ball((0, cy, cz), (0.047, 0.062, 0.048), 'head', 14, 10)
    m.tube([(*at(0, -0.045, -0.002), .021, .019, .020), (*at(0, -0.075, -0.006), .014, .014, .015), (*at(0, -0.104, -0.010), .010, .011, .014),
            (*at(0, -0.122, -0.017), .006, .007, .009), (*at(0, -0.128, -0.028), .002, .002, .002)], 10, 8, 'beak', fixed_side=(-1, 0, 0))
    for side in (-1, 1):
        m.ball(at(side * 0.040, -0.024, 0.012), (0.006, 0.0105, 0.0105), 'eye', 10, 6)
        m.ball(at(side * 0.0435, -0.024, 0.012), (0.0045, 0.0065, 0.0065), 'pupil', 8, 5)


def gull_sit():
    m = Model('gull_sit')
    m.tube([(0, -0.200, 0.462, .038, .038, .038), (0, -0.196, 0.405, .046, .046, .044), (0, -0.160, 0.338, .070, .066, .074),
            (0, -0.080, 0.285, .091, .076, .090), (0, 0.030, 0.268, .083, .062, .078), (0, 0.130, 0.268, .052, .040, .046),
            (0, 0.215, 0.274, .020, .014, .016)], 18, 14, 'body', (0, 1, 0.6))
    gull_head(m, -0.212, 0.476, math.radians(4))
    tail(m, (0, 0.165, 0.272), (0, 1, -0.02), (0, 0.02, 1), 0.075, [.13, .15, .16, .15, .13])
    for s in (-1, 1):
        out = Vector((s * 0.72, 0.05, 0.69)).normalized()
        m.tube([(s * .056, -0.150, 0.335, .010, .016, .016), (s * .078, -0.110, 0.318, .018, .044, .046),
                (s * .082, -0.030, 0.304, .018, .054, .056), (s * .068, 0.060, 0.298, .015, .044, .044),
                (s * .044, 0.150, 0.292, .010, .026, .026), (s * .026, 0.225, 0.290, .004, .009, .009)], 14, 10, 'wing')
        for i in range(5):
            t = i / 4
            root = Vector((s * (.070 - .012 * t), 0.020 + 0.030 * t, 0.322 - 0.022 * t))
            tip = Vector((s * (.012 + .012 * t), 0.350 - 0.085 * t, 0.300 - 0.010 * t))
            m.feather(root + out * (.010 - .001 * i), tip + out * .004, .021, out, 'primary', 0, 6)
        for i in range(4):
            t = i / 3
            root = Vector((s * .084, -0.075 + 0.060 * t, 0.318 - 0.008 * t))
            m.feather(root + out * .012, root + Vector((s * -.018, 0.150, -0.018)) + out * .016, .028, out, 'covert', 0, 4)
        m.tube([(s * .036, -0.035, 0.215, .022, .024, .024), (s * .037, -0.030, 0.160, .012, .013, .013)], 4, 8, 'thigh', (0, 1, 0))
        m.tube([(s * .037, -0.030, 0.170, .0075, .0075, .0075), (s * .038, -0.022, 0.095, .0085, .0085, .0085), (s * .038, -0.034, 0.014, .0075, .0075, .0075)], 5, 6, 'foot', (0, 1, 0))
        x, y = s * .038, -0.034
        web = [(x, y + .010, .012), (x - .040, y - .066, .004), (x, y - .078, .006), (x + .040, y - .066, .004)]
        m.add(web, [(0, 1, 2), (0, 2, 3)], 'foot', [(0, 0, 0)] * 4)
    return m


def gull_fly():
    m = Model('gull_fly')
    m.tube([(0, -0.265, 0.022, .036, .036, .036), (0, -0.215, 0.012, .048, .046, .048), (0, -0.140, 0.002, .066, .056, .066),
            (0, -0.040, 0.000, .066, .052, .064), (0, 0.060, 0.004, .048, .038, .044), (0, 0.150, 0.008, .026, .020, .022),
            (0, 0.200, 0.010, .010, .008, .008)], 16, 14, 'body')
    gull_head(m, -0.292, 0.028, math.radians(6))
    tail(m, (0, 0.130, 0.010), (0, 1, -0.02), (0, 0.02, 1), 0.13, [.15, .165, .17, .175, .17, .165, .15])
    for s in (-1, 1):
        m.tube([(s * .035, -0.135, 0.026, .036, .020, .020), (s * .140, -0.175, 0.032, .032, .015, .013),
                (s * .290, -0.215, 0.034, .024, .011, .009), (s * .470, -0.180, 0.030, .016, .008, .006),
                (s * .640, -0.105, 0.026, .005, .003, .003)], 12, 8, 'wing')
        for i in range(9):
            t = i / 8
            root = Vector((s * (.300 + .320 * t), -0.200 + .085 * t * t, 0.030 - .0012 * i))
            a = math.radians(14 + 52 * t)
            length = .175 + .075 * math.sin(math.pi * (0.2 + 0.55 * t))
            m.feather(root, root + Vector((s * math.sin(a), math.cos(a), 0)) * length, .025, (0, 0, 1), 'primary', .010, 6)
        for i in range(9):
            t = i / 8
            root = Vector((s * (.055 + .240 * t), -0.140 - .055 * t, 0.026 + .0010 * i))
            a = math.radians(-2 + 14 * t)
            m.feather(root, root + Vector((s * math.sin(a), math.cos(a), 0)) * (.190 - .010 * t), .027, (0, 0, 1), 'flight', .008, 5)
        for i in range(13):
            t = i / 12
            root = Vector((s * (.050 + .450 * t), -0.150 - .055 * math.sin(math.pi * min(1, t * 1.15)), 0.038 + .001 * (i % 2)))
            a = math.radians(-2 + 40 * t * t)
            m.feather(root, root + Vector((s * math.sin(a), math.cos(a), -.05)) * (.115 - .040 * t), .028, (0, 0, 1), 'covert', .004, 4)
        m.tube([(s * .022, 0.050, -0.030, .010, .010, .010), (s * .020, 0.130, -0.020, .007, .007, .007),
                (s * .018, 0.185, -0.012, .012, .004, .004)], 4, 6, 'foot')
    return m


SNOW, MIST, SLATE, SMOKE = hexc('f1efe8'), hexc('dcdcd6'), hexc('8f9ba4'), hexc('6f7b85')
SOOT, SUNNY, ROSE = hexc('26282b'), hexc('eab02f'), hexc('d79a8c')


def paint_gull(part, p, info, fly):
    x, y, z = p
    t, up, k = info
    grain = 0.95 + 0.09 * noise.noise(Vector((x * 40, y * 40, z * 40)))
    if part == 'eye':
        return hexc('ecd873')
    if part == 'pupil':
        return BLACK
    if part == 'beak':
        spot = step(0.60, 0.68, t) * step_down(0.86, 0.80, t) * step(0.0, 0.35, -up)
        return mix(shade(SUNNY, grain), hexc('c23a22'), spot)
    if part == 'foot':
        return shade(ROSE, grain)
    if part in ('head', 'body', 'thigh'):
        c = mix(SNOW, MIST, step(-0.1, -0.8, up) * 0.6 if part != 'head' else 0)
        back = step(0.35, 0.75, up) * step(*((-0.17, -0.08) if fly else (-0.13, -0.09)), y) * step_down(0.12, 0.05, y) if part == 'body' else 0
        return shade(mix(c, SLATE, back), grain)
    if part == 'wing':
        c = mix(SLATE, SMOKE, 0.25)
        if fly:
            c = mix(c, SOOT, step(0.46, 0.60, abs(x)))
            c = mix(c, SNOW, step_down(0.0, -0.5, up) * 0.7)
        return shade(c, grain)
    barb = 0.96 + 0.05 * math.sin((t * 50 + abs(k) * 6))
    edge = 1 - 0.16 * step(0.55, 1.0, abs(k))
    if part == 'covert':
        c = mix(SLATE, shade(SLATE, 1.12), step(0.5, 1.0, t))
        if fly:
            c = mix(c, SOOT, step(0.47, 0.60, abs(x)) * 0.8)
    elif part == 'flight':
        c = mix(SLATE, SNOW, step(0.74, 0.86, t))
    elif part == 'primary':
        dark = step(0.40, 0.58, abs(x) - 0.12 + t * 0.16) if fly else step(0.40, 0.60, t)
        c = mix(SLATE, SOOT, dark)
        c = mix(c, SNOW, step(0.91, 0.96, t) * 0.9)
    else:
        c = SNOW
    return shade(c, barb * edge * grain)


def wing(m, root, outline, part, side, lift, count=11):
    edge = catmull([(x, y, lift) for x, y in outline], count)
    verts, faces, info = [], [], []
    for i, point in enumerate(edge):
        for ring in range(5):
            v = ring / 4
            x, y = root[0] + (point[0] - root[0]) * v, root[1] + (point[1] - root[1]) * v
            verts.append((side * x, y, lift + 0.012 * math.sin(math.pi * v)))
            info.append((v, i / (len(edge) - 1), 0))
    for i in range(len(edge) - 1):
        for ring in range(4):
            a = i * 5 + ring
            faces.append((a, a + 1, a + 6, a + 5) if ring else (a, a + 1, a + 6))
    m.add(verts, faces, part, info)


def butterfly():
    m = Model('butterfly')
    m.tube([(0, -0.165, 0.006, .012, .012, .012), (0, -0.140, 0.008, .024, .022, .022), (0, -0.105, 0.006, .018, .018, .018),
            (0, -0.050, 0.006, .028, .028, .026), (0, 0.020, 0.002, .020, .020, .020), (0, 0.110, -0.004, .017, .016, .016),
            (0, 0.190, -0.010, .004, .004, .004)], 12, 7, 'body')
    for s in (-1, 1):
        m.tube([(s * .010, -0.155, 0.018, .005, .005, .005), (s * .045, -0.225, 0.050, .004, .004, .004),
                (s * .080, -0.275, 0.060, .008, .008, .008)], 4, 4, 'feeler')
        wing(m, (.012, -0.055), [(.03, -.105), (.16, -.225), (.33, -.325), (.45, -.350), (.50, -.300), (.465, -.190),
                                 (.415, -.080), (.33, .005), (.17, .025), (.03, .000)], 'fore', s, .006)
        wing(m, (.012, -0.010), [(.03, -.045), (.20, -.050), (.34, .000), (.395, .095), (.365, .215), (.285, .305),
                                 (.200, .330), (.120, .270), (.060, .160), (.015, .070)], 'hind', s, -.004)
    return m


ORANGE, AMBER, INK, SPOT, SPARK = hexc('d96f1c'), hexc('e98a26'), hexc('17110e'), hexc('2f6fc4'), hexc('f6f1e4')


def paint_butterfly(part, p, info):
    if part in ('body', 'feeler'):
        return mix(INK, hexc('4a3a2e'), 0.35 if part == 'body' and info[1] > 0.3 else 0)
    v, u, _ = info
    c = mix(AMBER, ORANGE, step(0.15, 0.75, v))
    c = mix(c, shade(ORANGE, 0.55), step_down(0.28, 0.05, v))
    ribs = 7 if part == 'fore' else 6
    middle = abs((u * ribs) % 1 - 0.5)
    c = mix(c, INK, step(0.41, 0.48, middle) * step(0.38, 0.55, v))
    front = step_down(0.13, 0.04, u) if part == 'fore' else 0
    tip = step(0.62, 0.74, v) * step(0.18, 0.28, u) * step_down(0.56, 0.44, u) if part == 'fore' else 0
    rim = step(0.80, 0.86, v)
    c = mix(c, INK, max(front, tip, rim))
    if part == 'fore':
        c = mix(c, SPARK, step_down(0.055, 0.025, math.hypot(v - 0.80, (middle) * 0.30)) * step(0.15, 0.22, u) * step_down(0.62, 0.55, u))
    else:
        c = mix(c, SPOT, step_down(0.085, 0.045, math.hypot(v - 0.74, middle * 0.32)) * step(0.35, 0.42, u) * step_down(0.88, 0.80, u))
    c = mix(c, SPARK, step_down(0.035, 0.018, math.hypot(v - 0.925, middle * 0.22)))
    return c


def dragonfly():
    m = Model('dragonfly')
    m.ball((0, -0.315, 0.012), (0.040, 0.034, 0.036), 'head', 10, 6)
    for s in (-1, 1):
        m.ball((s * 0.034, -0.322, 0.024), (0.032, 0.034, 0.034), 'eye', 10, 6)
    m.tube([(0, -0.290, 0.008, .016, .016, .016), (0, -0.265, 0.012, .036, .040, .036), (0, -0.200, 0.014, .046, .054, .046),
            (0, -0.120, 0.008, .038, .042, .036), (0, -0.085, 0.002, .022, .022, .020)], 10, 9, 'body')
    m.tube([(0, -0.095, 0.004, .022, .022, .020), (0, -0.030, 0.004, .026, .025, .023), (0, 0.080, 0.006, .019, .018, .017),
            (0, 0.260, 0.006, .017, .016, .015), (0, 0.420, 0.002, .020, .018, .016), (0, 0.500, 0.000, .017, .014, .013),
            (0, 0.545, -0.002, .005, .005, .005)], 20, 8, 'tail_body')
    for s in (-1, 1):
        for y, reach in ((-0.255, -0.035), (-0.215, 0.0), (-0.175, 0.04)):
            m.tube([(s * .020, y, -.022, .006, .006, .006), (s * .062, y + reach * .6, -.040, .005, .005, .005),
                    (s * .074, y + reach, -.090, .003, .003, .003)], 4, 4, 'leg')
        wing(m, (.020, -0.205), [(.05, -.232), (.20, -.262), (.38, -.274), (.52, -.262), (.565, -.232), (.535, -.200),
                                 (.42, -.180), (.26, -.168), (.12, -.176), (.04, -.190)], 'fore', s, .050, 15)
        wing(m, (.020, -0.130), [(.05, -.152), (.20, -.160), (.37, -.152), (.49, -.126), (.525, -.090), (.485, -.056),
                                 (.35, -.026), (.19, -.016), (.09, -.044), (.035, -.100)], 'hind', s, .040, 15)
    return m


SKY, SKYDARK, GLASS, VEIN = hexc('2f86d6'), hexc('14406f'), hexc('dfe9ec'), hexc('55656d')


def paint_dragonfly(part, p, info):
    x, y, z = p
    if part == 'eye':
        return mix(hexc('1d5f86'), hexc('0e2b3f'), step(0.2, -0.6, info[1]))
    if part == 'leg':
        return hexc('1c1a18')
    if part == 'head':
        return shade(SKYDARK, 0.8)
    if part == 'body':
        stripe = step(0.35, 0.6, math.sin(info[2] * 7))
        return mix(SKY, hexc('18242c'), 0.85 * stripe)
    if part == 'tail_body':
        ring = step(0.80, 0.95, 0.5 + 0.5 * math.sin((y + 0.095) * 82))
        c = mix(SKY, SKYDARK, step(0.30, 0.52, y) * 0.35)
        return mix(c, hexc('10202c'), max(ring * 0.9, step(0.40, -0.3, info[1]) * 0.35))
    v, u, _ = info
    ribs = step(0.40, 0.48, abs((u * 9) % 1 - 0.5)) * 0.45
    cross = step(0.40, 0.48, abs((v * 9) % 1 - 0.5)) * 0.28 * step(0.2, 0.4, v)
    front = step_down(0.36, 0.30, u) * step(0.93, 0.97, v)
    mark = step(0.86, 0.90, v) * step(0.30, 0.32, u) * step_down(0.40, 0.38, u)
    return mix(mix(GLASS, VEIN, max(ribs, cross, front)), hexc('26221f'), mark)


def frog_foot(m, x, y, z, spread, length, heading, side):
    for angle in spread:
        a = math.radians(heading + angle)
        dx, dy = side * math.sin(a), -math.cos(a)
        reach = length * (1 - abs(angle) / 160)
        m.tube([(x, y, z, .020, .014, .014), (x + dx * reach * .6, y + dy * reach * .6, z * .8, .013, .010, .010),
                (x + dx * reach * .92, y + dy * reach * .92, z * .6, .018, .010, .010),
                (x + dx * reach, y + dy * reach, z * .5, .008, .005, .005)], 6, 6, 'toe')


def frog_eyes(m, y, z):
    for s in (-1, 1):
        m.ball((s * .125, y, z), (.066, .072, .066), 'lid', 12, 8)
        m.ball((s * .143, y - .010, z + .006), (.056, .060, .053), 'eye', 12, 8)
        m.ball((s * .186, y - .016, z + .008), (.016, .036, .022), 'pupil', 8, 6)


def frog_sit():
    m = Model('frog_sit')
    m.tube([(0, -0.445, 0.300, .030, .016, .016), (0, -0.420, 0.303, .110, .045, .045), (0, -0.350, 0.312, .180, .076, .080),
            (0, -0.240, 0.312, .222, .098, .122), (0, -0.090, 0.285, .226, .118, .152), (0, 0.070, 0.235, .222, .118, .138),
            (0, 0.210, 0.170, .172, .092, .094), (0, 0.320, 0.112, .075, .050, .048), (0, 0.360, 0.095, .018, .014, .014)], 24, 16, 'body')
    frog_eyes(m, -0.285, 0.392)
    for s in (-1, 1):
        m.tube([(s * .150, -0.150, 0.225, .062, .062, .062), (s * .245, -0.110, 0.175, .048, .048, .048),
                (s * .262, -0.160, 0.095, .034, .034, .034), (s * .232, -0.215, 0.025, .030, .022, .022)], 10, 8, 'arm')
        frog_foot(m, s * .232, -0.215, .020, (-42, -8, 26, 60), .110, 12, s)
        m.tube([(s * .110, 0.235, 0.150, .076, .078, .074), (s * .230, 0.120, 0.165, .080, .086, .080),
                (s * .322, -0.030, 0.160, .052, .056, .052)], 10, 9, 'thigh')
        m.tube([(s * .318, -0.045, 0.150, .048, .050, .048), (s * .318, 0.110, 0.105, .052, .050, .048),
                (s * .262, 0.270, 0.055, .032, .032, .032)], 9, 8, 'shin')
        m.tube([(s * .258, 0.280, 0.046, .030, .026, .026), (s * .322, 0.140, 0.026, .030, .022, .020),
                (s * .350, 0.040, 0.020, .032, .018, .016)], 7, 7, 'shin')
        frog_foot(m, s * .350, 0.040, .018, (-34, -12, 10, 32, 56), .165, 18, s)
    return m


def frog_fly():
    m = Model('frog_fly')
    m.tube([(0, -0.480, 0.215, .030, .016, .016), (0, -0.455, 0.215, .108, .045, .045), (0, -0.385, 0.215, .176, .074, .076),
            (0, -0.270, 0.208, .214, .092, .106), (0, -0.110, 0.195, .206, .098, .120), (0, 0.060, 0.182, .182, .092, .104),
            (0, 0.220, 0.172, .130, .072, .076), (0, 0.330, 0.166, .055, .040, .040), (0, 0.365, 0.165, .014, .012, .012)], 24, 16, 'body')
    frog_eyes(m, -0.315, 0.290)
    for s in (-1, 1):
        m.tube([(s * .150, -0.190, 0.150, .056, .056, .056), (s * .235, -0.250, 0.110, .042, .042, .042),
                (s * .225, -0.370, 0.085, .028, .026, .026)], 8, 8, 'arm')
        frog_foot(m, s * .225, -0.370, .085, (-42, -8, 26, 60), .100, 6, s)
        m.tube([(s * .085, 0.255, 0.165, .070, .070, .070), (s * .175, 0.390, 0.160, .066, .068, .066),
                (s * .215, 0.520, 0.150, .042, .044, .042)], 10, 9, 'thigh')
        m.tube([(s * .213, 0.505, 0.150, .042, .042, .042), (s * .180, 0.650, 0.140, .044, .042, .042),
                (s * .145, 0.790, 0.128, .026, .026, .026)], 9, 8, 'shin')
        m.tube([(s * .145, 0.780, 0.128, .026, .022, .022), (s * .175, 0.900, 0.112, .026, .018, .018)], 4, 7, 'shin')
        frog_foot(m, s * .175, 0.900, .110, (-24, -8, 8, 24), .150, 172, s)
    return m


LEAF, LEAFDARK, CREAMY = hexc('6fa02c'), hexc('2f4a16'), hexc('ddd9b4')


def paint_frog(part, p, info):
    x, y, z = p
    if part == 'eye':
        return mix(hexc('d9a32a'), hexc('7a4a12'), step(0.5, -0.4, info[1]))
    if part == 'pupil':
        return hexc('0d0b09')
    soft = noise.noise(Vector((abs(x) * 9, y * 9, z * 9)))
    warts = noise.voronoi(Vector((x * 26, y * 26, z * 26)))[0]
    grain = 0.90 + 0.16 * step(0.05, 0.40, warts[0])
    c = mix(LEAF, LEAFDARK, 0.18 + 0.5 * max(0.0, soft))
    spots = noise.voronoi(Vector((x * 8 + 3, y * 7, z * 7)))[0]
    blotch = step_down(0.36, 0.26, spots[0])
    if part == 'body':
        up, side = info[1], abs(info[2])
        c = mix(c, LEAFDARK, blotch * 0.85 * step(0.0, 0.3, up))
        c = mix(c, hexc('a9c24a'), step_down(0.10, 0.04, side) * 0.6 * step(0.2, 0.5, up))
        c = mix(c, CREAMY, step(-0.10, -0.45, up))
        mouth = step_down(0.10, 0.03, abs(up + 0.16)) * step_down(-0.26, -0.32, y)
        c = mix(c, shade(LEAFDARK, 0.6), mouth * 0.9)
    elif part in ('thigh', 'shin', 'arm'):
        bands = step(0.35, 0.75, math.sin(y * 46 + soft * 2))
        c = mix(c, LEAFDARK, bands * 0.75 * step(-0.3, 0.2, info[1]))
        c = mix(c, CREAMY, step(-0.45, -0.85, info[1]) * 0.7)
    elif part == 'toe':
        c = mix(c, hexc('a58a4c'), 0.35)
    return shade(c, grain)


BAT_EDGE = [(.045, -.105), (.13, -.150), (.225, -.205), (.36, -.200), (.50, -.135), (.62, -.020), (.525, .020), (.455, .150),
            (.375, .060), (.300, .190), (.215, .090), (.130, .185), (.045, .110)]


def bat_head(m, cy, cz, facing, down):
    f, d = Vector(facing).normalized(), Vector(down).normalized()
    top = -d

    def at(x, forward, rise):
        v = Vector((x, cy, cz)) + f * forward + top * rise
        return tuple(v)
    m.ball((0, cy, cz), (.056, .056, .054), 'head', 12, 8)
    m.tube([(*at(0, .030, -.008), .034, .030, .028), (*at(0, .064, -.014), .024, .020, .020), (*at(0, .078, -.012), .010, .010, .010)], 5, 8, 'snout', tuple(top))
    for s in (-1, 1):
        m.ball(at(s * .034, .040, .016), (.009, .009, .009), 'eye', 6, 5)
        m.tube([(*at(s * .030, -.004, .034), .030, .010, .010), (*at(s * .046, -.010, .082), .028, .008, .008),
                (*at(s * .062, -.016, .134), .004, .004, .004)], 7, 7, 'ear', tuple(f))


def bat_fly():
    m = Model('bat_fly')
    m.tube([(0, -0.170, 0.012, .034, .034, .034), (0, -0.120, 0.006, .058, .054, .056), (0, -0.030, 0.000, .062, .052, .058),
            (0, 0.070, 0.000, .042, .036, .038), (0, 0.130, 0.000, .012, .010, .010)], 12, 11, 'body')
    bat_head(m, -0.205, 0.024, (0, -1, -0.1), (0, 0, -1))
    for s in (-1, 1):
        wing(m, (.045, -0.030), BAT_EDGE, 'membrane', s, .012, 37)
        m.tube([(s * .045, -.100, .016, .012, .012, .012), (s * .225, -.203, .018, .010, .010, .010)], 4, 6, 'bone')
        for tip in ((.61, -.022), (.452, .142), (.299, .180)):
            m.tube([(s * .225, -.200, .018, .009, .009, .009), (s * (.225 + tip[0]) / 2, (-.200 + tip[1]) / 2 - .012, .020, .007, .007, .007),
                    (s * tip[0], tip[1], .012, .003, .003, .003)], 6, 5, 'bone')
        m.tube([(s * .024, 0.095, -.012, .011, .011, .011), (s * .034, 0.165, -.014, .005, .005, .005)], 3, 5, 'foot')
    return m


def bat_sit():
    m = Model('bat_sit')
    m.tube([(0, 0.010, -0.075, .024, .022, .022), (0, 0.004, -0.130, .056, .050, .050), (0, -0.004, -0.230, .074, .062, .062),
            (0, -0.010, -0.330, .064, .056, .056), (0, -0.012, -0.390, .036, .034, .034)], 12, 12, 'body', (0, 1, 0))
    bat_head(m, -0.016, -0.420, (0, -1, -0.25), (0, -0.2, 1))
    for s in (-1, 1):
        m.tube([(s * .022, 0.006, 0.000, .006, .006, .006), (s * .024, 0.006, -0.050, .009, .009, .009), (s * .030, 0.004, -0.110, .014, .014, .014)], 5, 6, 'foot', (0, 1, 0))
        m.tube([(s * .022, 0.012, -0.070, .012, .030, .030), (s * .062, -0.014, -0.150, .020, .060, .056), (s * .074, -0.024, -0.260, .022, .068, .058),
                (s * .060, -0.030, -0.360, .018, .050, .044), (s * .040, -0.036, -0.425, .006, .016, .016)], 12, 10, 'fold', (0, 1, 0))
        m.tube([(s * .056, -0.052, -0.415, .009, .009, .009), (s * .066, -0.080, -0.270, .008, .008, .008), (s * .034, -0.050, -0.110, .005, .005, .005)], 7, 5, 'bone', (0, 1, 0))
    return m


FUR, FURDARK, SKIN = hexc('a07450'), hexc('553c2f'), hexc('866052')


def paint_bat(part, p, info):
    x, y, z = p
    fur = 0.84 + 0.30 * noise.noise(Vector((x * 70, y * 34, z * 34)))
    if part == 'eye':
        return hexc('0b0908')
    if part in ('head', 'body'):
        return shade(mix(FUR, hexc('c79c72'), step(-0.1, -0.8, info[1]) * 0.5), fur)
    if part == 'snout':
        return shade(FURDARK, 1.1)
    if part == 'ear':
        return shade(mix(SKIN, hexc('b98272'), step(0.0, 0.7, info[1])), 1.0)
    if part in ('bone', 'foot'):
        return shade(mix(SKIN, FUR, 0.45), 1.1)
    if part == 'fold':
        return shade(SKIN, 0.82 + 0.20 * math.sin(math.atan2(x, y) * 9) * 0.5 + 0.1)
    v, u, _ = info
    c = mix(shade(SKIN, 1.05), FURDARK, step(0.25, 1.0, v) * 0.55)
    return shade(c, 0.92 + 0.14 * noise.noise(Vector((x * 18, y * 18, 0))))


def build(model, paint):
    mesh = bpy.data.meshes.new(model.name)
    mesh.from_pydata(model.verts, [], model.faces)
    names = sorted(set(model.parts))
    part_attr = mesh.attributes.new('part', 'INT', 'FACE')
    part_attr.data.foreach_set('value', [names.index(p) for p in model.parts])
    info_attr = mesh.attributes.new('info', 'FLOAT_VECTOR', 'POINT')
    info_attr.data.foreach_set('vector', [c for row in model.info for c in row])
    obj = bpy.data.objects.new(model.name, mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)

    sheets = {names.index(n) for n in names if n in ('flight', 'covert', 'tail', 'fore', 'hind', 'primary', 'membrane')}
    bm = bmesh.new()
    bm.from_mesh(mesh)
    layer = bm.faces.layers.int['part']
    solid = [f for f in bm.faces if f[layer] not in sheets]
    bmesh.ops.recalc_face_normals(bm, faces=solid)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    for f in bm.faces:
        f.smooth = True
        if f[layer] in sheets and f.normal.z < 0 and model.name in ('parrot_fly', 'gull_fly', 'butterfly', 'dragonfly', 'bat_fly'):
            f.normal_flip()
    bm.to_mesh(mesh)
    bm.free()

    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.006)
    bpy.ops.object.mode_set(mode='OBJECT')

    dense = obj.copy()
    dense.data = mesh.copy()
    bpy.context.collection.objects.link(dense)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = dense
    dense.select_set(True)
    mod = dense.modifiers.new('dense', 'SUBSURF')
    mod.subdivision_type = 'SIMPLE'
    mod.levels = 4
    bpy.ops.object.modifier_apply(modifier='dense')
    data = dense.data
    colors = data.color_attributes.new('paint', 'FLOAT_COLOR', 'CORNER')
    parts = data.attributes['part'].data
    infos = data.attributes['info'].data
    values = np.ones(len(data.loops) * 4, dtype=np.float32)
    cache = {}
    for poly in data.polygons:
        part = parts[poly.index].value
        for li in poly.loop_indices:
            vi = data.loops[li].vertex_index
            key = (vi, part)
            if key not in cache:
                cache[key] = linear(paint(names[part], data.vertices[vi].co, infos[vi].vector))
            values[li * 4:li * 4 + 3] = cache[key]
    colors.data.foreach_set('color', values)

    image = bpy.data.images.new(model.name + '_color', TEXTURE, TEXTURE)
    mat = bpy.data.materials.new('bake')
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    output = nodes.new('ShaderNodeOutputMaterial')
    emit = nodes.new('ShaderNodeEmission')
    attr = nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'paint'
    target = nodes.new('ShaderNodeTexImage')
    target.image = image
    nodes.active = target
    links.new(attr.outputs[0], emit.inputs[0])
    links.new(emit.outputs[0], output.inputs[0])
    data.materials.clear()
    data.materials.append(mat)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 4
    scene.render.bake.margin = 6
    bpy.ops.object.bake(type='EMIT')
    bpy.data.objects.remove(dense)

    final = bpy.data.materials.new(model.name + 'Mat')
    final.use_nodes = True
    final.use_backface_culling = False
    bsdf = next(n for n in final.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Roughness'].default_value = 0.62
    bsdf.inputs['Metallic'].default_value = 0
    tex = final.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image = image
    final.node_tree.links.new(tex.outputs[0], bsdf.inputs['Base Color'])
    mesh.materials.clear()
    mesh.materials.append(final)
    obj['image'] = image.name
    mesh.attributes.remove(mesh.attributes['part'])
    mesh.attributes.remove(mesh.attributes['info'])
    image.filepath_raw = os.path.join(OUT, model.name + '.png')
    image.file_format = 'PNG'
    image.save()
    return obj


def export(obj):
    mesh = obj.data
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, obj.name + '.glb'), use_selection=True, export_format='GLB',
                              export_image_format='WEBP', export_image_quality=88, export_yup=True)
    tris = sum(len(p.vertices) - 2 for p in mesh.polygons)
    print('MODEL', obj.name, 'trojúhelníků', tris, 'rozměr', [round(v, 3) for v in obj.dimensions])


def join_side_by_side(left, right, name):
    sheet = bpy.data.images.new(name + '_color', TEXTURE * 2, TEXTURE)
    halves = [np.array(bpy.data.images[o['image']].pixels[:]).reshape(TEXTURE, TEXTURE, 4) for o in (left, right)]
    sheet.pixels = np.concatenate(halves, axis=1).ravel().tolist()
    sheet.filepath_raw = os.path.join(OUT, name + '.png')
    sheet.file_format = 'PNG'
    sheet.save()
    for shift, obj in ((0, left), (0.5, right)):
        for loop in obj.data.uv_layers.active.data:
            loop.uv = (loop.uv[0] * 0.5 + shift, loop.uv[1])
    material = left.data.materials[0]
    next(n for n in material.node_tree.nodes if n.type == 'TEX_IMAGE').image = sheet
    right.data.materials[0] = material
    bpy.ops.object.select_all(action='DESELECT')
    right.select_set(True)
    left.select_set(True)
    bpy.context.view_layer.objects.active = left
    bpy.ops.object.join()
    left.name = name
    return left


def photograph(obj, views):
    scene = bpy.context.scene
    scene.cycles.samples = 16
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 900, 640
    scene.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.72, 0.85, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.6
    scene.world = world
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 2.6
    sun.data.angle = 0.05
    sun.rotation_euler = (math.radians(38), math.radians(18), math.radians(-30))
    bpy.context.collection.objects.link(sun)
    low = min((obj.matrix_world @ Vector(c)).z for c in obj.bound_box)
    bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, low - (0.25 if 'fly' in obj.name else 0)))
    ground = bpy.context.object
    sand = bpy.data.materials.new('sand')
    sand.use_nodes = True
    next(n for n in sand.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (0.42, 0.33, 0.20, 1)
    ground.data.materials.append(sand)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    bpy.context.collection.objects.link(cam)
    scene.camera = cam
    cam.data.lens = 60
    center = sum((obj.matrix_world @ Vector(c) for c in obj.bound_box), Vector()) / 8
    for name, direction, distance in views:
        d = Vector(direction).normalized()
        cam.location = center + d * distance
        cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = os.path.join(OUT, f'{obj.name}_{name}.png')
        bpy.ops.render.render(write_still=True)
    for extra in (sun, ground, cam):
        bpy.data.objects.remove(extra)


BUILDERS = {
    'lizard': (lizard, paint_lizard),
    'butterfly': (butterfly, paint_butterfly),
    'dragonfly': (dragonfly, paint_dragonfly),
    'frog_sit': (frog_sit, paint_frog),
    'frog_fly': (frog_fly, paint_frog),
    'bat_sit': (bat_sit, paint_bat),
    'bat_fly': (bat_fly, paint_bat),
    'parrot_sit': (parrot_sit, lambda a, b, c: paint_parrot(a, b, c, False)),
    'parrot_fly': (parrot_fly, lambda a, b, c: paint_parrot(a, b, c, True)),
    'gull_sit': (gull_sit, lambda a, b, c: paint_gull(a, b, c, False)),
    'gull_fly': (gull_fly, lambda a, b, c: paint_gull(a, b, c, True)),
}
VIEWS = [
    ('front', (-1.0, -1.1, 0.65), 2.0),
    ('top', (-0.35, -0.35, 1.0), 2.8),
]


def make(name):
    shape, paint = BUILDERS[name]
    obj = build(shape(), paint)
    photograph(obj, VIEWS)
    return obj


for wanted in WANTED:
    for old in list(bpy.data.objects):
        bpy.data.objects.remove(old)
    if wanted + '_sit' in BUILDERS:
        sitting = make(wanted + '_sit')
        sitting.hide_render = True
        export(join_side_by_side(sitting, make(wanted + '_fly'), wanted))
    else:
        export(make(wanted))
