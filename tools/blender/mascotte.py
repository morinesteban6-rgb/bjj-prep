"""Mascotte de l'appli : le perso des exercices, en couches à teinter et à empiler (corps, tête, cheveux, accessoires).
  mascotte.py modele         : construit mascotte.blend (à refaire quand perso.py change)
  mascotte.py apercu [liste] : sq/mascotte.png, contrôle rapide
  mascotte.py final [liste]  : assets/mascotte/*.webp + sq/mascotte/*.json
Caméra orthographique et tête immobile : les couches de tête servent à toutes les poses."""
import sys, os, json, math, time
import numpy as np
from PIL import Image
import bpy
from mathutils import Vector
import perso as P
import moteur as Mo
from perso import V, BONES, ell, cone, smin, smax, step, box, bruit, mesher, unit, HC, SH, EL, WR, ARM, KN, AN, HIP, le_long, torse

D = os.path.dirname(os.path.abspath(__file__))
AZ = 20                     # la caméra tourne un peu autour du perso
CADRE = (0, 1.0, 1.36, 2.12)   # centre u, centre z, largeur, hauteur (m) : le viewBox 168 x 262
TETE = (0, 1.665, .54, .54)


# ---------- tenue no-gi ----------
def rash(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    r = p * V(1 / .965, 1 / .90, 1) + V(0, 0, 0)
    d = torse(r) * .9
    d = smin(d, ell(q, V(.078, -.072, 1.315), (.088, .050, .066)), .035)        # pectoraux
    d = smin(d, ell(q, V(.125, .050, 1.27), (.062, .055, .120)), .05)          # dorsaux
    d = smin(d, ell(q, SH + V(.018, -.004, -.002), (.072, .070, .074)), .045)   # deltoïdes
    b = smin(cone(q, SH, EL, .058, .046), cone(q, EL, WR + ARM * .012, .050, .033), .03)
    b = smin(b, ell(q, SH + ARM * .135 + V(-.006, -.014, .004), (.052, .056, .060)), .03)   # biceps
    b = smin(b, ell(q, EL + ARM * .075, (.050, .050, .055)), .03)
    d = smin(d, b, .035)
    x = p[:, 0]
    d += .0035 * np.exp(-(x / .010) ** 2) * step(1.08, 1.12, p[:, 2]) * step(1.36, 1.30, p[:, 2]) * (p[:, 1] < 0)   # ligne du milieu
    a = np.arctan2(p[:, 0], -p[:, 1])
    d += bruit(p * V(1, 1, 1.6), 30, 5) * .0016 + np.exp(-((p[:, 2] - 1.06) / .05) ** 2) * np.sin(p[:, 2] * 210 + 2 * np.sin(a * 3)) * .0014
    s = le_long(q, SH, WR)
    d = np.maximum(d, np.where(q[:, 0] > .25, s - .515, -1))
    d = np.maximum(d, p[:, 2] - (1.474 + .22 * (p[:, 1] - .01)))
    d = np.maximum(d, -(d + .012))
    return np.maximum(d, .985 - p[:, 2])


def short(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    az = np.arctan2(q[:, 1], q[:, 0] - .105)
    j = cone(q, HIP + V(-.004, .006, 0), KN + V(.006, 0, .02), .094, .092)
    d = smin(ell(p, V(0, .010, .935), (.150, .118, .115)), j, .035)
    d += bruit(p * V(1, 1, .4), 26, 8) * .0045 * step(.98, .80, p[:, 2])
    d += np.exp(-((p[:, 2] - 1.0) / .035) ** 2) * np.sin(np.arctan2(p[:, 0], -p[:, 1]) * 26) * .0014      # taille froncée
    ol = .575 + .02 * np.clip(q[:, 0] - .08, 0, .1) / .1 + .006 * np.sin(az * 2)
    d = np.maximum(d, np.where(p[:, 2] < .74, -(d + .010), -1))
    return np.maximum(np.maximum(d, ol - p[:, 2]), p[:, 2] - 1.018)


def jambe(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    d = smin(cone(q, HIP, KN, .076, .052), cone(q, KN, AN + V(0, 0, .02), .050, .038), .03)
    d = smin(d, ell(q, KN + V(0, .028, -.12), (.050, .050, .105)), .03)          # mollet
    d = smin(d, ell(q, KN + V(0, -.034, .005), (.030, .022, .034)), .02)         # rotule
    d = smin(d, ell(q, KN + V(-.01, -.022, .10), (.060, .050, .11)), .03)        # quadriceps
    return np.maximum(np.maximum(d, p[:, 2] - .74), .10 - p[:, 2])


def cou_nogi(p):
    return smax(P.cou(p), 1.435 - p[:, 2], .004)


def barbe(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    return smax(P.barbe(p), -ell(q, HC + V(.092, .010, -.012), (.022, .026, .036)), .003)      # l'oreille reste dégagée


def plein(p):
    """remplit le creux du poing quand la main ne tient rien"""
    return cone(p, V(-.031, .058, -.030), V(.031, .058, -.030), .0225, .0225)


# ---------- coiffures ----------
def ligne_cheveux(p, m=0):
    aa = np.abs(np.arctan2(p[:, 0], -(p[:, 1] - HC[1])))
    return HC[2] + m + np.interp(aa, [0, .45, .75, 1.0, 1.25, 1.42, 1.75, 2.1, 3.15],
                                 [.062, .064, .056, .036, .012, -.018, .010, -.045, -.078])


def rase(p):
    d = ell(p, HC + V(0, .013, .013), (.0925, .1085, .1060)) + bruit(p, 330, 5) * .0009
    return smax(d, ligne_cheveux(p) - p[:, 2], .003)


_R = np.random.RandomState(4)
_B = []
for _k in range(700):
    _u = _R.normal(size=3)
    _u /= np.linalg.norm(_u)
    _c = HC + V(0, .014, .022) + _u * V(.094, .108, .108)
    if _c[2] > ligne_cheveux(_c[None], .012)[0] and all(np.linalg.norm(_c - b[0]) > .024 for b in _B):
        _B.append((_c, _R.uniform(.0165, .0215), _R.uniform(0, 6.28)))


def boucles(p):
    d = smax(ell(p, HC + V(0, .014, .020), (.098, .113, .113)), ligne_cheveux(p, .010) - p[:, 2], .006)
    for c, r, f in _B:
        q = p - c
        s = np.arctan2(q[:, 0] + q[:, 1], q[:, 2]) * 3 + np.linalg.norm(q, axis=1) * 420 + f      # spirale de la mèche
        d = smin(d, np.linalg.norm(q, axis=1) - r - .0016 * np.sin(s), .0035)
    return d


def meches(p, f=1.):
    a = np.arctan2(p[:, 0], p[:, 1] + .02)
    return np.sin(p[:, 0] * 260 * f + 5 * np.sin(p[:, 1] * 30) + 1.7 * np.sin(p[:, 0] * 71)) * .0017


def chignon(p):
    d = smax(ell(p, HC + V(0, .014, .014), (.0955, .112, .1095)) + meches(p), ligne_cheveux(p, .004) - p[:, 2], .006)
    c = HC + V(0, .040, .142)
    q = p - c
    an = np.arctan2(q[:, 1], q[:, 0])
    n = ell(p, c, (.040, .040, .033)) + .0022 * np.sin(an * 5 + q[:, 2] * 190)
    d = smin(d, n, .008)
    el = np.hypot(np.hypot(p[:, 0], p[:, 1] - c[1] + .002) - .026, p[:, 2] - c[2] + .027) - .006
    return np.minimum(d, el)


def long_(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    d = smax(ell(p, HC + V(0, .014, .016), (.099, .115, .112)), ligne_cheveux(p, .002) - p[:, 2], .006)
    # deux pans derrière les oreilles, jusqu'aux épaules, et la nappe du dos
    pan = smin(cone(q, HC + V(.080, .040, .02), HC + V(.088, .050, -.07), .030, .030), cone(q, HC + V(.088, .050, -.07), HC + V(.090, .040, -.130), .030, .014), .02)
    dos = ell(p, HC + V(0, .066, -.050), (.096, .050, .110))
    o = smin(smin(pan, dos, .03), d, .018)
    raie = .006 * np.exp(-(p[:, 0] / .006) ** 2) * step(.06, .09, p[:, 2] - HC[2])
    return o + raie + np.sin(p[:, 0] * 330 + 6 * np.sin(p[:, 2] * 21) + 2 * np.sin(p[:, 1] * 90)) * .0017


# ---------- accessoires ----------
def coque(p, e):
    return ell(p, HC + V(0, .014, .014), (.0995 + e, .1155 + e, .1140 + e))


def casquette(p):
    z = p[:, 2] - HC[2]
    d = smin(coque(p, .006), ell(p, HC + V(0, -.012, .066), (.100, .114, .072)), .03)
    d = np.maximum(d, -(d + .006))
    d = np.maximum(d, .034 - .10 * np.clip(p[:, 1] - HC[1], 0, 1) - z)
    a = np.arctan2(p[:, 0], -(p[:, 1] - HC[1]))
    d += .0012 * np.exp(-(np.sin(a * 3) / .06) ** 2) * step(.05, .06, z)          # coutures
    return smin(d, ell(p, HC + V(0, .010, .138), (.008, .008, .005)), .002)


def visiere(p):
    q = p - (HC + V(0, -.098, .045))
    r = np.hypot(q[:, 0] / .090, np.minimum(q[:, 1], 0) / .098)
    h = q[:, 2] + 3.0 * q[:, 0] ** 2 - .30 * q[:, 1]                                 # bombée, un peu plongeante
    d = np.maximum(np.maximum(np.abs(h) - .0034, (r - 1) * .085), q[:, 1] - .040)
    return np.maximum(d, -coque(p, .0))


def verres(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    c = HC + V(.0365, -.108, .0)
    l = (q[:, 0] - c[0])
    y = q[:, 1] - c[1] - 3.4 * q[:, 0] ** 2
    f = np.maximum(np.abs(l) - .0235 + .05 * np.clip(-(q[:, 2] - c[2]), 0, 1), np.abs(q[:, 2] - c[2]) - .0170)
    return smax(f, np.abs(y) - .0024, .004) - .0012


def monture(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    c = HC + V(.0365, -.108, .0)
    pont = cone(q, V(0, c[1] - .001, HC[2] + .008), V(.016, c[1] + .001, HC[2] + .007), .0032, .0032)
    haut = cone(q, V(.014, c[1] + .000, HC[2] + .0165), V(.061, c[1] + .012, HC[2] + .0165), .0034, .0034)
    br = cone(q, V(.061, c[1] + .012, HC[2] + .013), V(.0985, HC[1] + .012, HC[2] + .010), .0034, .0030)
    return np.minimum(np.minimum(pont, haut), br)


def oreillettes(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    c = HC + V(.103, .012, -.010)
    e = ell(q, c, (.022, .038, .045))
    return smax(e, -ell(q, c + V(.020, 0, 0), (.013, .017, .021)), .005)


def sangles(p):
    a = (p[:, 1] - HC[1] - .010)
    d = np.abs(coque(p, .003)) - .0028
    haut = np.maximum(d, np.abs(a) - .012)
    haut = np.maximum(haut, HC[2] + .03 - p[:, 2])
    fr = np.maximum(np.maximum(d, np.abs(p[:, 2] - HC[2] - .078) - .011), p[:, 1] - HC[1] - .01)
    dos = np.maximum(np.maximum(d, np.abs(p[:, 2] - HC[2] + .025) - .011), HC[1] + .01 - p[:, 1])
    t = P.tete(p)
    men = np.maximum(np.maximum(np.abs(t - .0012) - .0022, np.abs(p[:, 1] - HC[1] + .040 - .45 * (HC[2] - .02 - p[:, 2])*-.35) - .009), p[:, 2] - HC[2] + .02)
    return np.minimum(np.minimum(haut, men), np.minimum(fr, dos))


def couronne(p):
    c = HC + V(0, .012, .080)
    q = p - c
    r = np.hypot(q[:, 0], q[:, 1] * .93)
    a = np.arctan2(q[:, 0], -q[:, 1])
    R = .094 + .16 * q[:, 2]
    h = .034 + .034 * np.abs(((a * 8 / (2 * np.pi) + .5) % 1) * 2 - 1) ** 1.1
    d = np.maximum(np.abs(r - R) - .0036, np.maximum(-q[:, 2], q[:, 2] - h) * .8)
    for z in (.004, .022):
        d = np.minimum(d, np.hypot(r - R, q[:, 2] - z) - .0052)
    k = np.arange(8) * 2 * np.pi / 8
    for t in k:
        u = V(math.sin(t), -math.cos(t) / .93, 0) * .1055 + V(0, 0, .073)
        d = np.minimum(d, np.linalg.norm(q - u, axis=1) - .0085)
    return d


def joyaux(p):
    c = HC + V(0, .012, .080)
    d = None
    for t in np.arange(8) * 2 * np.pi / 8 + np.pi / 8 * 0:
        u = c + V(math.sin(t), -math.cos(t) / .93, 0) * .1005 + V(0, 0, .0135)
        e = ell(p, u, (.0085, .0085, .0070))
        d = e if d is None else np.minimum(d, e)
    return d


def bandeau(p):
    d = coque(p, .0035)
    z = p[:, 2] - HC[2] - .062 + .22 * np.clip(p[:, 1] - HC[1] + .09, 0, 1)
    o = smax(np.maximum(d, -(d + .010)), np.abs(z) - .0165, .003)
    return o + .0008 * np.sin(z * 520)


def noeud_bandeau(p):
    c = HC + V(.066, .108, .026)
    d = ell(p, c, (.016, .013, .017))
    for e in (V(.052, .022, -.052), V(.066, .012, -.012)):
        a = c + e
        q = p - c
        t = np.clip(q @ e / (e @ e), 0, 1)
        l = q - t[:, None] * e
        n = unit(np.cross(e, V(0, 1, .2)))
        d = smin(d, np.maximum(np.maximum(np.abs(l @ n) - .006 - .010 * t, np.abs(l @ V(0, 1, 0)) - .0022), np.abs(q @ unit(e) - np.linalg.norm(e) / 2) - np.linalg.norm(e) / 2), .004)
    return d


def chaine(p):
    """maillons posés sur la poitrine"""
    d = None
    n = 46
    for i in range(n + 1):
        t = i / n * 2 - 1
        x = .078 * math.sin(t * math.pi / 2) * 1.0
        z = 1.452 - .135 * (1 - abs(t) ** 2.1)
        y = -.150 + .115 * abs(t) ** 2.0
        c = V(x, y, z)
        q = p - c
        e = np.hypot(np.hypot(q[:, 0], q[:, 2]) - .0052, q[:, 1]) - .0021 if i % 2 else np.linalg.norm(q / V(1.15, .8, 1.15), axis=1) - .0042
        d = e if d is None else np.minimum(d, e)
    c = V(0, -.156, 1.452 - .135 - .022)
    q = p - c
    med = np.maximum(np.hypot(q[:, 0], q[:, 2]) - .019, np.abs(q[:, 1]) - .0035) - .001
    creux = np.minimum(np.hypot(np.hypot(q[:, 0], q[:, 2]) - .0145, q[:, 1] + .0045) - .0012, np.maximum(np.maximum(np.abs(q[:, 2]) - .0028, np.abs(q[:, 0]) - .0095), np.abs(q[:, 1]) - .006))
    return np.minimum(np.minimum(d, med), creux)


# couche : (objets, lo, hi, finesse, matière, douceur)
FACE = (-.13, -.16, 1.42), (.13, .16, 1.84)
CHEV = {'rase': rase, 'boucles': boucles, 'chignon': chignon, 'long': long_}
ACC = {'casquette': [('casquette', casquette, '#d3122e', .8), ('visiere', visiere, '#a30d22', .8)],
       'lunettes': [('verres', verres, '#0c0c12', .08), ('monture', monture, '#17171d', .3)],
       'oreilles': [('oreillettes', oreillettes, '#1f56b8', .45), ('sangles', sangles, '#17171d', .7)],
       'couronne': [('couronne', couronne, '#e3ab3f', .28), ('joyaux', joyaux, '#c3102c', .12)],
       'chaine': [('chaine', chaine, '#e3ab3f', .25)],
       'bandeau': [('bandeau', bandeau, '#e6e6e6', .85), ('noeud_bandeau', noeud_bandeau, '#e6e6e6', .85)]}
YEUX = [n + s for s in 'LR' for n in ('blanc', 'iris', 'pupille', 'reflet', 'sourcil', 'paupiere')]
TETE_OBJ = ['tete', 'bouche'] + YEUX
GI = ['veste', 'revers', 'revers_dessous', 'pantalon', 'ceinture', 'pans_ceinture']
NOGI = ['rash', 'short', 'jambe', 'cou_nogi']
GI += ['cou']


def modele():
    P.TETE |= {'barbe_nette'} | set(CHEV) | {n for k, l in ACC.items() if k != 'chaine' for n, *_ in l} | {'pupilleL', 'pupilleR', 'closL', 'closR'}
    arm = P.construire(h=.0038)
    neuf = lambda n, c, r, **k: P.matiere(n, c, r, **k)
    rs = neuf('rash', '#e6e6e6', .55, spec=.35, sheen=.15)
    sh = neuf('short', '#e6e6e6', .75, spec=.25, sheen=.2)
    peau, chv = bpy.data.materials['peau'], bpy.data.materials['cheveux']

    def B(n, f, lo, hi, m, w, h, l=2):
        return P.objet(n, *mesher(f, lo, hi, h), m, w, arm, l)
    o = B('rash', rash, (-.63, -.19, .97), (.63, .19, 1.50), rs, P.poids_veste, .0036, 3)
    me = o.data
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    q = np.abs(co * V(1, 0, 0)) + co * V(0, 1, 1)
    bras = smin(cone(q, SH, EL, .058, .046), cone(q, EL, WR, .050, .033), .03)
    raglan = (q[:, 0] - .085) - (1.46 - q[:, 2]) * .52
    k = step(1.27, 1.33, q[:, 2])
    f = np.maximum(raglan, bras * -1 - .02) * k + (torse(co * V(1 / .965, 1 / .9, 1)) - bras - .004) * (1 - k)
    me.attributes.new('manche', 'FLOAT', 'POINT').data.foreach_set('value', f)
    B('short', short, (-.26, -.17, .54), (.26, .18, 1.03), sh, P.poids_pantalon, .0040, 3)
    B('jambe', jambe, (-.2, -.12, .09), (.2, .15, .75), peau, P.poids_pantalon, .0042, 3)
    for n, f in CHEV.items():
        B(n, f, (-.15, -.15, 1.39), (.15, .17, 1.85), chv, 'head', .0019, 1)
    for k, l in ACC.items():
        for n, f, c, r in l:
            metal = c == '#e3ab3f'
            m = neuf('acc_' + n, c, r, spec=.5)
            m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = .85 if metal else 0
            if k == 'chaine':
                B(n, f, (-.10, -.18, 1.26), (.10, .02, 1.48), m, 'chest', .0013, 1)
            else:
                B(n, f, (-.155, -.215, 1.50), (.155, .165, 1.84), m, 'head', .0018, 1)
    B('cou_nogi', cou_nogi, (-.2, -.16, 1.40), (.2, .15, 1.60), peau, P.poids_cou, .0030, 3)
    B('barbe_nette', barbe, (-.12, -.15, 1.49), (.12, .06, 1.68), chv, 'head', .0017, 1)
    vp, tp = mesher(plein, V(-.07, .02, -.07), V(.07, .1, .01), .0022)
    for s in 'LR':
        H = BONES['hand' + s][0]
        R = Mo.R0['hand' + s]
        R = np.stack([R[:, 2], R[:, 1], np.cross(R[:, 2], R[:, 1])], 1)
        g = R if s == 'L' else R
        v = vp * V(1, 1, 1 if s == 'L' else -1)
        P.objet('plein' + s, v @ g.T + H - R[:, 1] * .004, tp, peau, lambda p, s=s: {'hand' + s: np.ones(len(p))}, arm, 1)
    noir = bpy.data.materials['oeil']
    ir = neuf('iris', '#dddddd', .15, spec=.6)
    for s, sg in (('L', 1), ('R', -1)):
        bpy.data.objects['iris' + s].data.materials[0] = ir
        c, r = HC + V(.0338 * sg, -.0948, .0008), V(.0046, .0042, .0048)
        P.objet('pupille' + s, *mesher(lambda p: ell(p, c, r), c - r * 1.3, c + r * 1.3, .0009), noir, 'head', arm, 1)
        c2 = HC + V(.0355 * sg, -.0830, .0005)
        P.objet('clos' + s, *mesher(lambda p: ell(p, c2, (.0180, .0150, .0125)) + .0010 * np.exp(-((p[:, 2] - c2[2] + .0055) / .0012) ** 2), c2 - .022, c2 + .022, .0010), peau, 'head', arm, 1)
    P.scene(res=400, ech=24)
    bpy.ops.wm.save_as_mainfile(filepath=D + '/mascotte.blend')


# ---------- poses : seuls les bras changent (tête et bassin immobiles) ----------
def pose(m=None, **k):
    return {'hip': (0, 0, .885), 'tr': (0, 0, 0, 0, 0), 'tw': (0, 0, 0, 7, 13), 'p': {'pos': (.155, .0, .085), 'ouv': 16, 'genou': 14}, 'm': m or k.get('mL'), **k}


POSES = {
    'idle': (pose({'prise': (.118, -.178, 1.035), 'c': (1, .35, -.25), 't': (-.35, -.25, 1), 'd': (-.80, -.45, -.25)}), 'LR'),
    'libre': (pose({'pos': (.125, -.04, -.485), 'rel': 1, 'c': (.5, 1, 0), 't': (-.45, -1, 0)}), 'LR'),
    'victoire': (pose({'prise': (.215, -.05, .545), 'rel': 1, 'c': (1, .1, -.2), 't': (-1, -.2, 0), 'd': (.12, -.02, 1)}), 'LR'),
    'flex': (pose({'prise': (.175, -.035, .315), 'rel': 1, 'c': (1, -.02, -.35), 't': (0, .3, 0) if 0 else (.1, 1, 0) if 0 else (-.2, -1, .1), 'd': (-.35, -.05, 1)}), 'LR'),
    'garde': (pose(mL={'prise': (-.055, -.345, .015), 'rel': 1, 'c': (.55, .1, -1), 't': (-.9, .2, .35), 'd': (-.15, -.6, 1)}, mR={'prise': (-.075, -.225, -.055), 'rel': 1, 'c': (.6, .3, -1), 't': (-.9, .2, .35), 'd': (-.15, -.5, 1)}), 'LR'),
    'oss': (pose(mL={'pos': (.085, -.270, 1.265), 'c': (1, .2, -.35), 't': (-.1, .1, 1), 'd': (-.95, -.28, .10)}, mR={'prise': (.020, -.262, 1.285), 'c': (1, .2, -.35), 't': (-.05, .1, 1), 'd': (-.98, -.2, 0)}), 'R'),
}


def preparer(ech, fils):
    bpy.ops.wm.open_mainfile(filepath=D + '/mascotte.blend')
    sc = bpy.context.scene
    sc.render.threads_mode, sc.render.threads = 'FIXED', fils
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = ech, True, 4
    vl = sc.view_layers[0]
    for n in ('masque', 'corps'):
        a = vl.aovs.add()
        a.name, a.type = n, 'COLOR'
    for n, c, aov, k in (('kimono', .80, 'masque', (1, 0, 0)), ('kimono_pantalon', .76, 'masque', (1, 0, 0)), ('col', .86, 'masque', (0, 1, 0)), ('ceinture', .86, 'masque', (0, 0, 1)),
                         ('rash', .80, 'masque', (1, 0, 0)), ('short', .80, 'masque', (0, 0, 1)),
                         ('peau', .86, 'corps', (1, 0, 0)), ('bouche', None, 'corps', (.6, 0, 0)), ('cheveux', .74, 'corps', (0, 1, 0)), ('iris', .9, 'corps', (0, 0, 1))):
        m = bpy.data.materials[n]
        if c:
            m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (c, c, c, 1)
        nd = m.node_tree.nodes.new('ShaderNodeOutputAOV')
        nd.aov_name = aov
        nd.inputs['Color'].default_value = (*k, 1)
        if n == 'rash':                        # buste d'un côté de la couture, manches de l'autre
            nt = m.node_tree
            at, mr, mi = (nt.nodes.new('ShaderNode' + x) for x in ('Attribute', 'MapRange', 'Mix'))
            at.attribute_name = 'manche'
            mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = -.0012, .0012
            mi.data_type = 'RGBA'
            coul = [i for i in mi.inputs if i.type == 'RGBA']
            coul[0].default_value, coul[1].default_value = (1, 0, 0, 1), (0, 1, 0, 1)
            nt.links.new(at.outputs['Fac'], mr.inputs['Value'])
            nt.links.new(mr.outputs['Result'], mi.inputs[0])
            nt.links.new([o for o in mi.outputs if o.type == 'RGBA'][0], nd.inputs['Color'])
    im = sc.render.image_settings
    im.media_type, im.file_format, im.color_depth = 'MULTI_LAYER_IMAGE', 'OPEN_EXR_MULTILAYER', '16'
    cam = sc.camera
    cam.data.type = 'ORTHO'
    a = math.radians(AZ)
    cam.rotation_euler = (math.pi / 2, 0, a)
    return bpy.data.objects['squelette']


def rendre(vus, caches, rect, ppm, tmp):
    """vus : visibles ; caches : évident les couches (masquent sans apparaître)"""
    sc = bpy.context.scene
    u, z, l, h = rect
    a = math.radians(AZ)
    cam = sc.camera
    cam.location = (math.cos(a) * u + math.sin(a) * 6, math.sin(a) * u - math.cos(a) * 6, z)
    cam.data.ortho_scale = max(l, h)
    sc.render.resolution_x, sc.render.resolution_y = round(l * ppm), round(h * ppm)
    for o in bpy.data.objects:
        if o.type != 'MESH':
            continue
        v, c = o.name in vus, o.name in caches
        o.hide_render = not (v or c)
        o.is_holdout = c and caches[o.name] == 'trou'
        o.visible_camera = v or o.is_holdout
    sc.render.filepath = tmp
    bpy.ops.render.render(write_still=True)
    import OpenEXR
    f = OpenEXR.File(tmp, separate_channels=True)
    ch = {(q.header.get('name') or '') + '.' + n: np.asarray(c.pixels, np.float32) for q in f.parts for n, c in q.channels.items()}
    pr = lambda s: next(v for k, v in ch.items() if k.endswith(s))
    al = np.clip(pr('Combined.A'), 0, 1)
    c = np.clip(np.stack([pr('Combined.' + x) for x in 'RGB'], -1) / np.maximum(al, 1e-4)[..., None], 0, 1)
    c = np.where(c <= .0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 1e-8), 1 / 2.4) - .055)
    k = np.stack([pr('corps.R'), pr('masque.R'), pr('masque.G'), pr('masque.B'), pr('corps.G'), pr('corps.B')], -1)
    return np.dstack([c, al]), np.clip(k, 0, 1)


def ombre_sol(rect, ppm):
    u, z, l, h = rect
    W, H = round(l * ppm), round(h * ppm)
    X = (np.arange(W) + .5) / ppm - l / 2 + u
    Z = z + h / 2 - (np.arange(H) + .5) / ppm
    r = np.hypot(X[None] / .33, (Z[:, None] - .012) / .035)
    return .42 * np.clip(1 - r, 0, 1) ** 1.2


def couches(liste, final, tmp):
    k = 1 if final else .42
    MC, MT = 500 * k, 1100 * k
    out = {}
    tete = {n: 'ombre' for n in TETE_OBJ}
    trou = {n: 'trou' for n in TETE_OBJ + ['cou']}
    arm = bpy.data.objects['squelette']
    vu = lambda n: not liste or any(n.startswith(x) for x in liste)

    def met(po):
        p, poings = POSES[po]
        Mo.poser(arm, p)
        bpy.context.view_layer.update()
        return [('poing' if s in poings else 'main') + s for s in 'LR'] + ['plein' + s for s in poings]
    for po in POSES:
        ms = met(po)
        for te, l in (('gi', GI), ('nogi', NOGI)):
            n = f'{po}-{te}'
            if not vu(n) or n in ('libre-gi', 'idle-nogi'):
                continue
            c, m = rendre(set(l + ms + ['piedL', 'piedR']), tete, CADRE, MC, tmp)
            sh = ombre_sol(CADRE, MC)
            a = c[..., 3]
            ao = a + sh * (1 - a)
            c = np.dstack([c[..., :3] * (a / np.maximum(ao, 1e-4))[..., None] + np.array([.04, .05, .10]) * (sh * (1 - a) / np.maximum(ao, 1e-4))[..., None], ao])
            out[n] = (c, m[..., :4], CADRE)
    met('libre')
    if vu('tete'):
        c, m = rendre(set(TETE_OBJ), {}, TETE, MT, tmp)
        out['tete'] = (c, m[..., [0, 4, 5]], TETE)
    if vu('clos'):
        c, m = rendre({'closL', 'closR'}, {n: 'trou' for n in ('tete', 'sourcilL', 'sourcilR')}, TETE, MT, tmp)
        out['clos'] = (c, None, TETE)
    for n, o in [('barbe', ['barbe_nette']), ('court', ['cheveux'])] + [(x, [x]) for x in CHEV]:
        if vu(n):
            c, m = rendre(set(o), trou, TETE, MT, tmp)
            out[n] = (c, None, TETE)
    for n, l in ACC.items():
        if vu(n):
            R = (0, 1.37, .40, .30) if n == 'chaine' else TETE
            tr = {x: 'trou' for x in GI} if n == 'chaine' else trou
            c, m = rendre({x[0] for x in l}, tr, R, MT, tmp)
            out[n] = (c, None, R)
    return out


hexa = lambda s: np.array([int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def teinte(c, m, cs):
    r = c[..., :3].copy()
    for i, x in enumerate(cs):
        t = m[..., i:i + 1] if m is not None else 1
        r = r * (1 - t + t * hexa(x))
    return np.dstack([r, c[..., 3]])


if __name__ == '__main__':
    quoi, liste = sys.argv[1], sys.argv[2].split(',') if len(sys.argv) > 2 else []
    if quoi == 'modele':
        modele()
        sys.exit()
    fin = quoi == 'final'
    t0 = time.time()
    preparer(48 if fin else 8, int(os.environ.get('FILS', 2)))
    tmp = f'{Mo.SORTIE}/masc{os.getpid()}.exr'
    os.makedirs(D + '/sq/mascotte', exist_ok=True)
    out = couches(liste, fin, tmp)
    os.remove(tmp)
    print(len(out), 'couches', round(time.time() - t0, 1), 's')
    np.savez_compressed(f'{D}/sq/mascotte/{"final" if fin else "apercu"}-{"_".join(liste) or "tout"}.npz', **{k + '|' + n: v for k, (c, m, r) in out.items() for n, v in (('c', (c * 255 + .5).astype(np.uint8)), ('m', np.zeros(0) if m is None else (m * 255 + .5).astype(np.uint8)), ('r', np.array(r)))})
