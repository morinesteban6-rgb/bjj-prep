"""Pub sport pro : pro.py <dossier> <première> <dernière> [pas]   (24 images/s, 22 s). Décor de tatami et de salle, l'appli filmée en marche."""
import bpy, bmesh, math, os, sys, time, numpy as np, cv2
from mathutils import Vector, Matrix, noise
dossier, D0, D1 = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
PAS = int(sys.argv[4]) if len(sys.argv) > 4 else 1
W, ECH = int(os.environ.get('LARG', 360)), int(os.environ.get('ECH', 8))
T = os.environ['PRISES']                      # images de l'appli
IPS = 24
PLANS = (('chrono', 0, 60), ('seance', 60, 120), ('serie', 120, 180), ('compet', 180, 228), ('jjb', 228, 288), ('cartes', 288, 336), ('nutrition', 336, 384), ('ceinture', 384, 432), ('mur', 432, 528))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.world = bpy.data.worlds.new('w')
sc.render.engine = 'CYCLES'
cy = sc.cycles
cy.samples, cy.use_denoising, cy.denoiser, cy.denoising_prefilter = ECH, True, 'OPENIMAGEDENOISE', os.environ.get('NETTOYAGE', 'ACCURATE')
cy.max_bounces, cy.diffuse_bounces, cy.glossy_bounces, cy.sample_clamp_indirect, cy.sample_clamp_direct = 3, 1, 2, 2, 12
cy.caustics_reflective = cy.caustics_refractive = False
cy.use_adaptive_sampling, cy.adaptive_threshold, cy.adaptive_min_samples = True, .03, 8
sc.render.threads_mode, sc.render.threads = 'FIXED', int(os.environ.get('FILS', 1))
sc.render.resolution_x, sc.render.resolution_y, sc.render.use_persistent_data = W, W * 16 // 9, True
sc.render.use_motion_blur, sc.render.motion_blur_shutter = True, .5
sc.view_settings.view_transform, sc.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
sc.view_settings.exposure = float(os.environ.get('EXPO', .6))
sc.world.color = (0, 0, 0)
sc.world.use_nodes = True
bg = sc.world.node_tree.nodes['Background'].inputs
bg[0].default_value, bg[1].default_value = (.62, .72, .86, 1), .11
lin = lambda h: tuple(((int(h[i:i+2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5))
rot = lambda a, x: Matrix.Rotation(math.radians(a), 4, x)
MT = Matrix.Translation
doux = lambda x: (lambda k: k * k * k * (k * (6 * k - 15) + 10))(min(max(x, 0), 1))
sortir = lambda x, p=3: 1 - (1 - min(max(x, 0), 1)) ** p
mel = lambda a, b, k: tuple(np.array(a, float) * (1 - k) + np.array(b, float) * k)


# ------------------------------------------------------------------ matières
def mat(nom, c, r=.5, m=0, **k):
    x = bpy.data.materials.new(nom)
    x.use_nodes = True
    b = x.node_tree.nodes['Principled BSDF'].inputs
    b['Base Color'].default_value, b['Roughness'].default_value, b['Metallic'].default_value = (*c, 1), r, m
    for q, v in k.items():
        b[q.replace('_', ' ')].default_value = v
    return x


def relief(m, ech, force, dist, detail=4, coord='Object'):
    N, L = m.node_tree.nodes, m.node_tree.links
    tc, no, bu = (N.new('ShaderNode' + x) for x in ('TexCoord', 'TexNoise', 'Bump'))
    no.inputs['Scale'].default_value, no.inputs['Detail'].default_value = ech, detail
    bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = force, dist
    L.new(tc.outputs[coord], no.inputs['Vector'])
    L.new(no.outputs[0], bu.inputs['Height'])
    L.new(bu.outputs['Normal'], N['Principled BSDF'].inputs['Normal'])
    return no, tc


def caoutchouc():
    """sol de salle : caoutchouc noir moucheté de gris"""
    m = mat('caoutchouc', (.012, .012, .013), .62)
    N, L = m.node_tree.nodes, m.node_tree.links
    no, tc = relief(m, 1500, .5, .0006, 2)
    v, r, n2, mx, r2 = N.new('ShaderNodeTexVoronoi'), N.new('ShaderNodeValToRGB'), N.new('ShaderNodeTexNoise'), N.new('ShaderNodeMix'), N.new('ShaderNodeMath')
    v.inputs['Scale'].default_value = 330
    v.inputs['Randomness'].default_value = 1
    L.new(tc.outputs['Object'], v.inputs['Vector'])
    s = N.new('ShaderNodeSeparateColor')
    L.new(v.outputs['Color'], s.inputs[0])
    g = N.new('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = .90
    L.new(s.outputs[0], g.inputs[0])
    p = N.new('ShaderNodeMath'); p.operation = 'LESS_THAN'; p.inputs[1].default_value = .42
    L.new(v.outputs['Distance'], p.inputs[0])
    f = N.new('ShaderNodeMath'); f.operation = 'MULTIPLY'
    L.new(g.outputs[0], f.inputs[0]); L.new(p.outputs[0], f.inputs[1])
    mx.data_type = 'RGBA'
    c = [i for i in mx.inputs if i.type == 'RGBA']
    c[0].default_value, c[1].default_value = (.012, .012, .013, 1), (.16, .165, .18, 1)
    L.new(f.outputs[0], mx.inputs[0])
    L.new([o for o in mx.outputs if o.type == 'RGBA'][0], N['Principled BSDF'].inputs['Base Color'])
    return m


def fonte(nom='fonte'):
    m = mat(nom, (.018, .018, .019), .42, .35)
    relief(m, 340, .35, .0008, 5)
    return m


def objet(nom, me, m, M=Matrix()):
    o = bpy.data.objects.new(nom, me)
    if not me.materials:
        me.materials.append(m)
    o.matrix_world = M
    sc.collection.objects.link(o)
    return o


def tour(nom, prof, m, M=Matrix(), n=96):
    """pièce tournée : profil (rayon, hauteur)"""
    bm = bmesh.new()
    R = [[bm.verts.new((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z)) for i in range(n)] for r, z in prof]
    for a, b in zip(R, R[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])).smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me); bm.free()
    o = objet(nom, me, m, M)
    return o


def lisse(P, pas=6):
    """arrondit un profil"""
    from scipy.interpolate import PchipInterpolator
    P = np.array(P, float)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    t = np.linspace(0, d[-1], len(P) * pas)
    return [tuple(q) for q in PchipInterpolator(d, P)(t)]


def disque(M, m, texte='20'):
    e, R = .030, .225
    tour('disque', [(.026, -e), (.026, e), (.050, e), (.054, e - .004), (.058, .013), (.066, .010), (.165, .010), (.176, .014), (.182, e - .003), (.186, e), (.214, e), (.222, e - .004), (R, e - .012), (R, -e + .012), (.222, -e + .004), (.214, -e), (.026, -e)], m, M, 160)
    blanc = mat('peinture', (.55, .55, .54), .6)
    for t, a, s in ((texte + ' KG', 90, .050), ('BJJ PREP', -90, .036)):
        c = bpy.data.curves.new('t', 'FONT')
        c.body, c.size, c.extrude, c.bevel_depth, c.align_x, c.align_y = t, s, .0014, .0005, 'CENTER', 'CENTER'
        c.font = POLICE
        c.materials.append(blanc)
        o = bpy.data.objects.new('t', c)
        o.matrix_world = M @ rot(a - 90, 'Z') @ MT((0, .115, .0112))
        sc.collection.objects.link(o)


def kettlebell(M, m):
    r = .098
    z0 = .082
    pr = [(.0, .0), (.055, .0), (.062, .003)] + [(r * math.cos(a), z0 + r * math.sin(a)) for a in np.radians(np.linspace(-50, 62, 26))] + [(.030, z0 + .098), (0, z0 + .100)]
    tour('boule', pr, m, M, 128)
    c = bpy.data.curves.new('anse', 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.resolution_u = '3D', .0165, 10, 24
    P = [(-.062, .135), (-.074, .180), (-.070, .222), (-.040, .246), (0, .250), (.040, .246), (.070, .222), (.074, .180), (.062, .135)]
    s = c.splines.new('NURBS')
    s.points.add(len(P) - 1)
    for q, (x, z) in zip(s.points, P):
        q.co = (x, 0, z, 1)
    s.use_endpoint_u, s.order_u = True, 4
    c.materials.append(m)
    o = bpy.data.objects.new('anse', c)
    o.matrix_world = M
    sc.collection.objects.link(o)


def trame(nom):
    """hauteur du motif, dessinée une fois : 'tatami' (nattes gaufrées), 'grain' (coton grain de riz), 'fil' (sergé fin)"""
    i = bpy.data.images.get(nom)
    if i:
        return i
    n = 1024
    y, x = np.mgrid[0:n, 0:n] / n
    g = np.random.default_rng(4)
    if nom == 'tatami':                      # 16 côtes, chacune coupée en brins décalés d'un rang sur l'autre
        k, b = 24, 5
        l = np.floor(y * k); fy = y * k - l
        u = x * b + (l % 2) * .5 + (l % 4 >= 2) * .25
        fu = u - np.floor(u)
        h = np.sin(np.pi * fy) ** .8 * (1 - .28 * np.exp(-(np.minimum(fu, 1 - fu) / .05) ** 2)) * (.93 + .07 * np.sin(2 * np.pi * (fu * 9)))
    elif nom == 'grain':                     # grains ovales en quinconce
        kx, ky = 16, 28
        l = np.floor(y * ky); fy = y * ky - l
        u = x * kx + (l % 2) * .5; c = np.floor(u) % kx; fu = u - np.floor(u)
        j = g.uniform(.86, 1, (ky, kx))[l.astype(int) % ky, c.astype(int)]
        h = np.clip(1 - (2 * fu - 1) ** 2 * 1.0 - (2 * fy - 1) ** 2 * .85, 0, 1) ** .5 * j
    else:
        k = 48
        h = .5 + .5 * np.sin(2 * np.pi * (x * k + y * k)) * (.8 + .2 * np.sin(2 * np.pi * y * k * 2))
    i = bpy.data.images.new(nom, n, n, float_buffer=True); i.colorspace_settings.name = 'Non-Color'
    i.pixels.foreach_set(np.dstack([h, h, h, np.ones_like(h)]).astype(np.float32).ravel()); i.update(); i.pack()
    return i


def tisser(m, nom, taille, c, dist, creux=.55, boite=False, force=1):
    """relief et couleur (creux plus sombres) venant de la trame ; rend le nœud de relief"""
    N, L = m.node_tree.nodes, m.node_tree.links
    tc, mp, t, bu, ra = (N.new('ShaderNode' + q) for q in ('TexCoord', 'Mapping', 'TexImage', 'Bump', 'ValToRGB'))
    mp.inputs['Scale'].default_value = (1 / taille,) * 3
    t.image, t.interpolation = trame(nom), 'Linear'
    if boite:
        t.projection, t.projection_blend = 'BOX', .25
    L.new(tc.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], t.inputs['Vector'])
    ra.color_ramp.elements[0].color, ra.color_ramp.elements[1].color = (*[v * creux for v in c], 1), (*c, 1)
    ra.color_ramp.elements[1].position = .8
    L.new(t.outputs['Color'], ra.inputs[0]); L.new(ra.outputs[0], N['Principled BSDF'].inputs['Base Color'])
    bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = force, dist
    L.new(t.outputs['Color'], bu.inputs['Height']); L.new(bu.outputs['Normal'], N['Principled BSDF'].inputs['Normal'])
    return bu


def tatami(gris=(.36, .37, .39), bleu=(.012, .05, .22), dx=.0, dy=.0, inverse=False):
    """dalles de tatami : vinyle gaufré, joints, une rangée d'une autre couleur"""
    def m(c, nom):
        x = mat(nom, c, .52, 0, Specular_IOR_Level=.35)
        tisser(x, 'tatami', .060, c, .0006, .80)
        return x
    A, B = m(gris, 'tatami gris'), m(bleu, 'tatami bleu')
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            bpy.ops.mesh.primitive_cube_add(size=1, location=(i + dx, j + dy, -.02)); o = bpy.context.object
            o.scale = (.9985, .9985, .04); bpy.ops.object.transform_apply(location=False, scale=True)
            o.data.materials.append(B if (j > 0) != inverse else A)
            q = o.modifiers.new('b', 'BEVEL'); q.width, q.segments = .0035, 4
            for f in o.data.polygons:
                f.use_smooth = True
            o.modifiers.new('n', 'WEIGHTED_NORMAL')


def tissu(nom, c, grain=430, force=.7, coutures=0):
    """coton de kimono : grain de riz, et coutures dans la longueur pour le col"""
    m = mat(nom, c, .95, 0)
    N, L = m.node_tree.nodes, m.node_tree.links
    bu = tisser(m, 'fil' if grain > 600 else 'grain', .040 if grain > 600 else .030, c, (.0005 if grain > 600 else .0006) * force, .85 if grain > 600 else .74, True)
    tc = N.new('ShaderNodeTexCoord')
    s_ = bu
    if coutures:
        w, b2 = N.new('ShaderNodeTexWave'), N.new('ShaderNodeBump')
        w.bands_direction, w.wave_profile, w.inputs['Scale'].default_value = 'X', 'SIN', coutures
        L.new(tc.outputs['Object'], w.inputs['Vector']); L.new(w.outputs[1], b2.inputs['Height'])
        b2.inputs['Strength'].default_value, b2.inputs['Distance'].default_value = .8, .0022
        L.new(bu.outputs['Normal'], b2.inputs['Normal']); s_ = b2
    L.new(s_.outputs['Normal'], N['Principled BSDF'].inputs['Normal'])
    return m


def coussin(w, d, z0, z1, m, M, r=None, plis=.0016, g=1.0, n=70):
    """épaisseur de tissu plié : boîte aux bords ronds, avec des plis"""
    h = (z1 - z0) / 2
    r = min(r or h, h)
    bm = bmesh.new()
    nx, ny, nz = n, max(8, int(n * d / w)), 6
    from itertools import product
    pts = {}
    def som(i, j, k):
        if (i, j, k) not in pts:
            p = np.array([(i / nx - .5) * w, (j / ny - .5) * d, (k / nz - .5) * 2 * h])
            c = np.clip(p, [-w / 2 + r, -d / 2 + r, -h + r], [w / 2 - r, d / 2 - r, h - r])
            q = p - c; l = np.linalg.norm(q)
            p = c + q * (r / l) if l > 1e-9 else p
            v = Vector(p) + Vector((0, 0, (z0 + z1) / 2))
            f = noise.fractal(Vector((v.x * 17 * g, v.y * 11 * g, z0 * 90)), 1, 2, 3) + .5 * noise.noise(Vector((v.x * 60, v.y * 22, z0 * 50)))
            v.z += plis * f; v.x += plis * .6 * noise.noise(v * 30); v.y += plis * noise.noise(Vector((v.x * 25, 3, z0 * 80)))
            pts[i, j, k] = bm.verts.new(v)
        return pts[i, j, k]
    for i, j in product(range(nx), range(ny)):
        for k in (0, nz):
            bm.faces.new((som(i, j, k), som(i + 1, j, k), som(i + 1, j + 1, k), som(i, j + 1, k)))
    for i, k in product(range(nx), range(nz)):
        for j in (0, ny):
            bm.faces.new((som(i, j, k), som(i + 1, j, k), som(i + 1, j, k + 1), som(i, j, k + 1)))
    for j, k in product(range(ny), range(nz)):
        for i in (0, nx):
            bm.faces.new((som(i, j, k), som(i, j + 1, k), som(i, j + 1, k + 1), som(i, j, k + 1)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    me = bpy.data.meshes.new('coussin'); bm.to_mesh(me); bm.free()
    return objet('coussin', me, m, M)


def kimono(M, coul=(.74, .74, .72), ceint='#0b0b0d', barre='#a80f16', barrettes=3):
    """kimono plié et serré dans sa ceinture"""
    t, col = tissu('kimono', coul), tissu('col', coul, 620, .4, 44)
    for i, (w, d, a, b) in enumerate(((.310, .235, 0, .019), (.300, .228, .017, .036), (.306, .232, .034, .053), (.298, .226, .051, .070))):
        coussin(w, d, a, b, t, M @ MT((.003 * (-1) ** i, .002 * i, 0)) @ rot(.8 * (-1) ** i, 'Z'))
    for s_, z in ((1, .0690), (-1, .0735)):
        coussin(.046, .225, z, z + .0062, col, M @ MT((s_ * .020, .004, 0)) @ rot(s_ * 21, 'Z'), plis=.0008, n=16)
    c = tissu('ceinture', lin(ceint), 900, .4, 110)
    c2 = lambda k: tissu('barre', lin(k), 900, .4)
    X = M @ MT((0, -.030, 0)) @ rot(90, 'Z')
    coussin(.040, .322, -.0005, .0835, c, X, r=.012, plis=.0003, n=20)
    K = M @ MT((0, -.030, .0835))
    coussin(.040, .052, .0, .013, c, K @ rot(38, 'Z'), plis=.0006, n=14)
    coussin(.040, .046, .009, .020, c, K @ rot(-40, 'Z'), plis=.0006, n=14)
    for s_ in (1, -1):                       # les deux pans, avec la barre et les barrettes
        P = K @ MT((s_ * .016, -.008, .0045)) @ rot(s_ * 32, 'Z') @ rot(4, 'X')
        coussin(.039, .105, -.0025, .0025, c, P @ MT((0, -.052, 0)), plis=0, n=14)
        if s_ > 0:
            coussin(.0396, .050, -.0028, .0029, c2(barre), P @ MT((0, -.066, 0)), plis=0, n=14)
            for i in range(barrettes):
                coussin(.0402, .0058, -.0030, .0033, c2('#f2f2ee'), P @ MT((0, -.050 - i * .0115, 0)), plis=0, n=12)


def ceinture(M, coul='#0b0b0d', tours=5.5, bout=.24, barre=None, barrettes=0):
    """vraie ceinture de JJB en coton, enroulée, un pan déroulé au sol"""
    m = mat('coton', lin(coul), .92, 0, Sheen_Weight=.35)
    N, L = m.node_tree.nodes, m.node_tree.links
    uvn, wv, bu = N.new('ShaderNodeUVMap'), N.new('ShaderNodeTexWave'), N.new('ShaderNodeBump')
    mp = N.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1, 1, 1)
    L.new(uvn.outputs[0], mp.inputs[0]); L.new(mp.outputs[0], wv.inputs['Vector'])
    wv.bands_direction, wv.inputs['Scale'].default_value, wv.inputs['Distortion'].default_value = 'Y', 2.4, .6
    bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = .8, .0012
    L.new(wv.outputs[1], bu.inputs['Height']); L.new(bu.outputs['Normal'], N['Principled BSDF'].inputs['Normal'])
    e, h = .0052, .040
    a = np.linspace(0, tours * 2 * math.pi, 420)
    r = .012 + e * 1.06 * a / (2 * math.pi)
    P = np.c_[r * np.cos(a), r * np.sin(a)]
    d = P[-1] - P[-2]; d /= np.linalg.norm(d)
    g = np.linspace(.002, bout, 90)[:, None]
    n_ = np.array([-d[1], d[0]])
    P = np.r_[P, P[-1] + d * g + n_ * (.030 * (g / .24) ** 2) + n_ * .006 * np.sin(g * 40) * (g / bout)]
    tg = np.gradient(P, axis=0); tg /= np.linalg.norm(tg, axis=1)[:, None]
    no = np.c_[-tg[:, 1], tg[:, 0]]
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    if barre:                                # la barre au bout, avec ses barrettes blanches
        se, di, ra = N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeMath'), N.new('ShaderNodeValToRGB')
        di.operation, di.inputs[1].default_value = 'DIVIDE', l[-1] * 100
        L.new(uvn.outputs[0], se.inputs[0]); L.new(se.outputs[0], di.inputs[0]); L.new(di.outputs[0], ra.inputs[0])
        T_ = l[-1]; e_ = ra.color_ramp; e_.interpolation = 'CONSTANT'
        Q = [(0, coul), (1 - .115 / T_, barre)]
        for i in range(barrettes):
            Q += [(1 - (.104 - i * .017) / T_, '#f2f2ee'), (1 - (.095 - i * .017) / T_, barre)]
        Q.append((1 - .022 / T_, coul))
        while len(e_.elements) < len(Q):
            e_.elements.new(.5)
        for q, (x_, k) in zip(e_.elements, Q):
            q.position = x_
        for q, (x_, k) in zip(e_.elements, Q):
            q.color = (*lin(k), 1)
        L.new(ra.outputs[0], N['Principled BSDF'].inputs['Base Color'])
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('uv')
    pr = [(-1, 0), (-1, .94), (-.7, 1), (.7, 1), (1, .94), (1, 0)]
    S = [[bm.verts.new((*(P[i] + no[i] * u * e / 2 * .92), v * h + .0004)) for u, v in pr] for i in range(len(P))]
    for i in range(len(P) - 1):
        for j in range(5):
            f = bm.faces.new((S[i][j], S[i + 1][j], S[i + 1][j + 1], S[i][j + 1])); f.smooth = True
            for lo, (x, y) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                lo[uv].uv = (l[x] * 100, pr[y][1] * 4)
    bm.faces.new(S[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('ceinture'); bm.to_mesh(me); bm.free()
    objet('ceinture', me, m, M)


# ------------------------------------------------------------------ le téléphone
def arrondi(w, h, r, z, n=20):
    return [(cx + r * math.cos(math.radians(a0 + 90 * i / n)), cy + r * math.sin(math.radians(a0 + 90 * i / n)), z)
            for cx, cy, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)) for i in range(n + 1)]


def dalle(nom, w, h, r, z0, z1, m, biseau=0, centre=(0, 0)):
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x + centre[0], y + centre[1], z)) for x, y, z in arrondi(w, h, r, z0)])
    g = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, 0, z1 - z0), verts=[q for q in g['geom'] if isinstance(q, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = len(f.verts) == 4
    me = bpy.data.meshes.new(nom); bm.to_mesh(me); bm.free()
    o = objet(nom, me, m)
    if biseau:
        b = o.modifiers.new('b', 'BEVEL'); b.width, b.segments, b.limit_method, b.angle_limit = biseau, 5, 'ANGLE', .9
    return o


def plan_image(nom, w, h, r, z, m, lum):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('uv')
    f = bm.faces.new([bm.verts.new(q) for q in arrondi(w, h, r, z)])
    for l in f.loops:
        l[uv].uv = (l.vert.co.x / w + .5, l.vert.co.y / h + .5)
    me = bpy.data.meshes.new(nom); bm.to_mesh(me); bm.free()
    o = objet(nom, me, m)
    o['lum'], o['dim'] = lum, (w, h, r, z)
    return o


def ecran_mat(img, lum):
    x = mat('ecran', (.002, .002, .002), .07, 0, Specular_IOR_Level=.5)
    t = x.node_tree.nodes.new('ShaderNodeTexImage')
    t.image, t.extension = img, 'EXTEND'
    b = x.node_tree.nodes['Principled BSDF'].inputs
    x.node_tree.links.new(t.outputs['Color'], b['Emission Color'])
    N, L = x.node_tree.nodes, x.node_tree.links
    lp, so, mu = N.new('ShaderNodeLightPath'), N.new('ShaderNodeMath'), N.new('ShaderNodeMath')      # l'écran éclaire le décor ; ce qu'on voit de lui est ajouté par ecrans()
    so.operation, so.inputs[0].default_value, mu.operation, mu.inputs[1].default_value = 'SUBTRACT', 1, 'MULTIPLY', lum
    L.new(lp.outputs['Is Camera Ray'], so.inputs[1]); L.new(so.outputs[0], mu.inputs[0]); L.new(mu.outputs[0], b['Emission Strength'])
    t.name = 'ecran_img'
    return x, t


def charger(f):
    q = bpy.data.images.get(os.path.basename(f))
    return q or bpy.data.images.load(f)


def telephone(img, lum=1.15):
    """iPhone à l'échelle réelle, écran vers +Z, dos posé à z = 0 ; renvoie le parent et le nœud image"""
    p = bpy.data.objects.new('tel', None); sc.collection.objects.link(p)
    w, h, r, e = .0715, .1496, .0128, .0083
    ti = mat('titane', (.13, .13, .135), .33, 1)
    fi = mat('filet', (.035, .035, .038), .4, 1)
    L = [dalle('corps', w, h, r, 0, e - .0003, ti, .0013), dalle('verre', w - .0018, h - .0018, r - .0009, e - .0008, e, mat('verre', (.001, .001, .001), .05), .0003)]
    for y, l in ((.030, .017), (.008, .011), (-.008, .011)):       # boutons
        bpy.ops.mesh.primitive_cube_add(size=1); b = bpy.context.object
        b.scale = (.0008, l, .0032); b.location = ((w / 2 + .0001) * (1 if l > .015 else -1), y + .014, e / 2); b.data.materials.append(ti); L.append(b)
    for x, y, a in ((w/2, .055, 0), (-w/2, .055, 0), (w/2, -.055, 0), (-w/2, -.055, 0)):     # lignes d'antenne
        bpy.ops.mesh.primitive_cube_add(size=1); b = bpy.context.object
        b.scale = (.00025, .0011, e * .80); b.location = (x, y, e / 2); b.data.materials.append(fi); L.append(b)
    m, t = ecran_mat(img, lum)
    L.append(plan_image('ecran', w - .0050, h - .0050, r - .0025, e + .00003, m, lum))
    for o in L:
        o.parent = p
    return p, t


# ------------------------------------------------------------------ lumières et caméra
def surface(pos, vers, sx, sy, w, c=(1, 1, 1)):
    l = bpy.data.lights.new('l', 'AREA'); l.shape, l.size, l.size_y, l.energy, l.color = 'RECTANGLE', sx, sy, w, c
    o = bpy.data.objects.new('l', l); o.location = pos
    o.rotation_euler = (Vector(vers) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    return o


def soleil(az, haut, f=3.2, c=(1, .91, .80), pas=.11, plein=.050, bandes=True, dec=0):
    """lumière dure de fin de journée, à travers les montants d'une verrière"""
    l = bpy.data.lights.new('s', 'SUN'); l.energy, l.angle, l.color = f * 1.5, math.radians(.9), c
    o = bpy.data.objects.new('s', l)
    d = Vector((math.cos(math.radians(az)) * math.cos(math.radians(haut)), math.sin(math.radians(az)) * math.cos(math.radians(haut)), math.sin(math.radians(haut))))
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); sc.collection.objects.link(o)
    if bandes:
        n = mat('noir', (0, 0, 0), 1)
        q = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        for i in range(-7, 8):
            bpy.ops.mesh.primitive_cube_add(size=1); b = bpy.context.object
            b.matrix_world = MT(d * 1.1) @ q @ rot(24, 'Z') @ MT((i * pas + dec, 0, 0)) @ Matrix.Diagonal((plein, 3, .004, 1))
            b.data.materials.append(n); b.visible_camera = b.visible_glossy = False


CAM = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(CAM); sc.camera = CAM
CAM.data.sensor_fit, CAM.data.sensor_height, CAM.data.clip_start = 'VERTICAL', 36, .002
CAM.rotation_mode = 'QUATERNION'
POLICE = bpy.data.fonts.load('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf') if os.path.exists('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf') else None


def viser(pos, vers, roulis=0):
    q = (Vector(vers) - Vector(pos)).to_track_quat('-Z', 'Y').to_matrix().to_4x4() @ rot(roulis, 'Z')
    return MT(pos) @ q


def main(t, amp=.0009):
    """tremblement léger d'une caméra tenue à la main"""
    f = lambda k: noise.noise((t * 1.1, k * 7.3, .5)) + .4 * noise.noise((t * 3.1, k * 3.7, 2.5))
    return Vector((f(1), f(2), f(3))) * amp, f(4) * .35


TEX = {}


def texture(img, w, h, r, lum, large):
    """image d'écran en lumière linéaire, coins ronds, réduite à peu près à sa taille à l'image"""
    c = (img.filepath, large)
    if c not in TEX:
        if len(TEX) > 60:
            TEX.clear()
        a = cv2.imread(bpy.path.abspath(img.filepath))[..., ::-1]
        H_, W_ = a.shape[:2]
        k = min(1, large / W_)
        if k < 1:
            a = cv2.resize(a, (round(W_ * k), round(H_ * k)), interpolation=cv2.INTER_AREA)
        a = a.astype(np.float32) / 255
        a = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(np.float32)
        H_, W_ = a.shape[:2]
        y, x = np.mgrid[0:H_, 0:W_].astype(np.float32)
        px = W_ / w
        dx = np.maximum(np.abs(x + .5 - W_ / 2) - (W_ / 2 - r * px), 0); dy = np.maximum(np.abs(y + .5 - H_ / 2) - (H_ / 2 - r * h / h * px), 0)
        m = np.clip(r * px - np.hypot(dx, dy), 0, 1)
        m[0], m[-1], m[:, 0], m[:, -1] = 0, 0, 0, 0
        TEX[c] = np.dstack([a * m[..., None], m]).astype(np.float32)
    return TEX[c], lum


def halton(i, b):
    f, r = 1, 0
    while i:
        f /= b; r += f * (i % b); i //= b
    return r


def ecrans(N, H):
    """les écrans, projetés à la main : flou d'objectif et de mouvement exacts, sans grain ni débruitage"""
    L = sorted((o for o in bpy.data.objects if 'lum' in o), key=lambda o: o.name == 'face')
    s = np.zeros((H, W, 3), np.float32)
    rng = np.random.default_rng(1)
    # plus ça bouge, plus il faut d'instants : un tous les 1,2 pixel
    P_ = []
    for t in (-.25, .25):
        sc.frame_set(1 if t >= 0 else 0, subframe=t % 1)
        V, f = CAM.matrix_world.inverted(), CAM.data.lens / 36
        p = np.array([(V @ o.matrix_world @ Vector((a * o['dim'][0] / 2, b * o['dim'][1] / 2, o['dim'][3])))[:] for o in L for a in (-1, 1) for b in (-1, 1)])
        P_.append(np.concatenate([p[:, :2] / np.minimum(p[:, 2:], -.004) * -f * H, p[:, 2:3]], 1))
    vu = (P_[0][:, 2] < -.004) & (P_[1][:, 2] < -.004) & (np.minimum(abs(P_[0][:, :2]), abs(P_[1][:, :2])).max(1) < H)
    N = int(np.clip(np.hypot(*(P_[1] - P_[0])[vu, :2].T).max(initial=0) / 1.2, N, 400))
    for i in range(N):
        t = (i + .5) / N * .5 - .25                             # instants réguliers ; instant et point d'objectif indépendants : pas d'images dédoublées
        sc.frame_set(1 if t >= 0 else 0, subframe=t % 1)
        V = CAM.matrix_world.inverted()
        f, F_, ap = CAM.data.lens / 36, CAM.data.dof.focus_distance, CAM.data.lens / 1000 / CAM.data.dof.aperture_fstop / 2 * .45      # écran plus net que le décor : il doit se lire
        ra, an = min(math.sqrt(-math.log(1 - halton(i + 1, 2) * .98)) * .6, 1.2) * ap, halton(i + 1, 3) * 2 * math.pi     # flou à bords doux
        u, v = ra * math.cos(an), ra * math.sin(an)
        jx, jy = rng.normal(0, .38, 2)
        im = None
        for o in L:
            w, h, r_, z = o['dim']
            X = V @ o.matrix_world
            # point (a, b) de l'écran -> repère caméra : X0 + a.A + b.B
            A, B, O = np.array(X.col[0][:3]), np.array(X.col[1][:3]), np.array((X @ Vector((0, 0, z, 1)))[:3])
            P = np.stack([A, B, O], 1)                                   # lignes x, y, z
            d = -P[2]
            K = f * H / F_
            U, V_ = (P[0] - u * np.array([0, 0, 1])) * F_ + u * d, (P[1] - v * np.array([0, 0, 1])) * F_ + v * d
            M = np.stack([U * K + (W / 2 + jx) * d, -V_ * K + (H / 2 + jy) * d, d])      # (a, b, 1) -> pixels
            q = M @ np.array([[-w/2, w/2, w/2, -w/2], [-h/2, -h/2, h/2, h/2], [1, 1, 1, 1]])
            n_ = X.to_3x3() @ Vector((0, 0, 1))
            face = n_.dot(Vector(O)) < 0
            devant = q[2] > .004
            if devant.all():
                qx, qy = q[0] / q[2], q[1] / q[2]
                x0, x1, y0, y1 = int(max(qx.min() - 2, 0)), int(min(qx.max() + 2, W)), int(max(qy.min() - 2, 0)), int(min(qy.max() + 2, H))
                if x1 - x0 < 2 or y1 - y0 < 2:
                    continue
                large = max(np.hypot(qx[1] - qx[0], qy[1] - qy[0]), np.hypot(qx[2] - qx[3], qy[2] - qy[3]))
            else:
                x0, x1, y0, y1, large = 0, W, 0, H, 4000
            pas_ = next((p for p in (300, 450, 700, 1000) if p >= large * 1.05), 4000)
            tx, lum = texture(o.data.materials[0].node_tree.nodes['ecran_img'].image, w, h, r_, o['lum'], pas_)
            hT, wT = tx.shape[:2]
            G_ = np.array([[w / wT, 0, -w / 2], [0, -h / hT, h / 2], [0, 0, 1]])           # pixels de texture -> (a, b, 1)
            Q = np.array([[1, 0, -x0], [0, 1, -y0], [0, 0, 1]]) @ M @ G_
            e = cv2.warpPerspective(tx, Q, (x1 - x0, y1 - y0), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
            if not devant.all():                                          # ce qui est derrière la caméra ne se voit pas
                I = np.linalg.inv(Q)
                yy, xx = np.mgrid[y0:y1, x0:x1]
                e *= ((I[2, 0] * (xx - x0) + I[2, 1] * (yy - y0) + I[2, 2]) * np.sign(np.linalg.det(Q)) * np.sign(np.linalg.det(Q)) > 0)[..., None]
            if im is None:
                im = np.zeros((H, W, 3), np.float32)
            c = im[y0:y1, x0:x1]
            c *= 1 - e[..., 3:]
            if face:
                c += e[..., :3] * lum
        if im is not None:
            s += im
    sc.frame_set(1)
    return s / N


def lire(f, taille):
    from PIL import Image
    i = bpy.data.images.load(f); w, h = i.size
    a = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(a); bpy.data.images.remove(i)
    a = a.reshape(h, w, 4)[..., :3]
    return a if (w, h) == taille else np.stack([np.asarray(Image.fromarray(a[..., k]).resize(taille, 3)) for k in range(3)], -1)


def sol():
    bpy.ops.mesh.primitive_plane_add(size=6)
    bpy.context.object.data.materials.append(caoutchouc())
    bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 1.6, 0), rotation=(math.pi / 2, 0, 0))
    bpy.context.object.data.materials.append(mat('mur', (.05, .055, .065), .8))
    bpy.context.object.visible_shadow = False


# ------------------------------------------------------------------ les plans : préparer() puis f(s) -> (caméra, mm, netteté, ouverture, {objet: matrice})
G = {}
prise = lambda n, i, imax: charger(f'{T}/{n}_{min(max(int(i), 0), imax):03d}.jpg')


def base(img, decor=sol, **k):
    decor()
    G['tel'], G['tex'] = telephone(img, **k)


def chrono0():
    base(prise('chrono', 0, 71), tatami, lum=1.35)
    soleil(165, 34, 2.4, dec=.02)
    surface((-.42, .30, .20), (0, .02, 0), .10, .5, .5, (.75, .85, 1))
    ceinture(MT((-.062, .125, 0)) @ rot(-46, 'Z'), tours=5, bout=.15, barre='#a80f16', barrettes=3)


def f_chrono(s):
    k = s / 2.5
    choc = math.exp(-max(s - 2, 0) * 14) * (s >= 2)
    v = (0, .0225, .008)
    return viser(mel((.066, -.066, .096), (.030, -.078, .122), k), mel((.000, .034, .008), (-.004, .038, .008), k), 16 - 12 * k + 2.5 * choc), 38 - 3 * choc, v, 14, {'tel': Matrix()}


def seance0():
    base(prise('seance', 0, 71), tatami)
    kimono(MT((-.035, .235, 0)) @ rot(14, 'Z'))
    soleil(118, 38, 2.6)
    surface((.5, -.3, .8), (0, 0, 0), .5, .5, 3, (.72, .84, 1))


def f_seance(s):
    # le téléphone tombe sur le tatami, rebondit à peine, puis la caméra s'approche
    g = min(s / .20, 1)
    z = .30 * (1 - g * g) if s < .20 else .010 * max(0, math.sin((s - .20) / .11 * math.pi)) * (s < .31)
    a = 26 * (1 - g) if s < .20 else 5 * max(0, math.sin((s - .20) / .11 * math.pi)) * (s < .31)
    M = MT((0, 0, z)) @ rot(-9 - 14 * (1 - g), 'Z') @ MT((0, -.0748, 0)) @ rot(a, 'X') @ MT((0, .0748, 0))
    sec = .006 * math.exp(-(s - .2) * 16) * math.sin((s - .2) * 90) * (s > .2)
    k = sortir(s / 2.7, 2)
    return viser(mel((.04, -.29, .30), (.010, -.195, .235), k) + np.array([0, 0, sec]), mel((.0, .070, .01), (0, .046, .01), k), -6 + 4 * k), 40, (0, .01, .008), 13, {'tel': M}


def serie0():
    base(prise('serie', 0, 83), lum=1.2)
    disque(MT((.15, .345, .030)) @ rot(30, 'Z'), fonte())
    soleil(200, 26, 4.2, dec=.03)
    surface((.55, .25, .30), (0, 0, 0), .15, .5, 2, (.75, .86, 1))


def f_serie(s):
    # gros plan sur le bouton ; au toucher, on remonte vers le repos
    k, m = sortir(s / 1.2, 2), doux((s - 1.10) / .70)
    pos = mel(mel((-.052, -.128, .046), (-.030, -.122, .070), k), (.034, -.095, .215), m)
    v = mel(mel((-.006, -.034, .008), (.0, -.046, .008), k), (0, .034 - .004 * (s - 2), .008), m)
    return viser(pos, v, mel((-14,), (5,), m)[0] + 3 * k * (1 - m)), 38, v, 13, {'tel': Matrix()}


def compet0():
    base(prise('compet', 0, 53), lambda: tatami(inverse=True, dy=-.40))
    for x, y, a, c, b in ((-.062, .122, 40, '#d9d9d4', '#0b0b0d'), (-.004, .134, 95, '#1238b8', '#0b0b0d'), (.054, .124, 150, '#4b1c86', '#0b0b0d'), (.080, .068, 200, '#4a2412', '#0b0b0d'), (.082, .008, 230, '#0b0b0d', '#a80f16')):
        ceinture(MT((x, y, 0)) @ rot(a, 'Z'), c, 2.9, .012)
    soleil(140, 40, 2.6, dec=.05)
    surface((-.5, -.2, .6), (0, 0, 0), .3, .6, 2.4, (.74, .85, 1))


def f_compet(s):
    k = .6 * sortir(s / 2, 2) + .4 * s / 2
    return viser(mel((-.05, -.135, .285), (.030, -.120, .245), k), mel((.012, .064, .01), (.014, .060, .01), k), mel((9,), (-3,), k)[0]), 42, (.01, .02, .01), 12, {'tel': rot(3, 'Z')}


APPUI = MT((0, -.052, .0005)) @ rot(30, 'X') @ MT((0, .0748, 0))       # posé contre le kimono


def jjb0():
    base(prise('jjb', 0, 65), tatami)
    kimono(MT((.010, .163, 0)) @ rot(-3, 'Z'))
    soleil(205, 34, 2.6, dec=.02)
    surface((.6, -.1, .5), (0, 0, .05), .3, .6, 3, (.74, .85, 1))


def f_jjb(s):
    k = .55 * sortir(s / 2.5, 2) + .45 * s / 2.5
    return viser(mel((-.13, -.27, .185), (.045, -.225, .215), k), mel((-.004, .066, .045), (.004, .056, .045), k), mel((-7,), (2,), k)[0]), 41, (0, 0, .035), 12, {'tel': APPUI}


def cartes0():
    base(prise('cartes', 0, 53), tatami)
    ceinture(MT((-.085, .135, 0)) @ rot(-50, 'Z'), tours=5, bout=.22, barre='#a80f16', barrettes=4)
    soleil(140, 32, 2.5, dec=.05)
    surface((.35, .15, .4), (0, 0, 0), .2, .5, 2, (.74, .85, 1))
    im = charger(f'{T}/carte.png')
    x, _ = ecran_mat(im, 1.2)
    l = .066
    h = l * im.size[1] / im.size[0]
    p = bpy.data.objects.new('carte', None); sc.collection.objects.link(p)
    for o in (dalle('tranche', l, h, .0052, -.0022, -.0002, mat('or', (.62, .36, .09), .3, 1), .0004), plan_image('face', l, h, .0052, 0, x, 1.2)):
        o.parent = p
    G['carte'] = p


def f_cartes(s):
    k = .6 * sortir(s / 2, 2) + .4 * s / 2
    c = sortir((s - .45) / .5, 4)
    C = MT(mel((.016, .012, .006), (.004, -.004, .070), c)) @ rot(360 * (1 - c), 'Y') @ rot(40 * c, 'X') @ rot(-12 * c + 7 * c * (s - 1), 'Y') @ Matrix.Scale(.45 + .55 * c, 4) if c > 0 else MT((0, 0, -.2))
    v = mel((0, .012, .012), (0, -.002, .055), c)
    return viser(mel((.085, -.165, .100), (.020, -.225, .215), k), mel((0, .040, .01), (0, .034, .034), k), 10 - 9 * k), 42, v, 12, {'tel': rot(-4, 'Z'), 'carte': C}


def nutrition0():
    base(prise('nutrition', 0, 59))
    kettlebell(MT((-.120, .170, 0)) @ rot(20, 'Z'), fonte())
    soleil(50, 38, 4.4)
    surface((-.5, -.2, .6), (0, 0, 0), .3, .6, 3, (.74, .85, 1))


def f_nutrition(s):
    k = .55 * sortir(s / 2, 2) + .45 * s / 2
    return viser(mel((-.020, -.070, .315), (.010, -.062, .258), k), mel((-.012, .034, .008), (0, .036, .008), k), mel((-20,), (-4,), k)[0]), 42, (0, .02, .008), 13, {'tel': rot(-3, 'Z')}


def ceinture0():
    base(prise('ceinture', 0, 59), tatami, lum=1.2)
    soleil(205, 28, 2.5, dec=.045)
    surface((.55, .30, .35), (0, 0, 0), .15, .6, 2.2, (.74, .85, 1))
    ceinture(MT((.070, .150, 0)) @ rot(38, 'Z'), '#1238b8', 5, .22, '#0b0b0d', 1)


def f_ceinture(s):
    k = .6 * sortir(s / 2, 2) + .4 * s / 2
    return viser(mel((-.075, -.120, .080), (-.028, -.180, .200), k), mel((0, .052, .008), (.004, .036, .008), k), mel((-12,), (-3,), k)[0]), 40, mel((0, .045, .008), (0, .03, .008), k), 12, {'tel': rot(4, 'Z')}


MUR = ('chrono_060', 'seance_003', 'cartes_000', 'mur_profil330', 'serie_030', 'mur_ceinture0', 'mur_accueil0', 'nutrition_058', 'mur_records200', 'compet_030', 'mur_historique0', 'jjb_062', 'mur_historique820', 'serie_070', 'cartes_053')


def mur0():
    tatami(dx=.21, dy=-.30)
    dx, dy = .094, .178
    ordre = [7, 6, 5, 8, 9, 10, 4, 3, 2, 11, 12, 13, 1, 0, 14]
    n = 0
    for c in range(-2, 3):
        for l in range(-2, 3):
            p, _ = telephone(charger(f'{T}/' + MUR[(ordre + ordre)[n % 15] if (c or l) else 6] + '.jpg'), 1.1)
            p.matrix_world = MT((c * dx, l * dy + (.089 if c % 2 else 0), 0))
            n += 1
    soleil(130, 34, 2.2, pas=.16, plein=.07)
    surface((.6, -.6, 1.2), (0, 0, 0), .8, .8, 6, (.74, .85, 1))


def f_mur(s):
    k = .85 * sortir(s / 1.7, 3) + .15 * s / 4
    return viser(mel((.03, -.12, .13), (.0, -.10, .98), k), mel((0, 0, .008), (0, -.005, .008), k), mel((-28,), (-10,), k)[0]), 42, (0, 0, .008), 14, {}


F = {k: (globals()[k + '0'], globals()['f_' + k]) for k, _, _ in PLANS}
LIM = {'chrono': 71, 'seance': 71, 'serie': 83, 'compet': 53, 'jjb': 65, 'cartes': 53, 'nutrition': 59, 'ceinture': 59}
DEC = {'seance': 8, 'serie': 14, 'jjb': 0, 'cartes': 6, 'nutrition': 2, 'ceinture': 2}


cours = None
for n in range(D0, D1, PAS):
    f = f'{dossier}/{n:04d}.png'
    if os.path.exists(f):
        continue
    q, a, b = next(p for p in PLANS if p[1] <= n < p[2])
    if q != cours:
        for o in list(bpy.data.objects):
            if o != CAM:
                bpy.data.objects.remove(o)
        G.clear()
        F[q][0]()
        for o in ('tel', 'carte'):
            if o in G:
                G[o].rotation_mode = 'QUATERNION'
        cours = q
    if 'tex' in G:
        G['tex'].image = prise(q, n - a + DEC.get(q, 0), LIM[q])
    for o in [CAM] + [G[x] for x in ('tel', 'carte') if x in G]:
        o.animation_data_clear()
    prec = {}
    for i in (0, 1, 2):                      # image d'avant, image, image d'après : le flou de mouvement est calculé pour de vrai
        s = max(0, (n - a + i - 1)) / IPS
        M, mm, net, ouv, obj = F[q][1](s)
        d, r = main((n + i - 1) / IPS, .0011 * min(1, (M.translation - Vector(net)).length / .15))
        M = MT(d) @ M @ rot(r, 'Z')
        for o, X in [(CAM, M)] + [(G[k_], v) for k_, v in obj.items()]:
            qn = X.to_quaternion()
            if o in prec and prec[o].dot(qn) < 0:
                qn.negate()
            prec[o] = qn
            o.location, o.rotation_quaternion, o.scale = X.translation, qn, X.to_scale()
            for c in ('location', 'rotation_quaternion', 'scale'):
                o.keyframe_insert(c, frame=i)
        if i == 1:
            CAM.data.lens, CAM.data.dof.use_dof, CAM.data.dof.focus_distance, CAM.data.dof.aperture_fstop = mm, True, (M.translation - Vector(net)).length, ouv
    sc.frame_set(1)
    cy.seed = n
    t0 = time.time()
    im = sc.render.image_settings
    im.media_type = 'IMAGE'
    im.file_format, im.color_mode, im.color_depth = 'OPEN_EXR', 'RGB', '16'
    H = W * 16 // 9
    sc.render.resolution_percentage = int(os.environ.get('DECOR', 70))
    sc.render.filepath = f[:-4] + '.exr'
    bpy.ops.render.render(write_still=True)
    a_ = np.ones((H, W, 4), np.float32)
    a_[..., :3] = np.maximum(lire(sc.render.filepath, (W, H)), 0)
    os.remove(sc.render.filepath)
    t1 = time.time()
    a_[..., :3] += ecrans(int(os.environ.get('NET', 48)), H)[::-1]
    t1 = time.time() - t1
    i = bpy.data.images.new('somme', W, W * 16 // 9, float_buffer=True); i.colorspace_settings.name = 'Linear Rec.709'
    i.pixels.foreach_set(a_.ravel()); i.update()
    im.file_format, im.color_depth = 'PNG', '16'
    i.save_render(f[:-4] + '.tmp.png', scene=sc); bpy.data.images.remove(i)
    os.rename(f[:-4] + '.tmp.png', f)
    print('IMAGE', n, round(time.time() - t0, 1), 'dont écran', round(t1, 1), flush=True)
