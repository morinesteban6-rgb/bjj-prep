"""Pub sport pro : pro.py <dossier> <première> <dernière> [pas]   (24 images/s, 20 s). Décor de salle, l'appli filmée en marche."""
import bpy, bmesh, math, os, sys, time, numpy as np
from mathutils import Vector, Matrix, noise
dossier, D0, D1 = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
PAS = int(sys.argv[4]) if len(sys.argv) > 4 else 1
W, ECH = int(os.environ.get('LARG', 360)), int(os.environ.get('ECH', 8))
T = os.environ['PRISES']                      # images de l'appli
IPS = 24
PLANS = (('chrono', 0, 60), ('seance', 60, 120), ('serie', 120, 192), ('agenda', 192, 240), ('records', 240, 288), ('nutrition', 288, 336), ('ceinture', 336, 384), ('mur', 384, 480))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.world = bpy.data.worlds.new('w')
sc.render.engine = 'CYCLES'
cy = sc.cycles
cy.samples, cy.use_denoising, cy.denoiser, cy.denoising_prefilter = ECH, True, 'OPENIMAGEDENOISE', 'ACCURATE'
cy.max_bounces, cy.diffuse_bounces, cy.glossy_bounces, cy.sample_clamp_indirect, cy.sample_clamp_direct = 4, 2, 3, 3, 12
cy.use_adaptive_sampling, cy.adaptive_threshold = True, .02
sc.render.threads_mode, sc.render.threads = 'FIXED', int(os.environ.get('FILS', 1))
sc.render.resolution_x, sc.render.resolution_y, sc.render.use_persistent_data = W, W * 16 // 9, True
sc.render.use_motion_blur, sc.render.motion_blur_shutter = True, .5
sc.view_settings.view_transform, sc.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
sc.view_settings.exposure = .75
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


def ceinture(M, coul='#0b0b0d', tours=5.5, bout=True):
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
    g = np.linspace(.002, .24, 90)[:, None]
    n_ = np.array([-d[1], d[0]])
    P = np.r_[P, P[-1] + d * g + n_ * (.030 * (g / .24) ** 2)]
    tg = np.gradient(P, axis=0); tg /= np.linalg.norm(tg, axis=1)[:, None]
    no = np.c_[-tg[:, 1], tg[:, 0]]
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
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


def plan_image(nom, w, h, r, z, m):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('uv')
    f = bm.faces.new([bm.verts.new(q) for q in arrondi(w, h, r, z)])
    for l in f.loops:
        l[uv].uv = (l.vert.co.x / w + .5, l.vert.co.y / h + .5)
    me = bpy.data.meshes.new(nom); bm.to_mesh(me); bm.free()
    return objet(nom, me, m)


def ecran_mat(img, lum):
    x = mat('ecran', (.002, .002, .002), .07, 0, Specular_IOR_Level=.5)
    t = x.node_tree.nodes.new('ShaderNodeTexImage')
    t.image, t.extension = img, 'EXTEND'
    b = x.node_tree.nodes['Principled BSDF'].inputs
    x.node_tree.links.new(t.outputs['Color'], b['Emission Color'])
    b['Emission Strength'].default_value = lum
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
    L.append(plan_image('ecran', w - .0050, h - .0050, r - .0025, e + .00003, m))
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


def sol():
    bpy.ops.mesh.primitive_plane_add(size=6)
    bpy.context.object.data.materials.append(caoutchouc())
    bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 1.6, 0), rotation=(math.pi / 2, 0, 0))
    bpy.context.object.data.materials.append(mat('mur', (.010, .010, .012), .7))
    bpy.context.object.visible_shadow = False


# ------------------------------------------------------------------ les plans : préparer() puis f(s) -> (caméra, mm, netteté, ouverture, {objet: matrice})
G = {}
prise = lambda n, i, imax: charger(f'{T}/{n}_{min(max(int(i), 0), imax):03d}.jpg')


def base(img, **k):
    sol()
    G['tel'], G['tex'] = telephone(img, **k)


def chrono0():
    base(prise('chrono', 0, 71), lum=1.5)
    soleil(150, 24, 1.6, dec=.02)
    surface((-.42, .30, .20), (0, .02, 0), .10, .5, .5, (.75, .85, 1))


def chrono(s):
    k = s / 2.5
    choc = math.exp(-max(s - 2, 0) * 14) * (s >= 2)
    pos = mel((.060, -.036, .050), (.030, -.040, .062), k)
    v = (0, .0225, .008)
    return viser(pos, mel((.004, .020, .008), (0, .0215, .008), k), 16 - 12 * k + 2.5 * choc), 40 - 3 * choc, v, 9, {'tel': Matrix()}


def seance0():
    base(prise('seance', 0, 71))
    m = fonte()
    kettlebell(MT((.125, .150, 0)) @ rot(28, 'Z'), m)
    disque(MT((-.225, .270, .030)) @ rot(-18, 'Z'), m)
    soleil(128, 34, 4.2)
    surface((.5, -.3, .8), (0, 0, 0), .5, .5, 3, (.72, .84, 1))


def seance(s):
    # le téléphone tombe sur le sol, rebondit à peine, puis la caméra s'approche
    g = min(s / .20, 1)
    z = .30 * (1 - g * g) if s < .20 else .010 * max(0, math.sin((s - .20) / .11 * math.pi)) * (s < .31)
    a = 26 * (1 - g) if s < .20 else 5 * max(0, math.sin((s - .20) / .11 * math.pi)) * (s < .31)
    M = MT((0, 0, z)) @ rot(-9 - 14 * (1 - g), 'Z') @ MT((0, -.0748, 0)) @ rot(a, 'X') @ MT((0, .0748, 0))
    sec = .006 * math.exp(-(s - .2) * 16) * math.sin((s - .2) * 90) * (s > .2)
    k = sortir(s / 2.7, 2)
    return viser(mel((.05, -.285, .31), (.012, -.175, .245), k) + np.array([0, 0, sec]), mel((.0, .035, .01), (0, .004, .01), k), -7 + 5 * k), 42, (0, 0, .008), 9, {'tel': M}


def serie0():
    base(prise('serie', 0, 83), lum=1.25)
    m = fonte()
    disque(MT((.15, .345, .030)) @ rot(30, 'Z'), m)
    soleil(200, 26, 3.4, dec=.03)
    surface((.55, .25, .30), (0, 0, 0), .15, .5, 1.6, (.75, .86, 1))


def serie(s):
    # gros plan sur la charge et le bouton ; au toucher, on remonte vers le repos
    k, m = sortir(s / 1.6, 2), doux((s - 1.62) / .75)
    pos = mel(mel((-.052, -.128, .040), (-.030, -.122, .062), k), (.034, -.095, .215), m)
    v = mel(mel((-.006, -.036, .008), (.0, -.050, .008), k), (0, .034 - .004 * (s - 2), .008), m)
    return viser(pos, v, mel((-14,), (5,), m)[0] + 3 * k * (1 - m)), 38, v, 8 if m < .5 else 9, {'tel': rot(0, 'Z')}


def agenda0():
    base(prise('agenda', 0, 59))
    m = fonte()
    kettlebell(MT((.012, .112, 0)) @ rot(8, 'Z'), m)
    disque(MT((-.30, .42, .030)), m)
    soleil(215, 30, 3.8, dec=.02)
    surface((.6, -.1, .5), (0, 0, .08), .3, .6, 3, (.74, .85, 1))
    surface((-.3, .7, .35), (0, .1, .1), .2, .6, 5, (1, .86, .7))


APPUI = MT((0, -.018, .0005)) @ rot(68, 'X') @ MT((0, .0748, 0))       # adossé à la kettlebell


def agenda(s):
    k = .55 * sortir(s / 2, 2) + .45 * s / 2
    return viser(mel((-.23, -.39, .055), (.09, -.385, .115), k), mel((-.02, .0, .096), (.006, .0, .096), k), mel((-5,), (1.5,), k)[0]), 50, (0, 0, .075), 5.6, {'tel': APPUI}


def records0():
    base(prise('records', 0, 47))
    m = fonte()
    disque(MT((-.20, .285, .030)) @ rot(12, 'Z'), m)
    soleil(140, 28, 3.6, dec=.05)
    surface((.35, .15, .4), (0, 0, 0), .2, .5, 2, (.74, .85, 1))
    im = charger(f'{T}/carte.png')
    x, _ = ecran_mat(im, 1.35)
    l = .098
    h = l * im.size[1] / im.size[0]
    p = bpy.data.objects.new('carte', None); sc.collection.objects.link(p)
    for o in (dalle('tranche', l, h, .0052, -.0022, -.0002, mat('bord', (.05, .04, .12), .3, .6), .0004), plan_image('face', l, h, .0052, 0, x)):
        o.parent = p
    G['carte'] = p


def records(s):
    k = .6 * sortir(s / 2, 2) + .4 * s / 2
    c = sortir((s - .5) / .45, 4)
    C = MT(mel((0, .012, .006), (.0, -.010, .062), c)) @ rot(38 * c, 'X') @ rot(-10 * c + 5 * c * (s - 1), 'Y') @ Matrix.Scale(.55 + .45 * c, 4) if c > 0 else MT((0, 0, -.2))
    v = mel((0, .012, .012), (0, -.004, .046), c)
    return viser(mel((.085, -.150, .070), (.022, -.240, .190), k), mel((0, .02, .01), (0, .0, .034), k), 10 - 9 * k), 42, v, 8, {'tel': rot(-4, 'Z'), 'carte': C}


def nutrition0():
    base(prise('nutrition', 0, 59))
    soleil(50, 38, 3.6)
    surface((-.5, -.2, .6), (0, 0, 0), .3, .6, 2.4, (.74, .85, 1))
    ceinture(MT((-.092, .085, 0)) @ rot(-60, 'Z'))


def nutrition(s):
    k = .55 * sortir(s / 2, 2) + .45 * s / 2
    return viser(mel((-.020, -.060, .315), (.010, -.052, .262), k), mel((-.012, .030, .008), (0, .034, .008), k), mel((-24,), (-5,), k)[0]), 42, (0, .02, .008), 9, {'tel': rot(-3, 'Z')}


def ceinture_0():
    base(prise('ceinture', 0, 59), lum=1.25)
    soleil(205, 24, 3.6, dec=.045)
    surface((.55, .30, .35), (0, 0, 0), .15, .6, 2.2, (.74, .85, 1))
    ceinture(MT((.092, .100, 0)) @ rot(200, 'Z'), '#1238b8')


def ceinture_(s):
    k = .6 * sortir(s / 2, 2) + .4 * s / 2
    return viser(mel((-.075, -.105, .055), (-.030, -.170, .165), k), mel((0, .042, .008), (.004, .012, .008), k), mel((-13,), (-3,), k)[0]), 40, mel((0, .045, .008), (0, .03, .008), k), 8, {'tel': rot(4, 'Z')}


MUR = ('chrono_060', 'mur_seance480', 'mur_historique820', 'mur_profil330', 'serie_030', 'mur_ceinture0', 'mur_accueil0', 'nutrition_058', 'mur_records200', 'mur_rounds0', 'mur_historique0', 'serie_070', 'mur_jjb0', 'mur_profil1050', 'agenda_059')


def mur0():
    sol()
    dx, dy = .094, .178
    ordre = [7, 6, 5, 8, 9, 10, 4, 3, 2, 11, 12, 13, 1, 0, 14]
    n = 0
    for c in range(-2, 3):
        for l in range(-2, 3):
            p, _ = telephone(charger(f'{T}/' + MUR[(ordre + ordre)[n % 15] if (c or l) else 6] + '.jpg'), 1.1)
            p.matrix_world = MT((c * dx, l * dy + (.089 if c % 2 else 0), 0))
            n += 1
    soleil(130, 32, 3.6, pas=.16, plein=.07)
    surface((.6, -.6, 1.2), (0, 0, 0), .8, .8, 6, (.74, .85, 1))


def mur(s):
    k = .85 * sortir(s / 1.7, 3) + .15 * s / 4
    return viser(mel((.03, -.12, .13), (.0, -.10, .98), k), mel((0, 0, .008), (0, -.005, .008), k), mel((-28,), (-10,), k)[0] + 0), 42, (0, 0, .008), 11, {}


F = {'chrono': (chrono0, chrono), 'seance': (seance0, seance), 'serie': (serie0, serie), 'agenda': (agenda0, agenda), 'records': (records0, records), 'nutrition': (nutrition0, nutrition), 'ceinture': (ceinture_0, ceinture_), 'mur': (mur0, mur)}
LIM = {'chrono': 71, 'seance': 71, 'serie': 83, 'agenda': 59, 'records': 47, 'nutrition': 59, 'ceinture': 59}
DEC = {'seance': 11, 'agenda': 6, 'nutrition': 2, 'ceinture': 2}


def poser(o, M, f):
    o.matrix_world = M
    o.keyframe_insert('location', frame=f)
    o.keyframe_insert('rotation_quaternion' if o.rotation_mode == 'QUATERNION' else 'rotation_euler', frame=f)
    o.keyframe_insert('scale', frame=f)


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
    t0 = time.time()
    im = sc.render.image_settings
    im.media_type = 'IMAGE'; im.file_format, im.color_mode, im.color_depth = 'PNG', 'RGB', '16'
    sc.render.filepath = f[:-4] + '.tmp.png'
    bpy.ops.render.render(write_still=True)
    os.rename(f[:-4] + '.tmp.png', f)
    print('IMAGE', n, round(time.time() - t0, 1), flush=True)
