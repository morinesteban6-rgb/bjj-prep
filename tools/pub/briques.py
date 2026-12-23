"""Briques communes des images et de la vidéo (réglages : LARG, ECH, FILS)"""
import sys, os, math
BL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'blender')
sys.path.insert(0, BL)
import numpy as np, bpy, bmesh
from mathutils import Vector, Matrix
import perso as P, moteur as Mo, mascotte as Ma
O = os.path.dirname(os.path.abspath(__file__))
W, ECH = int(os.environ.get('LARG', 540)), int(os.environ.get('ECH', 32))
bpy.ops.wm.open_mainfile(filepath=os.path.join(os.path.abspath(BL), 'mascotte.blend'))
sc = bpy.context.scene
arm = bpy.data.objects['squelette']
for o in list(bpy.data.objects):
    if o.type == 'LIGHT':
        bpy.data.objects.remove(o)
sc.render.engine = 'CYCLES'
sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = ECH, True, 6
sc.cycles.sample_clamp_indirect = 4
sc.render.threads_mode, sc.render.threads = 'FIXED', int(os.environ.get('FILS', 4))
sc.render.film_transparent = False
sc.render.resolution_x, sc.render.resolution_y = W, W * 16 // 9
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Punchy'
bg = sc.world.node_tree.nodes['Background'].inputs
bg[0].default_value, bg[1].default_value = (.05, .06, .16, 1), .10
VIO, CLAIR = (.16, .03, 1.0), (.26, .12, 1.0)
lin = lambda h: tuple(((int(h[i:i+2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5))


def mat(nom, c, r=.5, m=0, em=0, emc=None):
    x = bpy.data.materials.new(nom)
    x.use_nodes = True
    b = x.node_tree.nodes['Principled BSDF'].inputs
    b['Base Color'].default_value, b['Roughness'].default_value, b['Metallic'].default_value = (*c, 1), r, m
    if em:
        b['Emission Color'].default_value, b['Emission Strength'].default_value = (*(emc or c), 1), em
    return x


def lampe(pos, vers, taille, w, c, haut=None):
    l = bpy.data.lights.new('l', 'AREA')
    l.size, l.energy, l.color = taille, w, c
    if haut:
        l.shape, l.size_y = 'RECTANGLE', haut
    o = bpy.data.objects.new('l', l)
    o.location = pos
    o.rotation_euler = (Vector(vers) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(o)


def camera(pos, vers, mm, flou=None, f=2.0, roulis=0):
    c = sc.camera
    c.data.type, c.data.lens, c.data.sensor_fit, c.data.sensor_height = 'PERSP', mm, 'VERTICAL', 36
    c.location = pos
    q = (Vector(vers) - Vector(pos)).to_track_quat('-Z', 'Y')
    c.rotation_euler = (q.to_matrix() @ Matrix.Rotation(math.radians(roulis), 3, 'Z')).to_euler()
    if flou:
        c.data.dof.use_dof, c.data.dof.focus_distance, c.data.dof.aperture_fstop = True, (Vector(flou) - Vector(pos)).length, f


def fond(y=5.5, z=1.5, r=4.2, f=.16):
    # lueur violette au loin, pour détacher la silhouette
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, y, z), rotation=(math.pi / 2, 0, 0))
    o = bpy.context.object
    o.scale = (2 * r, 2 * r, 1)
    m = mat('fond', (0, 0, 0), 1)
    N, L = m.node_tree.nodes, m.node_tree.links
    c, g, mp, mm = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeTexGradient'), N.new('ShaderNodeMapping'), N.new('ShaderNodeMath')
    g.gradient_type = 'QUADRATIC_SPHERE'
    L.new(c.outputs['Object'], mp.inputs[0])
    mp.inputs['Scale'].default_value = (2, 2, 2)
    L.new(mp.outputs[0], g.inputs[0])
    mm.operation = 'MULTIPLY'
    mm.inputs[1].default_value = f
    L.new(g.outputs[1], mm.inputs[0])
    b = N['Principled BSDF'].inputs
    b['Emission Color'].default_value = (.22, .12, 1, 1)
    L.new(mm.outputs[0], b['Emission Strength'])
    o.data.materials.append(m)


def tatami(couleur='#12142a', n=5):
    m = mat('tatami', lin(couleur), .42)
    nt = m.node_tree
    tc, no, bu = (nt.nodes.new('ShaderNode' + x) for x in ('TexCoord', 'TexNoise', 'Bump'))
    no.inputs['Scale'].default_value, no.inputs['Detail'].default_value = 260, 3
    bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = .25, .002
    nt.links.new(tc.outputs['Object'], no.inputs['Vector'])
    nt.links.new(no.outputs[0], bu.inputs['Height'])
    nt.links.new(bu.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])
    for i in range(-n, n + 1):
        for j in range(-n, n + 1):
            bpy.ops.mesh.primitive_cube_add(size=1, location=(i + .5 * (j % 2), j, -.02))
            o = bpy.context.object
            o.scale = (.994, .994, .04)
            bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
            b = o.modifiers.new('b', 'BEVEL')
            b.width, b.segments = .006, 3
            o.data.materials.append(m)


def rubis(pts, larg, lum=(0, 1), force=6, n=500, normale=None, fin=.004, bout=4):
    """ceinture lumineuse le long d'une courbe lisse ; lum : portion allumée"""
    from scipy.interpolate import CubicSpline
    pts = np.array(pts, float)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    cs = CubicSpline(d / d[-1], pts)
    t = np.linspace(0, 1, n)
    p, tg = cs(t), cs(t, 1)
    tg /= np.linalg.norm(tg, axis=1)[:, None]
    me = bpy.data.meshes.new('ceinture')
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('uv')
    prev, S_ = None, []
    pr = np.linspace(-1, 1, 9)
    for i in range(n):
        k = normale(t[i], p[i]) if normale else np.array([0, 0, 1.])
        k = np.array(k, float)
        c = np.cross(tg[i], k)
        c /= np.linalg.norm(c)
        nn = np.cross(c, tg[i])
        S_.append([bm.verts.new(p[i] + c * u * larg / 2 + nn * fin * (1 - .5 * u * u)) for u in pr] +
                  [bm.verts.new(p[i] + c * u * larg / 2 - nn * fin * (1 - .5 * u * u)) for u in pr[::-1]])
    m = len(S_[0])
    for i in range(n - 1):
        for j in range(m):
            f = bm.faces.new((S_[i][j], S_[i][(j + 1) % m], S_[i + 1][(j + 1) % m], S_[i + 1][j]))
            f.smooth = True
            v = lambda q: (q if q < 9 else 17 - q) / 8
            for l, (a, q) in zip(f.loops, ((i, j), (i, (j + 1) % m), (i + 1, (j + 1) % m), (i + 1, j))):
                l[uv].uv = (a / (n - 1), v(q))
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('ceinture_lum', me)
    sc.collection.objects.link(o)
    x = mat('ceinture_lum', lin('#4a22e0'), .75)
    nt = x.node_tree
    N, L = nt.nodes, nt.links
    a = N.new('ShaderNodeUVMap')
    s = N.new('ShaderNodeSeparateXYZ')
    L.new(a.outputs[0], s.inputs[0])

    def ma(op, u, v, c=False):
        q = N.new('ShaderNodeMath')
        q.operation, q.use_clamp = op, c
        for i, w in enumerate((u, v)):
            if isinstance(w, (int, float)):
                q.inputs[i].default_value = w
            else:
                L.new(w, q.inputs[i])
        return q.outputs[0]
    v = ma('ABSOLUTE', ma('SUBTRACT', s.outputs['Y'], .5), 0)
    bord = ma('MULTIPLY', ma('SUBTRACT', v, .36), 14, True)          # liseré lumineux
    cot = ma('MULTIPLY', ma('ABSOLUTE', ma('SINE', ma('MULTIPLY', s.outputs['Y'], 34), 0), 0), .10)     # coutures
    mont = ma('MULTIPLY', ma('SUBTRACT', s.outputs['X'], lum[0]), 1 / max(lum[1] - lum[0], .01), True)
    e = ma('MULTIPLY', ma('ADD', ma('ADD', bord, cot), .05), ma('ADD', ma('POWER', mont, 2.2), .03))
    b = N['Principled BSDF'].inputs
    b['Emission Color'].default_value = (*CLAIR, 1)
    L.new(ma('MULTIPLY', e, force), b['Emission Strength'])
    # bout noir et ses barrettes blanches, comme une vraie ceinture
    long = float(np.sum(np.linalg.norm(np.diff(p, axis=0), axis=1)))
    if bout:
        m_ = lambda a_, b_: ma('MULTIPLY', ma('GREATER_THAN', s.outputs['X'], a_), ma('LESS_THAN', s.outputs['X'], b_))
        u = larg / long
        fin_ = 1 - .9 * u
        noir = m_(fin_ - 2.6 * u, fin_)
        bl = None
        for k in range(bout):
            a_ = fin_ - 2.25 * u + k * .5 * u
            z = m_(a_, a_ + .17 * u)
            bl = z if bl is None else ma('ADD', bl, z)
        mx = N.new('ShaderNodeMix')
        mx.data_type = 'RGBA'
        ci = [i for i in mx.inputs if i.type == 'RGBA']
        ci[0].default_value, ci[1].default_value = (*lin('#4a22e0'), 1), (.004, .004, .006, 1)
        L.new(noir, mx.inputs[0])
        L.new([o_ for o_ in mx.outputs if o_.type == 'RGBA'][0], b['Base Color'])
        ee = ma('ADD', ma('MULTIPLY', ma('MULTIPLY', e, force), ma('SUBTRACT', 1, ma('MULTIPLY', noir, .93))), ma('MULTIPLY', bl, force * .35))
        mc = N.new('ShaderNodeMix')
        mc.data_type = 'RGBA'
        cc = [i for i in mc.inputs if i.type == 'RGBA']
        cc[0].default_value, cc[1].default_value = (*CLAIR, 1), (1, .97, 1, 1)
        L.new(bl, mc.inputs[0])
        L.new([o_ for o_ in mc.outputs if o_.type == 'RGBA'][0], b['Emission Color'])
        L.new(ee, b['Emission Strength'])
    o.data.materials.append(x)
    return p


def arrondi(w, h, r, z, n=16):
    v = []
    for cx, cy, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            v.append((cx + r * math.cos(a), cy + r * math.sin(a), z))
    return v


def tel(img, M, lum=1.0):
    """iPhone 71,5 x 149,6 mm couché à plat, écran vers +Z ; M : matrice d'objet (échelle comprise)"""
    w, h, r, e = .0715, .1496, .0125, .0083
    for nom, dw, z0, z1, m in (('corps', 0, -e/2, e/2 - .0004, mat('titane', (.10, .10, .13), .28, 1)), ('verre', .0022, e/2 - .0006, e/2, mat('verre', (.002, .002, .003), .06))):
        bm = bmesh.new()
        f = bm.faces.new([bm.verts.new(q) for q in arrondi(w - dw, h - dw, r - dw/2, z0)])
        g = bmesh.ops.extrude_face_region(bm, geom=[f])
        bmesh.ops.translate(bm, vec=(0, 0, z1 - z0), verts=[q for q in g['geom'] if isinstance(q, bmesh.types.BMVert)])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(nom)
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(nom, me)
        o.data.materials.append(m)
        if nom == 'corps':
            b = o.modifiers.new('b', 'BEVEL')
            b.width, b.segments, b.limit_method, b.angle_limit = .0016, 5, 'ANGLE', 1
        o.matrix_world = M
        sc.collection.objects.link(o)
    ew, eh = w - .0052, h - .0052
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('uv')
    f = bm.faces.new([bm.verts.new(q) for q in arrondi(ew, eh, r - .0026, e/2 + .00004)])
    for l in f.loops:
        l[uv].uv = (l.vert.co.x / ew + .5, l.vert.co.y / eh + .5)
    me = bpy.data.meshes.new('ecran')
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('ecran', me)
    o.matrix_world = M
    sc.collection.objects.link(o)
    x = mat('ecran', (0, 0, 0), .35)
    x.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .12
    t = x.node_tree.nodes.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(f'{O}/i_{img}.png')
    b = x.node_tree.nodes['Principled BSDF'].inputs
    x.node_tree.links.new(t.outputs['Color'], b['Emission Color'])
    b['Emission Strength'].default_value = lum
    o.data.materials.append(x)


def perso(pose='garde', ceint='#5a2fd0', lac=0, cacher=False):
    p, poings = Ma.POSES[pose] if isinstance(pose, str) else pose
    p = {**p, 'lacet': lac}
    vis = set(Ma.TETE_OBJ + Ma.GI + ['piedL', 'piedR', 'cheveux', 'barbe_nette'] + [('poing' if s in poings else 'main') + s for s in 'LR'] + ['plein' + s for s in poings])
    Mo.poser(arm, p)
    for o in bpy.data.objects:
        if o.type == 'MESH' and o.parent == arm or (o.type == 'MESH' and any(q.type == 'ARMATURE' for q in o.modifiers)):
            o.hide_render = cacher or o.name not in vis
            o.is_holdout, o.visible_camera = False, True
    for n, c in (('kimono', '#f1f1f4'), ('kimono_pantalon', '#ececf1'), ('col', '#f4f4f6'), ('ceinture', ceint), ('iris', '#5b3a22')):
        bpy.data.materials[n].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*lin(c), 1)


def spirale(c, r0, r1, z0, z1, tours, a0, n=60, pz=1.1):
    t = np.linspace(0, 1, n)
    a = math.radians(a0) + t * tours * 2 * math.pi
    r = r0 + (r1 - r0) * t
    return np.c_[c[0] + r * np.cos(a), c[1] + r * np.sin(a), z0 + (z1 - z0) * t ** pz]


def rendre(sortie):
    im = sc.render.image_settings
    im.media_type = 'IMAGE'
    im.file_format, im.color_mode, im.color_depth = 'PNG', 'RGB', '16'
    sc.render.filepath = sortie
    bpy.ops.render.render(write_still=True)
