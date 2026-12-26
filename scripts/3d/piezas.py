"""Piezas 3D de la portada, modeladas y renderizadas con Blender (solo para generarlas; la web usa las imágenes).
   python -m venv v && v/bin/pip install bpy pillow
   v/bin/python scripts/3d/piezas.py CARPETA silla|iconos [tamaño] [muestras] [vistas o iconos separados por comas]
Salen PNG con fondo transparente; scripts/3d/juntar.py los pasa a public/portada/."""
import math, os, sys
import bpy
from mathutils import Vector

OUT, WHAT = sys.argv[1], sys.argv[2]
SIZE = int(sys.argv[3]) if len(sys.argv) > 3 else 480
SAMPLES = int(sys.argv[4]) if len(sys.argv) > 4 else 48
ONLY = sys.argv[5].split(',') if len(sys.argv) > 5 else None
VIEWS = 36  # la silla, una vuelta entera
SWING = 14


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 6
    sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = SIZE
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.05, 0.045, 0.06, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 1.0


def mat(name, color, metal=0.0, rough=0.4, coat=0.0, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.12
    if emit:
        b.inputs['Emission Color'].default_value = (*color, 1)
        b.inputs['Emission Strength'].default_value = emit
    return m


def finish(o, m, bevel=0.0, smooth=True, parent=None, subdiv=0):
    o.data.materials.append(m)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments, b.limit_method = bevel, 6, 'ANGLE'
    if subdiv:
        s = o.modifiers.new('s', 'SUBSURF')
        s.levels = s.render_levels = subdiv
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
    if parent:
        o.parent = parent
    return o


def box(size, loc, m, bevel=0.05, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o, m, bevel, parent=parent)


def cyl(r, h, loc, m, bevel=0.02, rot=(0, 0, 0), parent=None, r2=None, verts=64):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=loc, rotation=rot, vertices=verts)
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=h, location=loc, rotation=rot, vertices=verts)
    return finish(bpy.context.object, m, bevel, parent=parent)


def ball(r, loc, m, scale=(1, 1, 1), parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=48, ring_count=24)
    o = bpy.context.object
    o.scale = scale
    return finish(o, m, parent=parent)


def torus(R, r, loc, m, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=loc, rotation=rot, major_segments=72, minor_segments=18)
    return finish(bpy.context.object, m, parent=parent)


def tube(points, r, m, parent=None, cyclic=False):
    c = bpy.data.curves.new('t', 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.resolution_u, c.use_fill_caps = '3D', r, 6, 12, True
    s = c.splines.new('BEZIER')
    s.bezier_points.add(len(points) - 1)
    for bp, p in zip(s.bezier_points, points):
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
    s.use_cyclic_u = cyclic
    o = bpy.data.objects.new('t', c)
    bpy.context.collection.objects.link(o)
    c.materials.append(m)
    if parent:
        o.parent = parent
    return o


def shape(pts, depth, m, bevel=0.06, rot=(math.pi / 2, 0, 0), loc=(0, 0, 0), parent=None, holes=(), smooth=False):
    """Silueta plana con grosor (estrella, luna, bocadillo...), de pie y mirando a la cámara"""
    c = bpy.data.curves.new('s', 'CURVE')
    c.dimensions, c.fill_mode, c.extrude, c.bevel_depth, c.bevel_resolution = '2D', 'BOTH', depth / 2, bevel, 6
    for ring in (pts, *holes):
        s = c.splines.new('POLY')
        s.points.add(len(ring) - 1)
        for sp, p in zip(s.points, ring):
            sp.co = (*p, 0, 1)
        s.use_cyclic_u = True
    o = bpy.data.objects.new('s', c)
    bpy.context.collection.objects.link(o)
    o.rotation_euler, o.location = rot, loc
    c.materials.append(m)
    if parent:
        o.parent = parent
    return o


def empty():
    o = bpy.data.objects.new('g', None)
    bpy.context.collection.objects.link(o)
    return o


def light(loc, power, color, size, target=(0, 0, 0)):
    l = bpy.data.lights.new('l', 'AREA')
    l.energy, l.color, l.size = power, color, size
    o = bpy.data.objects.new('l', l)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(o)


def camera(loc, target, lens=70):
    c = bpy.data.cameras.new('c')
    c.lens = lens
    o = bpy.data.objects.new('c', c)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(o)
    bpy.context.scene.camera = o


def render(name):
    bpy.context.scene.render.filepath = os.path.join(OUT, name + '.png')
    bpy.ops.render.render(write_still=True)


ORANGE, COPPER = (1.0, 0.16, 0.015), (0.95, 0.42, 0.2)


def chair():
    """Silla de barbería: cuero negro, ribete naranja y metal cobrizo"""
    g = empty()
    leather = mat('cuero', (0.022, 0.017, 0.016), rough=0.36, coat=0.35)
    seat_m = mat('asiento', (0.62, 0.085, 0.012), rough=0.38, coat=0.3)
    metal = mat('metal', COPPER, metal=1, rough=0.2)
    steel = mat('acero', (0.75, 0.72, 0.7), metal=1, rough=0.16)
    k = dict(parent=g)
    # Pie
    cyl(0.92, 0.09, (0, 0, 0.045), steel, 0.04, **k)
    cyl(0.8, 0.07, (0, 0, 0.12), leather, 0.03, **k)
    cyl(0.34, 0.16, (0, 0, 0.22), metal, 0.03, r2=0.2, **k)
    cyl(0.15, 0.75, (0, 0, 0.55), steel, 0.01, **k)
    cyl(0.22, 0.32, (0, 0, 0.88), metal, 0.03, **k)
    box((0.95, 0.9, 0.09), (0, 0, 1.06), metal, 0.035, **k)
    # Asiento, respaldo acolchado y cabecero (mira hacia -Y)
    box((1.22, 1.2, 0.3), (0, -0.04, 1.26), leather, 0.13, **k)
    box((1.04, 1.06, 0.2), (0, -0.06, 1.4), seat_m, 0.095, **k)
    tilt = math.radians(-11)
    box((1.2, 0.24, 1.36), (0, 0.66, 2.06), leather, 0.115, (tilt, 0, 0), **k)
    for i in range(4):  # canales del respaldo
        z = 1.62 + i * 0.29
        box((0.98, 0.17, 0.28), (0, 0.44 + (z - 1.62) * 0.194, z), seat_m, 0.082, (tilt, 0, 0), **k)
    for x in (-0.16, 0.16):
        cyl(0.028, 0.5, (x, 0.83, 2.86), steel, 0.005, (tilt, 0, 0), **k)
    box((0.62, 0.2, 0.3), (0, 0.85, 3.06), leather, 0.095, (tilt, 0, 0), **k)
    # Brazos
    for x in (-1, 1):
        tube([(x * 0.68, 0.62, 1.2), (x * 0.74, 0.6, 1.72), (x * 0.74, 0.1, 1.84), (x * 0.74, -0.5, 1.8), (x * 0.7, -0.56, 1.2)], 0.04, metal, **k)
        box((0.2, 0.92, 0.13), (x * 0.74, 0.0, 1.9), leather, 0.06, (math.radians(-2), 0, 0), **k)
        cyl(0.075, 0.05, (x * 0.74, -0.5, 1.9), metal, 0.015, (math.pi / 2, 0, 0), **k)
    # Reposapiés
    for x in (-0.36, 0.36):
        tube([(x, -0.5, 1.1), (x, -0.82, 0.98), (x, -1.02, 0.6), (x, -1.2, 0.44)], 0.032, steel, **k)
    box((0.92, 0.36, 0.06), (0, -1.2, 0.43), metal, 0.028, (math.radians(16), 0, 0), **k)
    box((0.8, 0.26, 0.04), (0, -1.21, 0.475), leather, 0.018, (math.radians(16), 0, 0), **k)
    # Palanca
    tube([(0.1, 0.2, 0.86), (0.55, 0.45, 0.88), (0.86, 0.6, 1.0)], 0.022, steel, **k)
    ball(0.055, (0.88, 0.61, 1.01), seat_m, **k)
    return g


def star(n=5, R=1.0, r=0.5):
    return [((R if i % 2 == 0 else r) * math.sin(math.pi * i / n), (R if i % 2 == 0 else r) * math.cos(math.pi * i / n)) for i in range(2 * n)]


def rrect(w, h, r, n=10):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        pts += [(cx + r * math.cos(math.radians(a0 + 90 * i / n)), cy + r * math.sin(math.radians(a0 + 90 * i / n))) for i in range(n + 1)]
    return pts


def icon(name):
    org = mat('naranja', ORANGE, rough=0.3, coat=0.6)
    cream = mat('crema', (0.86, 0.72, 0.58), rough=0.4, coat=0.25)
    dark = mat('oscuro', (0.03, 0.022, 0.022), rough=0.28, coat=0.8)
    cop = mat('cobre', COPPER, metal=1, rough=0.2)
    g = empty()
    k = dict(parent=g)
    rx = (math.pi / 2, 0, 0)
    if name == 'noche':  # luna con estrellas
        pts = [(math.cos(a), math.sin(a)) for a in [math.radians(40 + 280 * i / 60) for i in range(61)]]
        c2, r2 = (0.5, 0.0), None
        r2 = math.dist(pts[0], c2)
        a1, a0 = math.atan2(pts[0][1], pts[0][0] - 0.5), math.atan2(pts[-1][1], pts[-1][0] - 0.5) + 2 * math.pi
        pts += [(0.5 + r2 * math.cos(a0 + (a1 - a0) * i / 40), r2 * math.sin(a0 + (a1 - a0) * i / 40)) for i in range(1, 40)]
        shape(pts, 0.24, cream, 0.09, loc=(-0.1, 0, 0), **k)
        shape(star(4, 0.34, 0.13), 0.08, org, 0.035, loc=(0.62, -0.05, 0.22), **k)
        shape(star(4, 0.2, 0.08), 0.06, org, 0.025, loc=(0.3, -0.05, -0.26), **k)
        g.rotation_euler = (0, 0, 0.45)
    elif name == 'mensaje':  # bocadillo con visto
        shape(rrect(2.0, 1.45, 0.42), 0.26, org, 0.07, loc=(0, 0, 0.12), **k)
        shape([(-0.62, -0.5), (-0.1, -0.5), (-0.66, -0.98)], 0.26, org, 0.07, **k)
        a, b, c = (-0.46, -0.27, 0.14), (-0.13, -0.27, -0.18), (0.5, -0.27, 0.46)
        for p, q in ((a, b), (b, c)):
            tube([p, q], 0.105, cream, **k)
        for p in (a, b, c):
            ball(0.105, p, cream, **k)
        g.rotation_euler = (0, 0, -0.42)
    elif name == 'campana':
        from mathutils.geometry import interpolate_bezier
        prof = [(0.0, 0.92), (0.24, 0.88), (0.46, 0.7), (0.56, 0.4), (0.6, 0.0), (0.7, -0.32), (0.92, -0.56), (0.92, -0.66), (0.0, -0.66)]
        fine = []  # perfil suavizado
        for i in range(len(prof) - 3):
            a, b = Vector((*prof[i], 0)), Vector((*prof[i + 1], 0))
            before, after = Vector((*prof[max(0, i - 1)], 0)), Vector((*prof[i + 2], 0))
            fine += [tuple(v)[:2] for v in interpolate_bezier(a, a + (b - before) / 6, b - (after - a) / 6, b, 8)][:-1]
        prof = fine + prof[-3:]
        me = bpy.data.meshes.new('c')
        me.from_pydata([(x, 0, z) for x, z in prof], [(i, i + 1) for i in range(len(prof) - 1)], [])
        o = bpy.data.objects.new('c', me)
        bpy.context.collection.objects.link(o)
        s = o.modifiers.new('w', 'SCREW')
        s.steps = s.render_steps = 72
        s.use_merge_vertices = True
        s.use_smooth_shade = True
        s.use_normal_calculate = True
        finish(o, org, smooth=False, parent=g)
        torus(0.9, 0.075, (0, 0, -0.6), cop, **k)
        ball(0.24, (0, 0, -0.8), cream, **k)
        torus(0.17, 0.06, (0, 0, 1.05), cop, rx, **k)
        g.rotation_euler = (0.1, 0.32, 0)
    elif name == 'local':  # fachada con toldo
        box((1.8, 0.9, 1.3), (0, 0.1, -0.35), cream, 0.05, **k)
        box((0.52, 0.1, 0.9), (0.45, -0.37, -0.52), dark, 0.03, **k)
        box((0.78, 0.1, 0.62), (-0.38, -0.37, -0.3), dark, 0.03, **k)
        ball(0.04, (0.28, -0.44, -0.52), cop, **k)
        for i in range(5):
            m = org if i % 2 == 0 else cream
            x = (i - 2) * 0.42
            box((0.42, 0.8, 0.1), (x, -0.42, 0.42), m, 0.03, (math.radians(24), 0, 0), **k)
            cyl(0.21, 0.09, (x, -0.79, 0.24), m, 0.03, rx, **k)
        box((1.5, 0.16, 0.32), (0, -0.1, 0.84), dark, 0.06, **k)
        box((0.8, 0.05, 0.07), (0, -0.19, 0.84), org, 0.02, **k)
        box((2.05, 1.3, 0.1), (0, 0, -1.02), dark, 0.04, **k)
        g.rotation_euler = (0, 0, -0.5)
    elif name == 'estrella':
        shape(star(5, 1.05, 0.5), 0.2, org, 0.13, **k)
        shape(star(5, 0.34, 0.16), 0.1, cream, 0.05, loc=(1.0, 0.0, 0.72), **k)
        shape(star(5, 0.24, 0.11), 0.08, cream, 0.04, loc=(-1.0, 0.0, -0.62), **k)
        g.rotation_euler = (0, 0.12, 0.45)
    elif name == 'cupon':
        def ticket():
            w, h, r = 2.1, 1.15, 0.2
            p = [(-w / 2, -h / 2), (w / 2, -h / 2)]
            p += [(w / 2 - r * math.sin(math.pi * i / 12), -r * math.cos(math.pi * i / 12)) for i in range(13)]
            p += [(w / 2, h / 2), (-w / 2, h / 2)]
            p += [(-w / 2 + r * math.sin(math.pi * i / 12), r * math.cos(math.pi * i / 12)) for i in range(13)]
            return p
        shape(ticket(), 0.08, dark, 0.05, (math.pi / 2, 0.28, 0), (0.08, 0.3, 0.1), **k)
        shape(ticket(), 0.08, org, 0.05, (math.pi / 2, -0.12, 0), (0, 0, -0.05), **k)
        f = empty(); f.parent = g; f.rotation_euler = (0, -0.12, 0); f.location = (0, -0.1, -0.05)
        for z in (-0.36, -0.12, 0.12, 0.36):
            box((0.04, 0.03, 0.12), (0.45, 0, z), cream, 0.012, parent=f)
        for x, z in ((-0.62, 0.2), (-0.14, -0.2)):
            torus(0.14, 0.05, (x, 0, z), cream, rx, parent=f)
        tube([(-0.62, 0, -0.32), (-0.14, 0, 0.32)], 0.05, cream, parent=f)
        g.rotation_euler = (0, 0, -0.4)
    elif name == 'numeros':
        for i, (h, m) in enumerate(((0.6, cream), (0.98, cream), (1.36, cream), (1.85, org))):
            box((0.36, 0.36, h), (-0.78 + i * 0.48, 0, -0.9 + h / 2), m, 0.06, **k)
        box((2.2, 0.75, 0.1), (-0.05, 0, -0.97), dark, 0.04, **k)
        for i in range(3):
            cyl(0.25, 0.09, (-0.62 + 0.03 * i, -0.62, -0.92 + i * 0.1), cop, 0.025, **k)
        cyl(0.25, 0.09, (-0.02, -0.7, -0.74), cop, 0.025, (1.25, 0, 0.4), **k)
        g.rotation_euler = (0, 0, -0.5)
    elif name == 'equipo':
        for x, y, z, s, m, h in ((-0.72, 0.4, -0.08, 0.8, cream, cop), (0.72, 0.4, -0.08, 0.8, cream, cop), (0, -0.2, -0.05, 1.0, org, cream)):
            ball(0.33 * s, (x, y, z + 0.52 * s), h, **k)
            o = ball(0.56 * s, (x, y, z - 0.5 * s), m, (1, 0.72, 1.15), **k)
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.select_all(action='SELECT')
            bpy.ops.mesh.bisect(plane_co=(x, y, z - 0.72 * s), plane_no=(0, 0, 1), clear_inner=True, use_fill=True)
            bpy.ops.object.mode_set(mode='OBJECT')
        g.rotation_euler = (0, 0, -0.25)
    light((-3, -4, 4), 330, (1, 0.93, 0.86), 3)
    light((4, 1.5, 1.5), 420, (1, 0.4, 0.14), 2)
    light((-4, 2.5, -0.5), 240, (1, 0.42, 0.18), 2)
    light((1, -5, -2), 60, (0.7, 0.75, 1), 4)
    camera((0, -8.4, 1.5), (0, 0, 0), 96)
    turn = empty()  # para el balanceo
    g.parent = turn
    return turn


ICONS = ['noche', 'mensaje', 'campana', 'local', 'estrella', 'cupon', 'numeros', 'equipo']
if WHAT == 'silla':
    reset()
    g = chair()
    light((-3.6, -4.5, 5.5), 520, (1, 0.93, 0.86), 3, (0, 0, 1.6))
    light((4.5, 2.6, 3.4), 900, (1, 0.36, 0.1), 2, (0, 0, 1.6))
    light((-4.6, 2.8, 1.6), 620, (1, 0.4, 0.14), 2, (0, 0, 1.4))
    light((1.5, -6, 0.6), 90, (0.65, 0.72, 1), 4, (0, 0, 1.2))
    camera((0, -11.5, 3.3), (0, 0, 1.6), 104)
    for i in [int(v) for v in ONLY] if ONLY else range(VIEWS):
        g.rotation_euler = (0, 0, 2 * math.pi * i / VIEWS)
        render(f'silla-{i:02d}')
else:
    for n in ONLY or ICONS:
        reset()
        turn = icon(n)
        for i in range(SWING):  # de un lado a otro; la web lo reproduce de ida y vuelta
            turn.rotation_euler = (0, 0, -0.5 * math.cos(math.pi * i / (SWING - 1)))
            render(f'{n}-{i:02d}')
