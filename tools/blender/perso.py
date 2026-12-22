"""Personnage 3D de BJJ Prep : sculpture par champs de distance, squelette, poses et rendu Cycles.
Repère : Z en haut, le perso regarde vers -Y, sa gauche est du côté +X. Unités : mètres."""
import math
import numpy as np
from numpy.linalg import norm
from skimage.measure import marching_cubes
from scipy.interpolate import PchipInterpolator
import bpy
from mathutils import Matrix, Vector

V = lambda *a: np.array(a, float)
unit = lambda v: v / norm(v)

# ---------- squelette au repos (bras à 45 degrés) ----------
S45 = math.sqrt(.5)
ARM = V(S45, 0, -S45)
SH = V(.200, .01, 1.375)
EL = SH + ARM * .27
WR = EL + ARM * .25
HIP = V(.092, .005, .90)
KN = V(.105, -.005, .485)
AN = V(.110, .015, .085)
FWD = V(0, -1, 0)
UP = V(0, 0, 1)


def mir(v):
    return v * V(-1, 1, 1)


# nom : (tête, queue, direction de l'avant, parent)
BONES = {
    'pelvis': (V(0, 0, .90), V(0, 0, 1.02), FWD, None),
    'spine': (V(0, 0, 1.02), V(0, 0, 1.20), FWD, 'pelvis'),
    'chest': (V(0, 0, 1.20), V(0, 0, 1.43), FWD, 'spine'),
    'neck': (V(0, .01, 1.43), V(0, .005, 1.52), FWD, 'chest'),
    'head': (V(0, .005, 1.52), V(0, .005, 1.75), FWD, 'neck'),
    'tail': (V(0, -.13, 1.03), V(0, -.13, .80), FWD, 'pelvis'),
    'basque': (V(0, .10, .985), V(0, .10, .79), FWD, 'pelvis'),
}
for s, m in (('L', lambda v: v), ('R', mir)):
    BONES['uarm' + s] = (m(SH), m(EL), FWD, 'chest')
    BONES['farm' + s] = (m(EL), m(WR), FWD, 'uarm' + s)
    BONES['hand' + s] = (m(WR), m(WR + ARM * .16), FWD, 'farm' + s)
    BONES['thigh' + s] = (m(HIP), m(KN), FWD, 'pelvis')
    BONES['shin' + s] = (m(KN), m(AN), FWD, 'thigh' + s)
    BONES['genou' + s] = (m(KN), m(KN + V(0, 0, -.08)), FWD, 'thigh' + s)
    BONES['coude' + s] = (m(EL), m(EL + ARM * .08), FWD, 'uarm' + s)
    BONES['foot' + s] = (m(AN), m(AN + V(0, -.15, -.055)), UP, 'shin' + s)


# ---------- champs de distance ----------
def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def ell(p, c, r):
    q = p - c
    k0 = norm(q / r, axis=1)
    k1 = norm(q / (np.asarray(r) ** 2), axis=1) + 1e-9
    return k0 * (k0 - 1) / k1


def cone(p, a, b, r1, r2):
    ab = b - a
    t = np.clip((p - a) @ ab / (ab @ ab), 0, 1)
    return norm(p - (a + t[:, None] * ab), axis=1) - (r1 + (r2 - r1) * t)


def box(p, c, h, r, R=None):
    q = p - c
    if R is not None:
        q = q @ R
    q = np.abs(q) - (np.asarray(h) - r)
    return norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(axis=1), 0) - r


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def bruit(p, f, seed=0):
    r = np.random.RandomState(seed)
    o = np.zeros(len(p))
    for _ in range(7):
        d = r.normal(size=3)
        d = d / norm(d) * f * r.uniform(.7, 1.4)
        o += np.sin(p @ d + r.uniform(0, 6.28))
    return o / 7


def mesher(f, lo, hi, h):
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    ax = [np.arange(lo[i], hi[i] + h, h) for i in range(3)]
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1)
    sh = G.shape[:3]
    P = G.reshape(-1, 3)
    d = np.concatenate([f(P[i:i + 400000]) for i in range(0, len(P), 400000)]).reshape(sh)
    v, t, _, _ = marching_cubes(d.astype(np.float32), 0, spacing=(h, h, h))
    return v + lo, t


# ---------- vêtements ----------
PROF = np.array([  # z, demi-largeur, demi-profondeur, centre y
    [.70, .214, .172, .006], [.80, .206, .162, .006], [.90, .192, .148, .006],
    [.98, .166, .126, .004], [1.03, .155, .116, .002], [1.10, .158, .117, .0],
    [1.20, .186, .130, .0], [1.30, .210, .138, .004], [1.375, .200, .118, .010],
    [1.42, .166, .100, .014], [1.455, .098, .080, .014], [1.52, .066, .066, .012]])
BELT_Z = 1.03
_prof = PchipInterpolator(PROF[:, 0], PROF[:, 1:])


def torse(p):
    z = p[:, 2]
    rx, ry, cy = _prof(np.clip(z, .70, 1.52)).T
    x, y = p[:, 0], p[:, 1] - cy
    n = 2.35
    k = (np.abs(x / rx) ** n + np.abs(y / ry) ** n) ** (1 / n) + 1e-9
    return (k - 1) * np.sqrt(x * x + y * y + 1e-9) / k


def le_long(p, a, b):
    return (p - a) @ unit(b - a)


def veste_pleine(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    d = torse(p)
    bras = smin(cone(q, SH - ARM * .01, EL, .063, .067), cone(q, EL, WR + ARM * .03, .068, .062), .03)
    s = le_long(q, SH, WR)
    az = np.arctan2(q[:, 1] - .01, (q - SH) @ V(S45, 0, S45))
    # plis en anneaux au coude et au bas de manche
    plis = np.exp(-((s - .27) / .075) ** 2) * np.sin(s * 118 + 1.6 * np.sin(az * 2 + .5) + 14 * s * np.sin(az)) * .0036 * (.25 + .75 * step(-.6, .8, np.sin(az - .6)))
    plis += np.exp(-((s - .43) / .06) ** 2) * np.sin(s * 95 + 2.4 * np.sin(az + .6)) * .0026 * (.3 + .7 * step(-.6, .8, np.sin(az * 2)))
    d = smin(d, bras + plis, .055)
    d += bruit(p * V(1, 1, .55), 26, 3) * .0028
    # tissu pincé au-dessus et au-dessous de la ceinture
    a2 = np.arctan2(p[:, 0], -p[:, 1])
    d += np.exp(-((p[:, 2] - BELT_Z) / .085) ** 2) * np.sin(a2 * 15 + 2 * np.sin(a2 * 4)) * .0026
    return d


# bord avant de la veste : droite qui part du cou et croise jusqu'à la hanche opposée
def bord(p, sens):
    """distance signée dans le plan de face au bord du revers ; > 0 : vers l'intérieur du tissu"""
    a, b = V(.070 * sens, 1.455), V(-.040 * sens, BELT_Z)
    c = V(-.075 * sens, .74)
    out = None
    for u, v in ((a, b), (b, c)):
        e = unit(v - u)
        nrm = V(e[1], -e[0]) * sens
        dd = (p[:, [0, 2]] - u) @ nrm
        out = dd if out is None else np.where(p[:, 2] > BELT_Z, out, dd)
    return -out


def veste(p):
    d = veste_pleine(p)
    sh = np.maximum(d, -(d + .011))
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    s = le_long(q, SH, WR)
    sh = np.maximum(sh, np.where(q[:, 0] > .25, s - .475, -1))       # bout de manche
    ourlet = .775 + .012 * np.sin(p[:, 0] * 14 + 1)
    sh = np.maximum(sh, ourlet - p[:, 2])
    sh = np.maximum(sh, p[:, 2] - (1.475 + .25 * (p[:, 1] - .01)))
    av = p[:, 1] < .02
    # encolure : ouverte là où aucun des deux pans ne couvre
    couv = np.maximum(bord(p, 1), bord(p, -1))
    sh = np.where(av, smax(sh, -couv, .004), sh)
    # fentes de côté
    f = np.maximum(np.abs(p[:, 1] - .01) - .004 - .05 * np.clip(.90 - p[:, 2], 0, 1), p[:, 2] - .90)
    sh = np.where(np.abs(p[:, 0]) > .1, np.maximum(sh, -f), sh)
    return sh


def revers(p, sens):
    """bande épaisse du col, posée sur la veste"""
    d = veste_pleine(p) - (.0125 if sens > 0 else .006)
    b = bord(p, sens)
    w = .046
    band = np.abs(b - w / 2) - w / 2
    dos = np.maximum(np.abs(p[:, 2] - (1.455 + .25 * (p[:, 1] - .01))) - .028, np.maximum(-(p[:, 1] - .0), np.abs(p[:, 0]) - .085))
    front = np.maximum(band, p[:, 1] - .012)
    front = np.maximum(front, p[:, 2] - (1.485 + .2 * p[:, 1]))
    z = np.minimum(front, dos)
    o = smax(np.maximum(d, -(d + .022)), z, .006)
    if sens < 0:   # le pan de dessous disparaît sous l'autre
        o = np.maximum(o, bord(p, 1) + .002)
    return np.maximum(o, .785 - p[:, 2])


def ceinture(p):
    d = veste_pleine(p)
    b = np.abs(p[:, 2] - BELT_Z - .010 * p[:, 1] / .12) - .0215
    o = smax(d - .017, b, .007)
    o = np.maximum(o, -(d + .004))
    c = V(.0, -.150, BELT_Z)
    noeud = box(p, c, (.030, .024, .024), .013, np.array(Matrix.Rotation(.35, 3, 'Y')))
    return smin(o, noeud, .006)


def pans(p):
    o = None
    for s, ang, L in ((1, .30, .115), (-1, -.36, .105)):
        R = np.array(Matrix.Rotation(-ang, 3, 'Y'))
        c = V(.0, -.170, BELT_Z - .008) + R @ V(0, 0, -L)
        c[1] -= .003 * s
        d = box(p, c, (.0195, .0065, L), .005, R)
        o = d if o is None else np.minimum(o, d)
    return o


def pantalon(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    bas = AN + V(.0, .004, .02)
    j = smin(cone(q, HIP + V(-.004, .008, .0), KN, .091, .079), cone(q, KN, bas, .078, .076), .04)
    s = (HIP[2] - p[:, 2])
    az = np.arctan2(q[:, 1], q[:, 0] - .105)
    plis = np.exp(-((s - .42) / .08) ** 2) * np.sin(s * 96 + 1.8 * np.sin(az * 2)) * .0038 * (.2 + .8 * step(-.5, .8, np.sin(az)))
    plis += np.exp(-((s - .70) / .07) ** 2) * np.sin(s * 88 + 2.6 * np.sin(az + 1)) * .0044 * (.35 + .65 * step(-.6, .8, np.sin(az * 2 + 1)))
    j = j + plis
    d = smin(ell(p, V(0, .012, .925), (.146, .114, .13)), j, .035)
    d += bruit(p * V(1, 1, .5), 24, 8) * .003
    d = np.where(p[:, 2] < .40, np.maximum(d, -(d + .010)), d)
    return np.maximum(np.maximum(d, .115 + .01 * np.sin(az) - p[:, 2]), p[:, 2] - 1.03)


# ---------- corps ----------
HC = V(0, .008, 1.635)


def tete(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    d = ell(p, HC + V(0, .012, .012), (.090, .106, .103))
    d = smin(d, ell(p, HC + V(0, -.022, -.050), (.070, .078, .072)), .05)
    d = smin(d, ell(q, HC + V(.044, -.030, -.074), (.024, .036, .026)), .030)        # angle de la mâchoire
    d = smin(d, ell(p, HC + V(0, -.068, -.103), (.036, .026, .021)), .030)           # menton
    d = smax(d, -ell(q, HC + V(.036, -.118, .0), (.026, .022, .019)), .022)          # orbites
    d = smin(d, cone(p, HC + V(0, -.096, .010), HC + V(0, -.115, -.030), .0095, .0135), .015)  # nez
    d = smin(d, ell(q, HC + V(.009, -.104, -.034), (.009, .009, .007)), .008)
    d = smin(d, ell(q, HC + V(.045, -.070, -.028), (.022, .020, .018)), .025)        # pommettes
    d = smin(d, ell(p, HC + V(0, -.086, -.057), (.021, .012, .007)), .010)
    d = smin(d, ell(p, HC + V(0, -.083, -.071), (.018, .012, .008)), .010)
    o = ell(q, HC + V(.092, .012, -.012), (.013, .023, .032))                       # oreilles
    o = smax(o, -ell(q, HC + V(.103, .006, -.010), (.008, .013, .020)), .006)
    d = smin(d, o, .008)
    return d


def bouche(p):
    x = np.abs(p[:, 0])
    z = HC[2] - .0655 + .0085 * (x / .026) ** 2          # léger sourire
    trait = np.hypot(np.maximum(x - .025, 0), p[:, 2] - z) - .0021
    return np.maximum(np.maximum(np.abs(tete(p)) - .0011, trait), p[:, 1] - (HC[1] - .05))


def barbe(p):
    """barbe courte : fine couche sur la mâchoire, le menton et la moustache"""
    q = p - HC
    x = np.abs(q[:, 0])
    a = np.arctan2(x, -q[:, 1])
    haut = np.interp(a, [0, .20, .42, .62, .9, 1.2, 1.45, 1.7], [-.040, -.042, -.050, -.066, -.052, -.030, .012, .02])
    ep = .0042 * step(.0, .014, haut - q[:, 2]) + .0006
    d = tete(p) - ep - bruit(p, 190, 4) * .0016 - bruit(p, 420, 9) * .0010
    d = smax(d, q[:, 2] - haut, .004)
    d = smax(d, q[:, 1] - .004, .004)                                    # s'arrête devant l'oreille
    levres = ell(q * V(1, 0, 1), V(0, 0, -.0655), (.031, 1, .0085))       # laisse la bouche visible
    return smax(d, -levres, .003)


def cou(p):
    d = cone(p, V(0, .018, 1.40), V(0, .012, 1.57), .069, .060)
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    d = smin(d, cone(q, V(.0, .02, 1.435), V(.075, .02, 1.405), .040, .030), .04)
    b = torse(p) + .014
    b = np.maximum(smax(b, p[:, 2] - 1.425, .05), 1.12 - p[:, 2])
    b = np.maximum(b, np.maximum(q[:, 0] - .092 + .16 * np.clip(1.34 - p[:, 2], 0, 1), p[:, 1] - .0))   # seulement l'échancrure
    d = smin(d, b, .04)
    return smax(d, -cone(p, V(0, -.128, 1.36), V(0, -.135, 1.15), .009, .009), .02)


def cheveux(p):
    a = np.arctan2(p[:, 0], -(p[:, 1] - HC[1]))
    d = ell(p, HC + V(0, .014, .014), (.0965, .113, .112))
    # volume du dessus, balayé vers l'arrière
    d = smin(d, ell(p, HC + V(.0, -.022, .092), (.066, .082, .038)), .03)
    meche = np.sin(p[:, 0] * 210 + 9 * np.sin(p[:, 1] * 22) + p[:, 2] * 30)
    d += meche * .0021 * step(.02, .09, p[:, 2] - HC[2]) + bruit(p, 60, 5) * .0022
    aa = np.abs(a)
    ligne = HC[2] + np.interp(aa, [0, .45, .75, 1.0, 1.25, 1.42, 1.75, 2.1, 3.15],
                              [.062, .064, .056, .036, .012, -.018, .010, -.045, -.078])
    d = smax(d, ligne - p[:, 2], .007)
    return d


def main(p):
    """repère local : X = largeur (pouce vers +X), Y = vers les doigts, Z = dos de la main"""
    d = box(p, V(0, .046, 0), (.040, .046, .0145), .0135)
    d = smin(d, cone(p, V(0, -.035, 0), V(0, .02, 0), .0265, .026), .02)
    for x, L, y0, e in ((.029, .040, .088, .07), (.0095, .046, .092, .02), (-.010, .043, .090, -.03), (-.029, .033, .084, -.10)):
        a = V(x, y0, 0)
        b = a + V(e * .035, L * .62, -.004)
        c = b + V(e * .02, L * .55, -.012)
        f = smin(cone(p, a, b, .0098, .0092), cone(p, b, c, .0092, .0080), .004)
        d = smin(d, f, .006)
    a = V(.030, .022, -.004)
    b = a + V(.028, .034, -.006)
    c = b + V(.008, .030, -.003)
    return smin(d, smin(cone(p, a, b, .0145, .0110), cone(p, b, c, .0110, .0088), .005), .012)


PRISE = V(0, .078, -.027)       # centre de la prise dans le repère de la main


def poing(p):
    """main fermée autour d'une poignée (axe X local) ; même repère que main()"""
    d = box(p, V(0, .044, 0), (.040, .046, .0150), .0140)
    d = smin(d, cone(p, V(0, -.035, 0), V(0, .02, 0), .0265, .026), .02)
    for x, e in ((.029, 1.0), (.0095, 1.05), (-.010, 1.0), (-.029, .92)):
        pts = [V(x, .084, .000), V(x, .078 + .034 * e, -.020), V(x, .080, -.054 * e), V(x, .050, -.046)]
        f = smin(smin(cone(p, pts[0], pts[1], .0112, .0105), cone(p, pts[1], pts[2], .0105, .0098), .004), cone(p, pts[2], pts[3], .0098, .0088), .004)
        d = smin(d, f, .005)
    a, b, c = V(.030, .020, -.006), V(.047, .056, -.034), V(.018, .080, -.066)
    return smin(d, smin(cone(p, a, b, .0150, .0120), cone(p, b, c, .0120, .0100), .005), .010)


def pied(p):
    """pied gauche dans le repère du monde, cheville en AN"""
    q = p - V(AN[0], AN[1], 0)
    d = cone(q, V(0, .004, .20), V(0, .006, .075), .043, .037)
    d = smin(d, ell(q, V(0, .034, .034), (.032, .036, .036)), .03)
    d = smin(d, cone(q, V(0, .0, .055), V(-.004, -.105, .026), .036, .022), .035)
    d = smin(d, cone(q, V(.018, .02, .026), V(.022, -.100, .019), .024, .019), .03)
    d = smin(d, cone(q, V(-.026, -.105, .024), V(.030, -.092, .018), .021, .016), .02)
    for x, y, r in ((-.029, -.158, .0155), (-.006, -.160, .0112), (.0115, -.152, .0105), (.0270, -.140, .0100), (.0405, -.124, .0095)):
        o = V(x * .85, -.11, .021)
        d = smin(d, smin(cone(q, o, V(x, y, r * .95), r * .92, r), 9, .001), .0065)
    d = smin(d, ell(q, V(-.036, .008, .083), (.010, .012, .012)), .012)
    d = smin(d, ell(q, V(.036, .014, .076), (.010, .012, .012)), .012)
    return smax(d, .001 - q[:, 2], .006)


# ---------- Blender ----------
def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c] + [1]


def matiere(nom, coul, rough=.6, sss=0, tissu=0, spec=.4, sheen=0):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(coul)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = spec
    if sss:
        b.inputs['Subsurface Weight'].default_value = sss
        b.inputs['Subsurface Radius'].default_value = (.012, .004, .002)
        b.inputs['Subsurface Scale'].default_value = 1
    if sheen:
        b.inputs['Sheen Weight'].default_value = sheen
    if tissu:   # grain de riz du kimono ; repère « Generated » figé au repos
        tc = nt.nodes.new('ShaderNodeAttribute')
        tc.attribute_name = 'repos'
        w = nt.nodes.new('ShaderNodeTexVoronoi')
        w.inputs['Scale'].default_value = tissu
        bp = nt.nodes.new('ShaderNodeBump')
        bp.inputs['Strength'].default_value = .28
        bp.inputs['Distance'].default_value = .0015
        nt.links.new(tc.outputs['Vector'], w.inputs['Vector'])
        nt.links.new(w.outputs['Distance'], bp.inputs['Height'])
        nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m


TETE = {'tete', 'barbe', 'bouche', 'cheveux', 'blancL', 'blancR', 'irisL', 'irisR', 'refletL', 'refletR', 'sourcilL', 'sourcilR', 'paupiereL', 'paupiereR'}


def objet(nom, v, t, mat, poids, arm, liss=4):
    if nom in TETE:
        c = HC + V(0, 0, -.09)
        v = (v - c) * 1.05 + c + V(0, -.004, -.020)
    me = bpy.data.meshes.new(nom)
    me.from_pydata(v.tolist(), [], t.tolist())
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.materials.append(mat)
    ob = bpy.data.objects.new(nom, me)
    bpy.context.collection.objects.link(ob)
    if liss:
        md = ob.modifiers.new('lisse', 'SMOOTH')
        md.factor, md.iterations = .5, liss
        dg = bpy.context.evaluated_depsgraph_get()
        me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        ob.modifiers.clear()
        ob.data = me2
        me = me2
    at = me.attributes.new('repos', 'FLOAT_VECTOR', 'POINT')
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', co)
    at.data.foreach_set('vector', co)
    co = co.reshape(-1, 3)
    W = poids(co) if callable(poids) else {poids: np.ones(len(co))}
    tot = sum(W.values())
    for b, w in W.items():
        g = ob.vertex_groups.new(name=b)
        w = np.round(w / tot, 3)
        for val in np.unique(w):
            if val > 0:
                g.add(np.nonzero(w == val)[0].tolist(), float(val), 'REPLACE')
    ob.parent = arm
    md = ob.modifiers.new('squelette', 'ARMATURE')
    md.object = arm
    if nom in ('veste', 'pantalon'):
        co_ = ob.modifiers.new('corr', 'CORRECTIVE_SMOOTH')
        co_.iterations, co_.factor, co_.use_only_smooth = 12, .6, False
    return ob


def poids_tronc(p):
    z = p[:, 2]
    a, b = step(.98, 1.09, z), step(1.13, 1.29, z)
    return {'pelvis': 1 - a, 'spine': a * (1 - b), 'chest': a * b}


def poids_veste(p):
    W = poids_tronc(p)
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    s = le_long(q, SH, WR)
    ecart = norm(q - SH - s[:, None] * ARM, axis=1)      # le flanc de la veste reste au buste
    br = step(-.075, .10, s) * step(.10, .19, q[:, 0]) * step(.150, .080, ecart)
    av = step(.27 - .08, .27 + .08, s)
    cuisse = step(.99, .87, p[:, 2]) * step(.012 + .05 * step(.87, .95, p[:, 2]), .008 - .05 * step(.87, .95, p[:, 2]), p[:, 1]) * (1 - step(.24, .26, q[:, 0]))
    for k in W:
        W[k] = W[k] * (1 - br)
    pv = W['pelvis']
    g = step(-.07, .07, p[:, 0])
    W['thighL'], W['thighR'] = pv * cuisse * g, pv * cuisse * (1 - g)
    dos = step(.99, .90, p[:, 2]) * step(-.03, .05, p[:, 1]) * (1 - step(.24, .26, q[:, 0]))      # bas de veste, côté dos
    W['basque'] = pv * (1 - cuisse) * dos
    W['pelvis'] = pv * (1 - cuisse) * (1 - dos)
    L = p[:, 0] > 0
    for s_, m in (('L', L), ('R', ~L)):
        W['uarm' + s_] = br * np.clip(1 - 2 * av, 0, 1) * m
        W['coude' + s_] = br * (1 - np.abs(2 * av - 1)) * m
        W['farm' + s_] = br * np.clip(2 * av - 1, 0, 1) * m
    return W


def poids_pantalon(p):
    z = p[:, 2]
    h = step(.965, .83, z + .10 * np.clip(-(p[:, 1]), -.12, .12))
    k = step(KN[2] + .095, KN[2] - .095, z)
    g = step(-.018, .018, p[:, 0])
    W = {'pelvis': 1 - h}
    for s, m in (('L', g), ('R', 1 - g)):
        W['thigh' + s] = h * np.clip(1 - 2 * k, 0, 1) * m
        W['genou' + s] = h * (1 - np.abs(2 * k - 1)) * m
        W['shin' + s] = h * np.clip(2 * k - 1, 0, 1) * m
    return W


def poids_cou(p):
    a = step(1.40, 1.47, p[:, 2])
    b = step(1.50, 1.57, p[:, 2])
    W = {k: w * (1 - a) for k, w in poids_tronc(p).items()}
    W['neck'], W['head'] = a * (1 - b), a * b
    return W


def poids_pied(s):
    def f(p):
        a = step(.13, .075, p[:, 2])
        return {'foot' + s: a, 'shin' + s: 1 - a}
    return f


def base(h, t, front):
    y = unit(t - h)
    z = unit(front - (front @ y) * y)
    return np.stack([np.cross(y, z), y, z], 1)


CEINTURES = {'blanche': '#f2f2ee', 'bleue': '#1f55c9', 'violette': '#6a2fb0', 'marron': '#5d3620', 'noire': '#16161a'}


def construire(ceint='blanche', h=.004):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ad = bpy.data.armatures.new('squelette')
    arm = bpy.data.objects.new('squelette', ad)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for n, (a, b, f, par) in BONES.items():
        e = ad.edit_bones.new(n)
        e.head, e.tail = a, b
        e.align_roll(Vector(base(a, b, f)[:, 2]))
        if par:
            e.parent = ad.edit_bones[par]
    bpy.ops.object.mode_set(mode='OBJECT')

    peau = matiere('peau', '#c98f6c', .48, sss=.35, spec=.35)
    gi = matiere('kimono', '#2456b8', .85, tissu=230, spec=.2, sheen=.25)
    giP = matiere('kimono_pantalon', '#2150ab', .85, tissu=420, spec=.2, sheen=.25)
    col = matiere('col', '#2f66cc', .8, spec=.2, sheen=.2)
    ce = matiere('ceinture', CEINTURES[ceint], .7, spec=.3, sheen=.2)
    chv = matiere('cheveux', '#2a1c17', .5, spec=.45)
    noir = matiere('oeil', '#17110f', .12, spec=.7)
    blanc = matiere('blanc_oeil', '#f6f3ee', .25, spec=.5)

    B = lambda n, f, lo, hi, m, w, r=1., l=4: objet(n, *mesher(f, lo, hi, h * r), m, w, arm, l)
    B('veste', veste, (-.62, -.19, .74), (.62, .20, 1.50), gi, poids_veste)
    B('revers_dessous', lambda p: revers(p, -1), (-.2, -.19, .76), (.2, .16, 1.52), col, poids_veste, .8)
    B('revers', lambda p: revers(p, 1), (-.2, -.19, .76), (.2, .16, 1.52), col, poids_veste, .8)
    B('ceinture', ceinture, (-.21, -.19, .97), (.21, .16, 1.09), ce, 'pelvis', .7)
    B('pans_ceinture', pans, (-.13, -.20, .76), (.13, -.12, 1.05), ce, 'tail', .5, 2)
    B('pantalon', pantalon, (-.24, -.16, .08), (.24, .18, 1.05), giP, poids_pantalon)
    B('tete', tete, (-.12, -.14, 1.49), (.12, .15, 1.77), peau, 'head', .55, 3)
    B('bouche', bouche, (-.035, -.14, HC[2] - .08), (.035, -.05, HC[2] - .045), matiere('bouche', '#6d2f26', .6), 'head', .22, 1)
    B('barbe', barbe, (-.12, -.15, 1.49), (.12, .06, 1.68), chv, 'head', .42, 1)
    B('cou', cou, (-.2, -.16, 1.10), (.2, .15, 1.60), peau, poids_cou)
    B('cheveux', cheveux, (-.12, -.14, 1.53), (.12, .15, 1.80), chv, 'head', .5, 2)

    vp_, tp_ = mesher(poing, (-.06, -.07, -.09), (.075, .14, .035), .0022)
    vm_, tm_ = mesher(main, (-.06, -.07, -.05), (.085, .17, .04), .0022)
    for s, sg in (('L', 1), ('R', -1)):
        H, T = BONES['hand' + s][:2]
        y = unit(T - H)
        x = FWD - (FWD @ y) * y              # pouce vers l'avant
        x = unit(x)
        z = V(sg * S45, 0, S45)              # dos de la main vers l'extérieur
        R = np.stack([x, y, z], 1)
        t = tm_ if np.linalg.det(R) > 0 else tm_[:, ::-1]
        objet('main' + s, vm_ @ R.T + H - y * .004, t, peau, lambda p, s=s: {'hand' + s: np.ones(len(p))}, arm, 3)
        t = tp_ if np.linalg.det(R) > 0 else tp_[:, ::-1]
        objet('poing' + s, vp_ @ R.T + H - y * .004, t, peau, lambda p, s=s: {'hand' + s: np.ones(len(p))}, arm, 3).hide_render = True
        # yeux et sourcils
        def oeil(nom, c, r, m):
            objet(nom + s, *mesher(lambda p: ell(p, V(c[0] * sg, c[1], c[2]), r), V(c[0] * sg, c[1], c[2]) - np.array(r) * 1.3,
                                   V(c[0] * sg, c[1], c[2]) + np.array(r) * 1.3, min(r) / 5), m, 'head', arm, 1)
        oeil('blanc', HC + V(.0355, -.0835, .001), (.0158, .0125, .0098), blanc)
        oeil('iris', HC + V(.0338, -.0925, .0008), (.0092, .0052, .0095), noir)
        cp = HC + V(.0355 * sg, -.0830, .0015)     # paupière : regard posé
        objet('paupiere' + s, *mesher(lambda p: smax(ell(p, cp, (.0178, .0142, .0120)), (cp[2] + .0036 + .10 * np.abs(p[:, 0] - cp[0]) ** 1.0 * 0) - p[:, 2], .001),
                                      cp - .022, cp + .022, .0011), peau, 'head', arm, 1)
        oeil('reflet', HC + V(.0375 * 1 if sg > 0 else .0315, -.0972, .0055), (.0024, .0012, .0026), blanc)
        a, b, c = (HC + V(sg * x_, y_, z_) for x_, y_, z_ in ((.017, -.1040, .0225), (.038, -.099, .0280), (.058, -.079, .0215)))
        objet('sourcil' + s, *mesher(lambda p: smin(cone(p, a, b, .0056, .0056), cone(p, b, c, .0056, .0030), .004),
                                     np.minimum(a, c) - .012, np.maximum(a, c) + .014, .0012), chv, 'head', arm, 2)
    vp, tp = mesher(pied, (AN[0] - .06, AN[1] - .19, -.004), (AN[0] + .065, AN[1] + .085, .20), .0028)
    objet('piedL', vp, tp, peau, poids_pied('L'), arm, 3)
    objet('piedR', vp * V(-1, 1, 1), tp[:, ::-1], peau, poids_pied('R'), arm, 3)
    return arm


# ---------- poses ----------
def rot(axe, deg):
    return np.array(Matrix.Rotation(math.radians(deg), 3, Vector(axe)))


def coude(a, b, l1, l2, vers):
    """articulation du milieu, pliée du côté de `vers`"""
    d = b - a
    n = min(norm(d), l1 + l2 - 1e-4)
    u = unit(d)
    c = (l1 * l1 + n * n - l2 * l2) / (2 * l1 * n)
    v = unit(vers - (vers @ u) * u)
    return a + u * l1 * c + v * l1 * math.sqrt(max(0, 1 - c * c)), a + u * n


def poser(arm, P, frame=None):
    """P : bassin (y, z), inclinaisons bassin/dos/poitrine/tête en degrés, pieds, mains."""
    L = {n: norm(b - a) for n, (a, b, *_ ) in BONES.items()}
    M = {}

    def os(n, tete_, dirn, front):
        dirn = unit(dirn)
        M[n] = (tete_, base(tete_, tete_ + dirn, front))
        return tete_ + dirn * L[n]

    def suivre(n, pt):   # point du repos entraîné par l'os n
        h0 = BONES[n][0]
        R0 = base(*BONES[n][:3])
        return M[n][0] + M[n][1] @ (R0.T @ (pt - h0))

    X = V(1, 0, 0)
    r = [rot(X, a) for a in P['buste']]      # angle > 0 : penché vers l'avant (-Y)
    hp = V(P.get('bx', 0), P['by'], P['bz'])
    e = os('pelvis', hp, r[0] @ UP, r[0] @ FWD)
    e = os('spine', e, r[1] @ UP, r[1] @ FWD)
    os('chest', e, r[2] @ UP, r[2] @ FWD)
    e = os('neck', suivre('chest', BONES['neck'][0]), r[3] @ UP, r[3] @ FWD)
    os('head', e, r[4] @ UP, r[4] @ FWD)
    for s, sg in (('L', 1), ('R', -1)):
        f = P['pied' + s] if 'pied' + s in P else P['pied']
        cote = V(sg, 1, 1)
        an = V(*f['pos']) * cote
        ouv = rot(UP, f.get('ouv', 0) * sg)
        fw = ouv @ FWD
        ho = suivre('pelvis', BONES['thigh' + s][0])
        kd = rot(UP, f.get('genou', f.get('ouv', 0)) * sg) @ FWD
        kn, an2 = coude(ho, an, L['thigh' + s], L['shin' + s], kd)
        # l'avant de la jambe se déduit de l'axe du genou : reste juste même cuisse à l'horizontale
        lat = np.cross(kd, UP)
        for n_, o_, d_ in (('thigh', ho, unit(kn - ho)), ('shin', kn, unit(an2 - kn)),
                           ('genou', kn, unit(unit(kn - ho) + unit(an2 - kn)))):
            os(n_ + s, o_, d_, np.cross(lat, d_))
        fd = BONES['footL'][1] - BONES['footL'][0]
        os('foot' + s, an2, ouv @ V(0, fd[1], fd[2]), UP)
        m = P['main' + s] if 'main' + s in P else P['main']
        so = suivre('chest', BONES['uarm' + s][0] + V(0, -m.get('avance', 0), m.get('monte', 0)))
        w = V(*m['pos']) * cote + (so if m.get('rel') else 0)
        el, w2 = coude(so, w, L['uarm' + s], L['farm' + s], V(*m['coude']) * cote)
        pli = V(*m['coude']) * cote
        av = -(el - (so + (w2 - so) * .5))
        av = av if norm(av) > .01 else -pli
        pouce = V(*m['pouce']) * cote
        os('uarm' + s, so, el - so, pouce)
        os('farm' + s, el, w2 - el, pouce)
        os('coude' + s, el, unit(el - so) + unit(w2 - el), pouce)
        os('hand' + s, w2, V(*m['doigts']) * cote if 'doigts' in m else w2 - el, pouce)
    # les pans de la ceinture reposent sur l'avant de la veste, lui-même poussé par les cuisses
    c = unit(M['thighL'][1][:, 1] + M['thighR'][1][:, 1])
    a = min(math.atan2(-c[1], -c[2]) + math.radians(5), math.radians(P.get('pan_max', 46)))
    os('tail', suivre('pelvis', BONES['tail'][0]) + V(0, -.006, 0), V(0, -math.sin(a), -math.cos(a)), FWD)
    os('basque', suivre('pelvis', BONES['basque'][0]), r[0] @ -UP, r[0] @ FWD)
    for n in BONES:
        t, R = M[n]
        m4 = Matrix(np.vstack([np.hstack([R, t[:, None]]), [0, 0, 0, 1]]).tolist())
        pb = arm.pose.bones[n]
        pb.rotation_mode = 'QUATERNION'
        pb.matrix = m4
        bpy.context.view_layer.update()
        if frame is not None:
            pb.keyframe_insert('location', frame=frame)
            pb.keyframe_insert('rotation_quaternion', frame=frame)
    return M


# ---------- scène ----------
def scene(res=512, ech=48, azim=35, haut=1.15, cible=.88, larg=2.0):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = ech
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 5
    sc.render.film_transparent = True
    sc.render.use_persistent_data = True
    sc.render.resolution_x = sc.render.resolution_y = res
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('monde')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .70, .90, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = .32

    def lampe(nom, pos, taille, watts, coul):
        l = bpy.data.lights.new(nom, 'AREA')
        l.size, l.energy, l.color = taille, watts, coul
        o = bpy.data.objects.new(nom, l)
        o.location = pos
        o.rotation_euler = (Vector((0, 0, .9)) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
        sc.collection.objects.link(o)
    lampe('principale', (2.6, -2.6, 3.2), 1.5, 135, (1, .96, .90))
    lampe('douce', (-3.0, -2.0, 1.6), 2.6, 28, (.80, .88, 1))
    lampe('contour', (-1.6, 3.0, 2.8), 1.2, 120, (.86, .90, 1))
    cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    sc.collection.objects.link(cam)
    cam.data.lens = 85
    D = 85 / 36 * larg
    a = math.radians(azim)
    cam.location = (math.sin(a) * D, -math.cos(a) * D, haut)
    cam.rotation_euler = (Vector((0, 0, cible)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = cam
    return cam


def rendre(chemin):
    bpy.context.scene.render.filepath = chemin
    bpy.ops.render.render(write_still=True)


DEBOUT = {
    'by': .0, 'bz': .893, 'buste': (0, 0, 0, 0, 0),
    'pied': {'pos': (.135, .015, .085), 'ouv': 12},
    'main': {'pos': (.115, -.03, -.485), 'rel': 1, 'coude': (.12, 1, 0), 'pouce': (0, -1, 0), 'monte': -.012},
}
