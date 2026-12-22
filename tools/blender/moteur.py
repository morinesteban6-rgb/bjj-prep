"""Moteur d'animation des exercices : poses libres (debout, au sol, suspendu…), matériel, cadrage et ombre.
Repère : Z en haut, le perso regarde vers -Y, sa gauche est du côté +X ; les membres décrits une fois sont en miroir."""
import math, os, sys, time
import numpy as np
from numpy.linalg import norm
import bpy
from mathutils import Matrix, Vector
import perso as P
from perso import V, unit, UP, FWD, BONES, base, rot, coude, step

D = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.environ.get('SORTIE', D + '/sq')
LON = {n: norm(b - a) for n, (a, b, *_) in BONES.items()}
R0 = {n: base(*BONES[n][:3]) for n in BONES}
EP_X = P.SH[0]


# ---------- poses ----------
def slerp(a, b, k):
    na, nb = norm(a), norm(b)
    if na < 1e-6 or nb < 1e-6:
        return a + (b - a) * k
    ua, ub = a / na, b / nb
    c = np.clip(ua @ ub, -1, 1)
    if c > .9995 or c < -.9995:
        return a + (b - a) * k
    w = math.acos(c)
    return (ua * math.sin((1 - k) * w) + ub * math.sin(k * w)) / math.sin(w) * (na + (nb - na) * k)


def mel(a, b, k, cle=None):
    if isinstance(a, dict):
        if cle is None:
            a, b = separer(a), separer(b)
        elif cle in ('pL', 'pR', 'mL', 'mR') and (a.get('rel') != b.get('rel') or ('prise' in a) != ('prise' in b)):
            return {'mix': (a, b, k)}           # repères différents : mélangés en coordonnées du monde (poser)
        o = {}
        if cle in ('mL', 'mR', 'x') and ('d' in a) != ('d' in b):
            o['dk'] = k if 'd' in b else 1 - k      # part de la direction imposée aux doigts
        for c in {**a, **b}:
            if c not in a or c not in b:
                o[c] = a.get(c, b.get(c))
            elif c in ('pos', 'prise') and a.get('rel') and b.get('rel'):
                o[c] = slerp(V(*a[c]), V(*b[c]), k)
            else:
                o[c] = mel(a[c], b[c], k, c)
        return o
    if isinstance(a, (bool, str)) or a is None:
        return a if k < .5 else b
    if isinstance(a, (tuple, list, np.ndarray)):
        return V(*a) + (V(*b) - V(*a)) * k
    return a + (b - a) * k


def cinq(v, n=5):
    return tuple(v) if isinstance(v, (tuple, list, np.ndarray)) else (v,) * n


def epaule(hip, tr):
    """milieu des épaules pour un bassin et des inclinaisons donnés (sans torsion)"""
    t = cinq(tr)
    p = V(*hip)
    for a, l in ((t[0], .12), (t[1], .18), (t[2], .175)):
        p = p + rot(V(1, 0, 0), a) @ (UP * l)
    return p + rot(V(1, 0, 0), t[2]) @ V(0, .01, 0)


def separer(p):
    q = {k: v for k, v in p.items() if k not in ('p', 'm')}
    for k in ('tr', 'tw', 'bd'):
        q[k] = cinq(p.get(k, 0))
    for k in 'pm':
        for s in 'LR':
            q[k + s] = p.get(k + s) or p[k]
            if k == 'p':                        # orientation toujours écrite : sinon le mélange prend celle de la pose voisine
                f = q[k + s] = dict(q[k + s])
                o = math.radians(f.get('ouv', 0))
                j = math.radians(f.get('genou', f.get('ouv', 0)))
                f.setdefault('f', (math.sin(o), -math.cos(o), 0))
                f.setdefault('u', (0, 0, 1))
                f.setdefault('g', (math.sin(j), -math.cos(j), 0))
    return q


def monde(m, o, sg, R=None):
    """cible d'une main ou d'un pied ramenée aux coordonnées du monde (côté gauche)"""
    co = V(sg, 1, 1)
    q = {k: v for k, v in m.items() if k not in ('rel', 'crel', 'trel')}
    c = 'prise' if 'prise' in m else 'pos'
    p = V(*m[c]) * co
    p = R @ p + o if m.get('rel') == 'buste' else p + o if m.get('rel') else p
    q[c] = p * co
    for k, f in (('c', 'crel'), ('t', 'trel'), ('d', 'trel')):
        if k in m and m.get(f):
            q[k] = (R @ (V(*m[k]) * co)) * co
    return q


def fondre(m, o, sg, R=None):
    if 'mix' not in m:
        return m
    a, b, k = m['mix']
    a, b = monde(a, o, sg, R), monde(b, o, sg, R)
    for x, y in ((a, b), (b, a)):
        if 'prise' in x and 'pos' in y:
            p = y.pop('pos')
            y['prise'] = V(*p) + unit(V(*y['d']) if 'd' in y else V(*p) - o * V(sg, 1, 1)) * P.PRISE[1]
    return mel(a, b, k, 'x')


class G:
    pass


def poser(arm, p):
    M = {}

    def os_(n, h, d, front):
        d = unit(d)
        M[n] = (h, base(h, h + d, front))
        return h + d * LON[n]

    def suivre(n, pt):
        return M[n][0] + M[n][1] @ (R0[n].T @ (pt - BONES[n][0]))

    tr, tw, bd = cinq(p.get('tr', 0)), cinq(p.get('tw', 0)), cinq(p.get('bd', 0))
    lac = rot(UP, p.get('lacet', 0))
    r = [lac @ rot(V(1, 0, 0), a) @ rot(V(0, 1, 0), c) @ rot(UP, b) for a, b, c in zip(tr, tw, bd)]
    e = os_('pelvis', V(*p['hip']), r[0] @ UP, r[0] @ FWD)
    e = os_('spine', e, r[1] @ UP, r[1] @ FWD)
    os_('chest', e, r[2] @ UP, r[2] @ FWD)
    e = os_('neck', suivre('chest', BONES['neck'][0]), r[3] @ UP, r[3] @ FWD)
    os_('head', e, r[4] @ UP, r[4] @ FWD)
    g = G()
    g.M = M
    g.R = r
    for s, sg in (('L', 1), ('R', -1)):
        co = V(sg, 1, 1)
        # ----- jambe
        ho = suivre('pelvis', BONES['thigh' + s][0])
        f = fondre(p.get('p' + s) or p['p'], ho, sg)
        an = V(*f['pos']) * co + (ho if f.get('rel') else 0)
        ouv = rot(UP, f.get('ouv', 0) * sg)
        fw = unit(V(*f['f']) * co) if 'f' in f else ouv @ FWD
        fu = V(*f['u']) * co if 'u' in f else UP
        fu = unit(fu - (fu @ fw) * fw)
        kd = V(*f['g']) * co if 'g' in f else rot(UP, f.get('genou', f.get('ouv', 0)) * sg) @ FWD
        kn, an2 = coude(ho, an, LON['thigh' + s], LON['shin' + s], kd)
        lat = np.cross(unit(an2 - ho), kd)
        a_, b_ = unit(kn - ho), unit(an2 - kn)
        for n_, o_, d_ in (('thigh', ho, a_), ('shin', kn, b_), ('genou', kn, unit(a_ + b_))):
            os_(n_ + s, o_, d_, np.cross(lat, d_))
        fd = BONES['footL'][1] - BONES['footL'][0]
        os_('foot' + s, an2, fw * -fd[1] + fu * fd[2], fu)
        # ----- bras
        so0 = suivre('chest', BONES['uarm' + s][0])
        rch = r[2]
        m = fondre(p.get('m' + s) or p['m'], so0, sg, rch)
        but = V(*(m['prise'] if 'prise' in m else m['pos'])) * co
        ref = so0
        if m.get('rel') == 'buste':
            but = rch @ but + so0
        elif m.get('rel'):
            but = but + so0
        haut = unit(but - ref) @ (rch @ UP)
        av = unit(but - ref) @ (rch @ FWD)
        tend = min(1, norm(but - ref) / .5)
        so = so0 + rch @ V(0, -m.get('avance', .03 * max(0, av) * tend), m.get('monte', 0) + .055 * step(-.2, 1, haut) * tend - .012)
        pole = V(*m['c']) * co
        if m.get('crel'):
            pole = rch @ pole
        pouce = V(*m.get('t', (0, -1, 0))) * co
        doigts = V(*m['d']) * co if 'd' in m else None
        if m.get('trel'):
            pouce = rch @ pouce
            doigts = None if doigts is None else rch @ doigts
        w = but
        dd = doigts if doigts is not None else unit(but - so)
        dk, voulu = m.get('dk', 1), doigts
        if dk < 1 and doigts is not None:
            doigts, dd = None, unit(but - so)
        for _ in range(6 if 'prise' in m else 1):
            if 'prise' in m:
                y = unit(dd)
                x = unit(pouce - (pouce @ y) * y)
                dors = np.cross(x, y) * sg
                w = but - y * P.PRISE[1] - dors * P.PRISE[2]
            el, w2 = coude(so, w, LON['uarm' + s], LON['farm' + s], pole)
            if doigts is None:
                dd = unit(dd + unit(w2 - el)) if 'prise' in m else unit(w2 - el)
                if voulu is not None:
                    dd = unit(unit(w2 - el) * (1 - dk) + unit(voulu) * dk)
        fr = pouce if abs(unit(pouce) @ unit(el - so)) < .95 else pouce + .5 * pole
        # bras plié : le biceps regarde l'avant-bras
        u_, v_ = unit(el - so), unit(w2 - el)
        pl = v_ - (v_ @ u_) * u_
        k_ = step(.15, .6, norm(pl))
        if k_ > 0:
            f0 = unit(fr - (fr @ u_) * u_)
            f1 = unit(pl)
            ang = math.atan2(np.cross(f0, f1) @ u_, f0 @ f1)
            fr = rot(u_, math.degrees(ang) * k_) @ f0
        os_('uarm' + s, so, el - so, fr)
        fr2 = pouce if abs(unit(pouce) @ unit(w2 - el)) < .95 else pouce + .5 * pole
        # l'avant-bras partage la torsion entre le coude et la main
        z1 = M['uarm' + s][1][:, 2]
        fr2 = unit(unit(fr2 - (fr2 @ unit(w2 - el)) * unit(w2 - el)) + .6 * z1)
        os_('farm' + s, el, w2 - el, fr2)
        os_('coude' + s, el, unit(el - so) + unit(w2 - el), unit(fr) + fr2)
        os_('hand' + s, w2, dd, pouce)
        y, x = M['hand' + s][1][:, 1], M['hand' + s][1][:, 2]
        dors = np.cross(x, y) * sg
        setattr(g, s, w2 + y * P.PRISE[1] + dors * P.PRISE[2])   # centre de la prise
        setattr(g, 'x' + s, x)          # axe de la poignée (vers le pouce)
        setattr(g, 'y' + s, y)          # direction des doigts
        setattr(g, 'p' + s, w2 + y * .10)
        setattr(g, 'e' + s, el)
        setattr(g, 'k' + s, kn)
        setattr(g, 'a' + s, an2)
        setattr(g, 'w' + s, w2)
        setattr(g, 'so' + s, so)
    g.R_up = lambda: r[2] @ UP
    g.hip = M['pelvis'][0]
    g.tete = M['head'][0] + M['head'][1] @ V(0, .11, 0)
    g.buste = lambda x, y, z: M['chest'][0] + r[2] @ V(x, y, z)
    g.bassin = lambda x, y, z: M['pelvis'][0] + r[0] @ V(x, y, z)
    # pans de ceinture : pendent, mais restent devant le ventre et les cuisses
    av = r[0] @ FWD
    h = suivre('pelvis', BONES['tail'][0]) + av * .006
    cu = unit(M['thighL'][1][:, 1] + M['thighR'][1][:, 1])
    bas = unit(V(0, 0, -1) + av * max(0, .12 + V(0, 0, 1) @ av * .9))
    if bas @ av < cu @ av:
        bas = unit(cu - min(0, 0) * av)
    long = r[0] @ -UP
    if (UP @ av) > .55:                     # sur le dos : posés sur le ventre
        bas = unit(long + .10 * av)
    zmin = p.get('sol', .015)
    if h[2] + bas[2] * .24 < zmin and bas[2] < 0:      # ne traverse pas le sol
        vz = min(0, (zmin - h[2]) / .24)
        hz = V(long[0], long[1], 0)
        hz = unit(hz) if norm(hz) > .2 else unit(V(av[0], av[1], 0))
        bas = hz * math.sqrt(max(0, 1 - vz * vz)) + V(0, 0, vz)
    if p.get('pan') is not None:
        bas = unit(V(*p['pan']))
    fr = av if abs(av @ bas) < .97 else r[0] @ UP
    os_('tail', h, bas, fr)
    # bas de la veste côté dos : tombe avec la gravité, sans traverser les cuisses
    b = -av
    tombe = V(0, 0, -1.) if UP @ av < .5 else long
    if tombe @ b < cu @ b - .05:
        tombe = cu
    os_('basque', suivre('pelvis', BONES['basque'][0]), unit(.2 * long + .8 * tombe), av if abs(av @ tombe) < .9 else r[0] @ UP * (1 if av @ tombe > 0 else -1))
    for n in BONES:
        t, R = M[n]
        pb = arm.pose.bones[n]
        pb.rotation_mode = 'QUATERNION'
        m4 = np.eye(4)
        m4[:3, :3], m4[:3, 3] = R, t
        par = BONES[n][3]
        MR = lambda q: np.vstack([np.hstack([R0[q], BONES[q][0][:, None]]), [0, 0, 0, 1]])
        if par:
            tp = np.eye(4)
            tp[:3, :3], tp[:3, 3] = M[par][1], M[par][0]
            loc = np.linalg.inv(np.linalg.inv(MR(par)) @ MR(n)) @ np.linalg.inv(tp) @ m4
        else:
            loc = np.linalg.inv(MR(n)) @ m4
        pb.matrix_basis = Matrix(loc.tolist())
    return g


# ---------- matériel ----------
MATS = {
    'acier': ('#c3c9d6', .28, .9), 'fonte': ('#343845', .45, .3), 'gomme': ('#23262f', .6, 0), 'assise': ('#5b3fd6', .5, 0),
    'cadre': ('#8d96a8', .4, .5), 'bois': ('#c9a06a', .6, 0), 'jaune': ('#ffb52e', .5, 0), 'rouge': ('#e23b45', .5, 0),
    'tissu': ('#f0ede4', .9, 0), 'mur': ('#9aa5ba', .9, 0), 'corde': ('#d8c49a', .8, 0), 'tapis': ('#3f4760', .8, 0), 'vert': ('#38b27a', .5, 0),
}
_mats = {}


def mat(n):
    if n not in _mats:
        c, r, me = MATS[n]
        m = P.matiere('objet_' + n, c, r, spec=.5)
        m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = me
        _mats[n] = m
    return _mats[n]


# une forme : (genre, dimensions, matière, matrice 4x4)
def _m4(c, R=None):
    m = np.eye(4)
    m[:3, 3] = c
    if R is not None:
        m[:3, :3] = R
    return m


def B(c, dim, m='cadre', R=None, r=.02):
    return ('boite', tuple(round(float(x), 3) for x in dim) + (min(r, min(dim) * .49),), m, _m4(V(*c), R))


def C(a, b, r, m='acier'):
    a, b = V(*a), V(*b)
    d = b - a
    L = max(norm(d), 1e-4)
    R = base(a, b, V(.13, .31, .94) if abs(unit(d)[2]) < .9 else V(1, 0, 0))
    mm = _m4((a + b) / 2, R[:, [2, 0, 1]])
    mm[:3, 2] *= L
    return ('cyl', (r,), m, mm)


def S(c, r, m='gomme', ech=(1, 1, 1), R=None):
    R = np.eye(3) if R is None else R
    return ('sphere', (r,), m, _m4(V(*c), R * V(*ech)))


def T(c, axe, R, r, m='gomme'):
    axe = unit(V(*axe))
    Q = base(V(0, 0, 0), axe, V(.13, .31, .94) if abs(axe[2]) < .9 else V(1, 0, 0))
    return ('tore', (R, r), m, _m4(V(*c), Q[:, [2, 0, 1]]))


def disque(c, axe, R, ep, m='gomme'):
    axe = unit(V(*axe))
    return C(V(*c) - axe * ep / 2, V(*c) + axe * ep / 2, R, m)


def ligne(pts, r, m):
    return [C(a, b, r, m) for a, b in zip(pts[:-1], pts[1:])] + [S(q, r, m) for q in pts[1:-1]]


def haltere(c, axe, R=.058):
    axe = unit(axe)
    o = [C(c - axe * .075, c + axe * .075, .0135, 'acier')]
    for s in (-1, 1):
        o += [disque(c + axe * s * .092, axe, R, .038, 'gomme'), disque(c + axe * s * .121, axe, R * .8, .022, 'fonte')]
    return o


def kettle(c, axe, bas):
    axe, bas = unit(axe), unit(bas)
    b = c + bas * .165
    o = [C(c - axe * .045, c + axe * .045, .0155, 'fonte'), S(b, .098, 'fonte')]
    for s in (-1, 1):
        o += [S(c + axe * s * .045, .0155, 'fonte'), C(c + axe * s * .045, b + axe * s * .062 - bas * .06, .0155, 'fonte')]
    o.append(disque(b + bas * .085, bas, .055, .03, 'fonte'))
    return o


def barre(a, b, poids=1, L=.86, r=.0135, R=.17):
    a, b = V(*a), V(*b)
    c, u = (a + b) / 2, unit(b - a)
    o = [C(c - u * L, c + u * L, r, 'acier')]
    if poids:
        for s in (-1, 1):
            o += [disque(c + u * s * (L - .13), u, R, .045, 'gomme'), disque(c + u * s * (L - .085), u, R * .72, .035, 'rouge'),
                  disque(c + u * s * (L - .06), u, .03, .02, 'acier')]
    return o


def banc(y0, y1, z=.43, x=0, w=.28, inc=0, m='assise'):
    """plateau de y0 à y1 ; inc : dossier relevé (degrés) à partir de y0"""
    o = []
    L = y1 - y0
    R = rot(V(1, 0, 0), inc)
    c = V(x, y0, z - .035) + R @ V(0, L / 2, 0)
    o.append(B(c, (w, L, .07), m, R, .025))
    for y in ((y0 + .10, y1 - .10) if not inc else (y0 + .05,)):
        o += [B((x, y, (z - .07) / 2 + .01), (.05, .05, z - .08), 'cadre', None, .01), B((x, y, .02), (w + .12, .06, .04), 'cadre', None, .01)]
    if inc:
        h = V(x, y0, z - .07) + R @ V(0, L * .75, 0)
        o.append(C(h, (x, h[1] + .08, .03), .022, 'cadre'))
        o.append(B((x, h[1] + .08, .02), (w + .12, .06, .04), 'cadre', None, .01))
    o.append(B((x, (y0 + (h[1] + .08 if inc else y1)) / 2, .10), (.045, abs((h[1] + .08 if inc else y1) - y0) - .1, .05), 'cadre', None, .01))
    return o


def chaise(x, y, z=.45, lac=0, dossier=1, m='bois'):
    """assise centrée en (x, y) ; le dossier est du côté +Y avant rotation"""
    R = rot(UP, lac)
    o = [B(V(x, y, z - .02), (.42, .42, .04), m, R, .012)]
    for a in (-1, 1):
        for b in (-1, 1):
            q = V(x, y, 0) + R @ V(a * .18, b * .18, 0)
            o.append(C(q, q + UP * (z - .02), .018, m))
        if dossier:
            q = V(x, y, z) + R @ V(a * .18, .19, 0)
            o.append(C(q, q + UP * .42 + R @ V(0, .05, 0), .016, m))
    if dossier:
        for h in (.22, .38):
            o.append(B(V(x, y, z + h) + R @ V(0, .19 + .05 * h / .42, 0), (.38, .025, .08), m, R, .01))
    return o


def portique(z, y=0, w=1.15):
    """barre de traction sur poteaux"""
    o = [C((-w / 2, y, z), (w / 2, y, z), .016, 'acier')]
    for s in (-1, 1):
        o += [C((s * w / 2, y, 0.02), (s * w / 2, y, z + .02), .026, 'cadre'), B((s * w / 2, y, .02), (.08, .7, .04), 'cadre', None, .012)]
    return o


def poulie(y, h, x=0, H=2.05, cote=0):
    """colonne à charges ; la poulie est à la hauteur h ; renvoie (formes, point du câble)"""
    o = []
    for s in (-1, 1):
        a, b = ((x + s * .16, y), (x, y + s * .16))[cote]
        o.append(C((a, b, 0), (a, b, H), .024, 'cadre'))
    d = (.40, .16, .06) if not cote else (.16, .40, .06)
    o += [B((x, y, H), d, 'cadre', None, .015), B((x, y, .03), (d[0] + .1, d[1] + .3, .06) if not cote else (d[0] + .3, d[1] + .1, .06), 'cadre', None, .015)]
    dd = (.24, .12, .05) if not cote else (.12, .24, .05)
    for i in range(6):
        o.append(B((x, y, .12 + i * .056), dd, 'fonte', None, .008))
    o.append(B((x, y, h), (.10, .10, .10) if not cote else (.10, .10, .10), 'gomme', None, .02))
    return o


def mur(y, w=1.7, h=2.0, ep=.06, x=0):
    return [B((x, y, h / 2), (w, ep, h), 'mur', None, .01)]


# ---------- création des formes dans Blender ----------
_mesh = {}


def maille(g, dim):
    k = (g, dim)
    if k in _mesh:
        return _mesh[k]
    import bmesh
    bm = bmesh.new()
    if g == 'boite':
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            v.co = [v.co[i] * dim[i] for i in range(3)]
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=dim[3], segments=3, profile=.5, affect='EDGES')
    elif g == 'cyl':
        bmesh.ops.create_cone(bm, cap_ends=True, segments=28, radius1=dim[0], radius2=dim[0], depth=1)
    elif g == 'sphere':
        bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=16, radius=dim[0])
    elif g == 'tore':
        R, r = dim
        n1, n2 = 48, 12
        vs = [[bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b)))
               for b in np.linspace(0, 2 * math.pi, n2, endpoint=False)] for a in np.linspace(0, 2 * math.pi, n1, endpoint=False)]
        for i in range(n1):
            for j in range(n2):
                bm.faces.new((vs[i][j], vs[(i + 1) % n1][j], vs[(i + 1) % n1][(j + 1) % n2], vs[i][(j + 1) % n2]))
    me = bpy.data.meshes.new(g)
    bm.to_mesh(me)
    bm.free()
    for f in me.polygons:
        f.use_smooth = g in ('sphere', 'tore') or (g == 'cyl' and len(f.vertices) == 4)
    _mesh[k] = me
    return me


class Objets:
    def __init__(self):
        self.o = []

    def maj(self, formes):
        for i, (g, dim, m, mm) in enumerate(formes):
            if i >= len(self.o):
                ob = bpy.data.objects.new('objet', maille(g, dim).copy())
                ob.data.materials.append(mat(m))
                bpy.context.collection.objects.link(ob)
                self.o.append(ob)
            self.o[i].matrix_world = Matrix(mm.tolist())
        assert len(formes) == len(self.o), 'nombre de formes variable'

    def vider(self):
        for ob in self.o:
            me = ob.data
            bpy.data.objects.remove(ob)
            bpy.data.meshes.remove(me)
        self.o = []


# ---------- scène ----------
def preparer(neutre=True, fils=2):
    bpy.ops.wm.open_mainfile(filepath=D + '/perso.blend')
    _mats.clear()
    _mesh.clear()
    sc = bpy.context.scene
    sc.render.threads_mode, sc.render.threads = 'FIXED', fils
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 4
    vl = sc.view_layers[0]
    a = vl.aovs.add()
    a.name, a.type = 'masque', 'COLOR'
    for n, c, k in (('kimono', .80, (1, 0, 0)), ('kimono_pantalon', .76, (0, 1, 0)), ('col', .92, (1, 0, 0)), ('ceinture', .88, (0, 0, 1))):
        m = bpy.data.materials[n]
        if neutre:
            m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (c, c, c, 1)
        nd = m.node_tree.nodes.new('ShaderNodeOutputAOV')
        nd.aov_name = 'masque'
        nd.inputs['Color'].default_value = (*k, 1)
    sc.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'
    sc.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'
    sc.render.image_settings.color_depth = '16'
    return bpy.data.objects['squelette']


def lire(chemin):
    import OpenEXR
    f = OpenEXR.File(chemin, separate_channels=True)
    ch = {}
    for q in f.parts:
        for n, c in q.channels.items():
            ch[(q.header.get('name') or '') + '.' + n] = c
    def pr(suf):
        k = [c for c in ch if c.endswith(suf)]
        assert k, (suf, list(ch))
        return np.asarray(ch[k[0]].pixels, np.float32)
    rgba = np.stack([pr('Combined.' + c) for c in 'RGBA'], -1)
    mk = np.stack([pr('masque.' + c) for c in 'RGB'], -1)
    a = np.clip(rgba[..., 3], 0, 1)
    c = np.clip(rgba[..., :3] / np.maximum(a, 1e-4)[..., None], 0, 1)
    c = np.where(c <= .0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 1e-8), 1 / 2.4) - .055)
    return np.dstack([c, a]), np.clip(mk, 0, 1)


def cadrer(points, az, el, wmax=440, hmax=360, zmax=205):
    """règle la caméra au plus près des points ; renvoie largeur et hauteur en pixels"""
    sc = bpy.context.scene
    cam = sc.camera
    pts = np.array(points)
    mi = (pts.min(0) + pts.max(0)) / 2
    a, e = math.radians(az), math.radians(el)
    d = V(math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))
    pos = mi + d * 6.5
    cam.location = pos
    q = (-Vector(d)).to_track_quat('-Z', 'Y')
    cam.rotation_euler = q.to_euler()
    R = np.array(q.to_matrix())
    l = (pts - pos) @ R
    u = l[:, :2] / -l[:, 2:3]
    lo, hi = u.min(0), u.max(0)
    ma = .02 * max(hi - lo)
    lo, hi = lo - ma, hi + ma
    w, h = hi - lo
    ech = min(wmax / w, hmax / h, zmax * 6.5)
    W, H = int(round(w * ech)), int(round(h * ech))
    c = (lo + hi) / 2
    cam.data.sensor_fit = 'HORIZONTAL'
    cam.data.sensor_width = 36
    cam.data.lens = 36 / w
    cam.data.shift_x, cam.data.shift_y = c[0] / w, c[1] / w
    return W, H, pos, R, c, w


def points_pose(g, objets):
    M = g.M
    o = []
    def b(p, r):
        p = np.asarray(p)
        o.extend([p + V(*s) * r for s in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))])
    b(g.tete, .15)
    for s in 'LR':
        b(getattr(g, 'w' + s), .05)
        b(getattr(g, 'p' + s), .09)
        b(getattr(g, 'e' + s), .08)
        b(getattr(g, 'k' + s), .10)
        b(getattr(g, 'a' + s), .07)
        b(M['foot' + s][0] + M['foot' + s][1] @ V(0, .15, 0), .05)
        b(getattr(g, 'so' + s), .09)
    b(g.hip, .16)
    b(g.M['basque'][0] + g.M['basque'][1] @ V(0, .19, 0), .06)
    b(g.bassin(0, .10, -.02), .07)
    for ob in objets.o:
        m = np.array(ob.matrix_world)
        for c in ob.bound_box:
            o.append((m @ np.append(np.array(c), 1))[:3])
    return o


def ombre(W, H, pos, R, c, w):
    """ombre douce : chaque sommet proche du sol est projeté sur le sol puis flouté"""
    from scipy.ndimage import gaussian_filter
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for ob in bpy.context.scene.objects:
        if ob.type != 'MESH' or ob.hide_render or ob.get('sans_ombre'):
            continue
        me = ob.evaluated_get(dg).data
        co = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get('co', co)
        co = co.reshape(-1, 3)
        if ob.name.startswith('objet') and len(co) < 2000:      # formes simples : remplir l'intérieur
            me.calc_loop_triangles() if hasattr(me, 'calc_loop_triangles') else None
            tri = np.array([t.vertices[:] for t in me.loop_triangles])
            rs = np.random.RandomState(1)
            ar = norm(np.cross(co[tri[:, 1]] - co[tri[:, 0]], co[tri[:, 2]] - co[tri[:, 0]]), axis=1)
            i = rs.choice(len(tri), 1500, p=ar / ar.sum())
            r1, r2 = np.sqrt(rs.rand(1500, 1)), rs.rand(1500, 1)
            co = (1 - r1) * co[tri[i, 0]] + r1 * (1 - r2) * co[tri[i, 1]] + r1 * r2 * co[tri[i, 2]]
        else:
            co = co[::7]
        m = np.array(ob.matrix_world)
        pts.append(co @ m[:3, :3].T + m[:3, 3])
    q = np.concatenate(pts)
    po = np.exp(-np.maximum(q[:, 2], 0) / .22)
    q[:, 2] = 0
    l = (q - pos) @ R
    u = (l[:, :2] / -l[:, 2:3] - c) / w
    x = (u[:, 0] + .5) * W
    y = H / 2 - u[:, 1] * W
    im, _, _ = np.histogram2d(y, x, bins=(H, W), range=((0, H), (0, W)), weights=po)
    pre = gaussian_filter(im, W and 2.2) * 1.0
    a = np.minimum(1 - np.exp(-pre * .55), .85)
    a = gaussian_filter(a, 7)
    return np.clip(a * .62, 0, .6)
