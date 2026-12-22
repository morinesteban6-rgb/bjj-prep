"""Poses et matériel de chaque exercice. Voir moteur.py pour les conventions."""
import math
import numpy as np
from perso import V, rot, UP, unit
from moteur import (B, C, S, T, disque, ligne, haltere, kettle, barre, banc, chaise, portique, poulie, mur, epaule, cinq)

EX = {}
X = V(1, 0, 0)


def ex(ident, *poses, objs=None, **k):
    EX[ident] = {'poses': list(poses), 'objs': objs, **k}


def d(p_, /, **k):
    """copie d'une pose avec des changements"""
    return {**p_, **k}


# ---------- éléments ----------
def pied(x=.135, y=0, ouv=12, z=.085, **k):
    return {'pos': (x, y, z), 'ouv': ouv, **k}


def pointe(x=.135, y=0, h=.10, ouv=8):
    """debout sur la pointe : h = hauteur gagnée par la cheville"""
    a = math.asin(min(.95, h / .15))
    return {'pos': (x, y + .15 * (1 - math.cos(a)) * -1 + 0, .085 + h), 'ouv': ouv, 'f': (math.sin(math.radians(ouv)), -math.cos(a), -math.sin(a)), 'u': (0, -math.sin(a), math.cos(a))}


ORT = {'f': (0, -.20, -1), 'u': (0, -1, .2)}       # orteils plantés, corps face au sol
PLAT = {'f': (0, 1, -.12), 'u': (0, -.12, -1)}      # dessus du pied posé au sol, orteils vers l'arrière
bras = lambda x=.10, y=-.02, z=-.505, **k: {'pos': (x, y, z), 'rel': 1, 'c': (.3, 1, 0), 't': (-.35, -1, 0), **k}


def debout(z=.885, y=0, tr=0, p=None, m=None, x=0, **k):
    return {'hip': (x, y, z), 'tr': cinq(tr), 'p': p or pied(), 'm': m or bras(), **k}


HAUT = lambda z: z
SQ = (30, 38, 40, 22, 8)
ex('squat_pdc',
   debout(.880, .005, p=pied(.165, ouv=20, genou=20), m=bras(.12, -.03, -.50)),
   debout(.415, .225, SQ, p=pied(.165, ouv=20, genou=27), m={'pos': (-.02, -.51, .0), 'rel': 1, 'c': (.6, 0, -1), 't': (0, 0, 1)}),
   az=45, poing=False)


# ---------- prises ----------
def ph(x=.09, y=0, z=-.583, t=(0, -1, 0), c=(.3, 1, 0), **k):
    """prise relative à l'épaule, axes du monde"""
    return {'prise': (x, y, z), 'rel': 1, 't': t, 'c': c, **k}


def pw(x, y, z, t=(-1, 0, 0), c=(.3, 1, 0), **k):
    """prise à un endroit fixe du monde"""
    return {'prise': (x, y, z), 't': t, 'c': c, **k}


def pb(x, y, z, t=(0, 0, 1), c=(.5, .3, -1), **k):
    """prise relative à l'épaule, axes du buste"""
    return {'prise': (x, y, z), 'rel': 'buste', 'trel': 1, 'crel': 1, 't': t, 'c': c, **k}


mil = lambda g: (g.L + g.R) / 2
deux_halteres = lambda g: haltere(g.L, g.xL) + haltere(g.R, g.xR)
grande_barre = lambda g: barre(g.L, g.R, R=.20)
petite_barre = lambda g: barre(g.L, g.R, L=.62, R=.12)


# ---------- jambes ----------
gob = pb(-.155, -.23, -.11, t=(0, 0, 1), d=(-.45, -.5, .35), c=(.35, 0, -1))
ex('squat_goblet', debout(.880, .005, p=pied(.17, ouv=22, genou=22), m=gob),
   debout(.43, .20, (22, 28, 28, 14, 4), p=pied(.17, ouv=22, genou=30), m=gob), az=40,
   objs=lambda g: haltere(mil(g) - g.R_up() * .03, g.R_up(), .072))
fa = lambda y, z, ya, **k: debout(z, y, 6, m=ph(), **k)
FAV = pied(.10, -.36, 4)
ex('fentes_arriere', debout(.885, -.36, 0, p=pied(.10, -.36, 4), m=bras()),
   d(debout(.47, -.02, 6, m=bras()), pL=pied(.10, -.36, 4), pR={'pos': (.10, .43, .19), 'f': (0, -.45, -1), 'u': (0, -1, .45), 'g': (0, -1, -.6)}), az=68, poing=False)
ex('fentes_avant', debout(.885, .36, 0, p=pied(.10, .36, 4), m=bras()),
   d(debout(.47, .0, 6, m=bras()), pL=pied(.10, -.38, 4), pR={'pos': (.10, .41, .19), 'f': (0, -.45, -1), 'u': (0, -1, .45), 'g': (0, -1, -.6)}), az=68, poing=False)
_f0 = lambda a, b, z=.80: {'pL': a, 'pR': b}
_ar = {'pos': (.10, .41, .19), 'f': (0, -.45, -1), 'u': (0, -1, .45), 'g': (0, -1, -.6)}
_av = pied(.10, -.38, 4)
_mi = {'pos': (.10, .05, .30), 'f': (0, -.8, -.6), 'u': (0, -.6, .8), 'g': (0, -1, 0)}
_ct = pied(.10, .02, 4)
ex('fentes_halteres', d(debout(.48, 0, 6, m=ph()), pL=_av, pR=_ar), d(debout(.86, 0, 2, m=ph()), pL=_ct, pR=_mi),
   d(debout(.48, 0, 6, m=ph()), pL=_ar, pR=_av), d(debout(.86, 0, 2, m=ph()), pL=_mi, pR=_ct), d(debout(.48, 0, 6, m=ph()), pL=_av, pR=_ar),
   mode='boucle', n=20, pas=95, az=62, objs=deux_halteres)
_sb = {'pos': (.10, .52, .50), 'f': (0, .9, -.35), 'u': (0, -.35, -.9), 'g': (0, -1, -.8)}
ex('squat_bulgare', d(debout(.83, .02, 8, m=bras()), pL=pied(.10, -.20, 4), pR=_sb), d(debout(.52, .07, 14, m=bras()), pL=pied(.10, -.20, 4), pR=_sb),
   az=66, poing=False, objs=lambda g: chaise(-.10, .60, .43, 0, 0))
_rp = pied(.13, .0, 6)
ex('sdt_roumain', debout(.880, .01, 0, p=_rp, m=pw(.19, -.15, .775)), debout(.835, .20, (66, 72, 74, 55, 38), p=_rp, m=pw(.19, -.13, .40)), az=62, objs=deux_halteres)
ex('souleve_terre', debout(.500, .29, (46, 50, 52, 36, 18), p=pied(.14, .02, 10), m=pw(.24, -.10, .205)), debout(.880, .01, 0, p=pied(.14, .02, 10), m=pw(.24, -.16, .775)), az=52, objs=grande_barre)
_bq = pb(.16, .125, .035, t=(-1, 0, 0), d=(0, -.35, 1), c=(.25, .45, -1))
_dq = lambda g: barre(g.L, g.R, R=.20)
ex('squat_barre', debout(.880, .01, 2, p=pied(.17, ouv=20, genou=20), m=_bq), debout(.43, .23, (30, 36, 38, 20, 6), p=pied(.17, ouv=20, genou=28), m=_bq), az=45, objs=_dq)
_rail = lambda g: barre(g.L, g.R, R=.18) + [C((s * .72, mil(g)[1], .02), (s * .72, mil(g)[1], 1.95), .02, 'cadre') for s in (-1, 1)] + [B((s * .72, mil(g)[1], .02), (.10, .8, .04), 'cadre', None, .012) for s in (-1, 1)]
ex('smith_squat', debout(.870, .03, 0, p=pied(.17, -.12, 18), m=_bq), debout(.43, .03, (10, 13, 14, 5, 0), p=pied(.17, -.12, 18, genou=26), m=_bq), az=42,
   objs=lambda g: barre(V(.3, .165, mil(g)[2]), V(-.3, .165, mil(g)[2]), R=.18) + [C((s * .72, .165, .02), (s * .72, .165, 1.85), .02, 'cadre') for s in (-1, 1)] + [B((s * .72, .165, .02), (.10, .8, .04), 'cadre', None, .012) for s in (-1, 1)])
_su = {'pos': (-.05, -.24, -.16), 'rel': 'buste', 'crel': 1, 'c': (.8, 0, -.6), 't': (0, 0, 1), 'd': (-.8, -.25, .5), 'trel': 1}
_su = {'pos': (-.13, -.22, -.12), 'rel': 'buste', 'crel': 1, 'trel': 1, 'c': (.8, .2, -.8), 't': (0, .2, 1), 'd': (-.75, -.3, .55)}
ex('squat_sumo', debout(.80, .0, 0, p=pied(.36, ouv=42, genou=42), m=_su), debout(.47, .06, (10, 12, 12, 4, 0), p=pied(.36, ouv=42, genou=52), m=_su), az=22, poing=False)
ex('cossack', debout(.72, .0, 6, p=pied(.50, ouv=18, genou=18), m=_su),
   d(debout(.34, .12, (28, 34, 34, 16, 4), x=.30, p=pied(.50, ouv=18), m=_su), pL=pied(.50, ouv=25, genou=32), pR={'pos': (.50, .0, .085), 'f': (.25, -.7, .7), 'u': (.5, .5, .7), 'g': (.3, -1, .5)}), az=14, poing=False)
_pm = {'pos': (.02, -.40, .02), 'rel': 1, 'c': (.5, 0, -1), 't': (0, 0, 1)}
ex('pistol_assiste', d(debout(.86, .02, 4, m=bras()), pL=pied(.09, 0, 4), pR={'pos': (.09, -.30, .22), 'f': (0, -.8, .6), 'u': (0, .6, .8), 'g': (0, -1, 1)}, mR={'prise': (.30, -.42, 1.12), 't': (0, 0, 1), 'c': (.6, .4, -1)}, mL=_pm),
   d(debout(.33, .16, (34, 40, 40, 16, 4), m=bras()), pL=pied(.09, 0, 4), pR={'pos': (.09, -.62, .28), 'f': (0, -.35, .9), 'u': (0, .9, .35), 'g': (0, -.3, 1)}, mR={'prise': (.30, -.42, .92), 't': (0, 0, 1), 'c': (.6, .4, -1)}, mL=_pm),
   az=58, poingR=True, poing=False, objs=lambda g: [B((-.30, -.42, 1.0), (.05, .07, 2.0), 'bois', None, .01), B((-.12, -.42, 2.02), (.5, .09, .06), 'bois', None, .01)])
_cm = {'pos': (-.06, -.16, -.40), 'rel': 1, 'c': (.6, .3, -.4), 't': (-1, 0, .2), 'd': (-.3, -1, -.15)}
ex('chaise_murale', debout(.50, .30, 0, p=pied(.12, -.14, 4), m=_cm), debout(.49, .30, 0, p=pied(.12, -.14, 4), m=_cm), mode='tenue', n=6, az=60, poing=False, objs=lambda g: mur(.475, 1.1, 1.55))
_mm = lambda: d(debout(.88, .0, 0, m=bras()), p=pied(.10, 0, 6), mL={'pos': (.12, -.42, -.10), 'rel': 1, 'c': (.4, .2, -1), 't': (-1, 0, .3), 'd': (0, -.25, 1)})
_pt = pointe(.10, .0, .105, 6)
ex('mollets_pdc', _mm(), d(_mm(), hip=(0, .0, .985), p=_pt), az=78, poing=False, objs=lambda g: mur(-.52, .7, 1.95))
EX['mollets_pdc']['poses'][1]['mL'] = {'pos': (.12, -.42, -.20), 'rel': 1, 'c': (.4, .2, -1), 't': (-1, 0, .3), 'd': (0, -.25, 1)}
_cot = lambda: ph(.095, 0, -.583)
ex('farmer_walk', *[d(debout(.87, 0, 2, m=ph()), pL=a, pR=b) for a, b in (
    (pied(.10, -.20, 4), {'pos': (.10, .24, .14), 'f': (0, -.8, -.6), 'u': (0, -.6, .8)}), (pied(.10, .02, 4), {'pos': (.10, .02, .20), 'f': (0, -.9, -.4), 'u': (0, -.4, .9)}),
    ({'pos': (.10, .24, .14), 'f': (0, -.8, -.6), 'u': (0, -.6, .8)}, pied(.10, -.20, 4)), ({'pos': (.10, .02, .20), 'f': (0, -.9, -.4), 'u': (0, -.4, .9)}, pied(.10, .02, 4)),
    (pied(.10, -.20, 4), {'pos': (.10, .24, .14), 'f': (0, -.8, -.6), 'u': (0, -.6, .8)}))], mode='boucle', n=16, pas=70, az=58, objs=deux_halteres)
ex('montees_banc', d(debout(.80, .20, 14, m=ph()), pL=pied(.10, -.20, 2, z=.485), pR=pied(.10, .28, 2)), d(debout(1.28, -.19, 0, m=ph()), pL=pied(.10, -.20, 2, z=.485), pR=pied(.10, -.17, 2, z=.485)),
   az=58, objs=lambda g: [B((0, -.24, .37), (.62, .36, .06), 'assise', None, .02)] + [B((s * .24, -.24, .17), (.05, .28, .34), 'cadre', None, .01) for s in (-1, 1)] + deux_halteres(g))

# ---------- debout, haltères et barre ----------
_dm = lambda x, z, y=-.02: {'prise': (x, y, z), 'rel': 1, 't': (-1, 0, 0), 'd': (0, 0, 1), 'c': (.8, -.25, -1)}
ex('developpe_militaire', debout(m=_dm(.10, .07, -.06)), debout(m=_dm(.0, .60)), az=25, objs=deux_halteres)
ex('elevations_laterales', debout(tr=4, m=ph(.09, -.03, -.58, t=(0, -1, 0), c=(.2, 1, 0))), debout(tr=4, m=ph(.575, -.06, .02, t=(0, -1, -.15), c=(.1, .5, -1))), az=12, objs=deux_halteres)
_ob = (62, 68, 70, 52, 38)
ex('oiseau', debout(.80, .20, _ob, p=pied(.13, .02, 6), m=ph(-.05, -.02, -.57, c=(1, .5, 0))), debout(.80, .20, _ob, p=pied(.13, .02, 6), m=ph(.54, -.06, .12, t=(0, -1, 0), c=(.2, .5, -1))), az=30, objs=deux_halteres)
ex('shrugs', debout(m=ph(.09, 0, -.583)), debout(m=ph(.09, 0, -.50, monte=.075)), az=22, objs=deux_halteres)
_cb = lambda: ph(.06, -.06, -.575, t=(1, 0, 0), c=(.1, 1, -.2))
ex('curl_biceps', debout(m=ph(.07, -.05, -.578, t=(1, -.1, 0), c=(.1, 1, -.4))), debout(m=ph(.05, -.24, -.03, t=(1, 0, 0), c=(.05, .35, -1))), az=38, objs=deux_halteres)
ex('curl_marteau', debout(m=ph(.08, -.03, -.580, t=(0, -1, 0), c=(.1, 1, -.4))), debout(m=ph(.05, -.24, -.03, t=(0, .3, 1), c=(.05, .35, -1))), az=48, objs=deux_halteres)
ex('rowing_barre', debout(.78, .24, (60, 64, 66, 48, 34), p=pied(.15, .03, 8), m=pw(.25, -.20, .39)), debout(.78, .24, (60, 64, 66, 48, 34), p=pied(.15, .03, 8), m=pw(.25, -.04, .66, c=(.5, .8, 1))), az=55, objs=grande_barre)

# ---------- couché sur banc ----------
_pb = pied(.21, -.43, 10, g=(0, -.6, 1))
def allonge(z=.555, y=0, tr=-90, p=None, **k):
    return {'hip': (0, y, z), 'tr': cinq(tr), 'p': p or _pb, **k}


_pc = lambda x, y, z, c=(1, -.25, -1): {'prise': (x, y, z), 'rel': 1, 't': (-1, 0, 0), 'd': (0, 0, 1), 'c': c}
plat = lambda g: banc(-.16, .92)
ex('developpe_halteres', allonge(m=_pc(.0, -.03, .60)), allonge(m=_pc(.20, -.13, .06)), az=52, el=14, objs=lambda g: plat(g) + deux_halteres(g))
ex('developpe_couche', allonge(m=_pc(.14, -.02, .575)), allonge(m=_pc(.20, -.15, .10)), az=48, el=14, objs=lambda g: plat(g) + grande_barre(g))
ex('barre_front', allonge(m=_pc(-.06, .06, .59, (.2, -1, .4))), allonge(m={'prise': (-.06, .26, .16), 'rel': 1, 't': (-1, 0, 0), 'c': (.2, -.3, 1)}), az=60, el=12, objs=lambda g: plat(g) + petite_barre(g))
_in = -58
_pinc = pied(.21, -.42, 10, g=(0, -.6, 1))
_hi = lambda m: {'hip': (0, -.02, .565), 'tr': (_in - 4, _in, _in, _in + 6, _in + 10), 'p': _pinc, 'm': m}
ex('developpe_incline', _hi(_pc(.0, -.06, .60)), _hi(_pc(.20, -.13, .06)), az=52, el=12,
   objs=lambda g: banc(.06, .84, inc=32) + [B((0, -.10, .405), (.28, .30, .07), 'assise', None, .025), B((0, -.10, .2), (.05, .05, .36), 'cadre', None, .01), B((0, -.10, .02), (.4, .06, .04), 'cadre', None, .01)] + deux_halteres(g))
# hip thrust : haut du dos sur le banc
_ht = lambda hz, tr, hy: {'hip': (0, hy, hz), 'tr': tr, 'p': pied(.17, -.42, 14, g=(0, -.5, 1)), 'm': {'prise': (.27, hy - .12, hz + .15), 't': (-1, 0, 0), 'c': (1, .5, .1)}}
ex('hip_thrust', _ht(.25, (-46, -50, -54, -46, -40), .10), _ht(.475, (-88, -86, -80, -58, -46), .03), az=62, el=12,
   objs=lambda g: [B((0, .60, .20), (1.0, .32, .40), 'assise', None, .04)] + barre(V(.3, *(g.bassin(0, -.165, .0)[1:])), V(-.3, *(g.bassin(0, -.165, .0)[1:])), R=.19))

# ---------- pompes et planches ----------
def planche_(z_ep, z_ch=.165, y_ch=1.0, L=.80, creux=0, x=.10, **k):
    """corps droit face au sol : hauteur des épaules et des chevilles ; pieds fixes en y_ch"""
    a = math.asin((z_ep - z_ch) / (L + .475))
    t = 90 - math.degrees(a)
    hip = (0, y_ch - L * math.cos(a), z_ch + L * math.sin(a) + creux)
    return {'hip': hip, 'tr': (t, t, t, t - 12, t - 18), 'p': {'pos': (x, y_ch, z_ch), 'g': (0, -.3, -1), **ORT}, **k}


def sol(x, y, z=.035, c=(.6, 1, .2), t=(-1, 0, 0), d_=(0, -1, 0)):
    """main à plat posée au sol"""
    return {'pos': (x, y, z), 'c': c, 't': t, 'd': d_}


MY = -.235
_ph = lambda x=.24, c=(.75, 1, .1), z=.035, y=MY: sol(x, y, z, c)
ex('pompes', planche_(.555, m=_ph()), planche_(.215, m=_ph()), az=58, el=14, poing=False)
ex('pompes_larges', planche_(.525, m=_ph(.40, (1, .3, .1))), planche_(.20, m=_ph(.40, (1, .3, .1))), az=42, el=16, poing=False)
_dia = {'pos': (.055, MY + .06, .035), 'c': (.45, 1, .1), 't': (-.5, .9, 0), 'd': (-.45, -1, 0)}
_dia = {'pos': (.075, MY + .07, .035), 'c': (.45, 1, .1), 't': (-.7, .3, 0), 'd': (-.35, -1, 0)}
ex('pompes_diamant', planche_(.545, m=_dia), planche_(.225, m=_dia), az=45, el=18, poing=False)
ex('pompes_explosives', planche_(.215, m=_ph()), planche_(.60, m=sol(.24, MY, .13, (.75, 1, .1), d_=(0, -1, -.35))), az=58, el=14, poing=False, pas=45)
_gk = lambda z: (lambda a: {'hip': (0, .60 - .42 * math.cos(a), .075 + .42 * math.sin(a)), 'tr': (90 - math.degrees(a),) * 3 + (78 - math.degrees(a), 70 - math.degrees(a)),
                          'p': {'pos': (.09, .88, .30), 'f': (0, .5, 1), 'u': (0, 1, -.5), 'g': (0, .2, -1)}, 'm': _ph()})(math.asin((z - .075) / .895))
ex('pompes_genoux', _gk(.555), _gk(.215), az=58, el=14, poing=False)
ex('pompes_inclinees', planche_(1.0, y_ch=.86, m=_ph(z=.48)), planche_(.66, y_ch=.93, m=_ph(z=.48)), az=60, el=8, poing=False, objs=lambda g: [B((0, MY - .02, .415), (.9, .36, .07), 'assise', None, .025)] + [B((s * .36, MY - .02, .19), (.05, .3, .38), 'cadre', None, .01) for s in (-1, 1)])
ex('pompes_declinees', planche_(.555, .60, m=_ph()), planche_(.22, .60, m=_ph(), y_ch=.98), az=60, el=12, poing=False, objs=lambda g: chaise(0, 1.14, .43, 0, 0))
_pk = lambda m, hz, hy, tr: {'hip': (0, hy, hz), 'tr': tr, 'p': {'pos': (.12, .62, .15), 'g': (0, -1, -.3), 'f': (0, -.55, -1), 'u': (0, -1, .55)}, 'm': m}
ex('pompes_piquees', _pk(_ph(.22, (1, .5, .1), y=-.30), .86, .23, (138, 138, 138, 145, 150)), _pk(_ph(.22, (1, .5, .1), y=-.30), .74, .10, (134, 136, 138, 122, 112)), az=72, el=10, poing=False)
ex('touches_epaules', d(planche_(.555, x=.20, m=_ph()), bd=(0, 0, 0, 0, 0)), d(planche_(.555, x=.20, m=_ph()), mL={'pos': (-.12, -.15, .43), 'c': (.6, .2, -1), 't': (0, -.3, 1), 'd': (-1, -.1, .35)}, tw=(0, 3, 6, 0, 0)), d(planche_(.555, x=.20, m=_ph())),
   d(planche_(.555, x=.20, m=_ph()), mR={'pos': (-.12, -.15, .43), 'c': (.6, .2, -1), 't': (0, -.3, 1), 'd': (-1, -.1, .35)}, tw=(0, -3, -6, 0, 0)), d(planche_(.555, x=.20, m=_ph())), mode='boucle', n=20, pas=95, az=38, el=16, poing=False)
_av = lambda x=.20, y=-.02: {'pos': (x - .03, y - .25, .055), 'c': (.2, .3, -1), 't': (-.4, 0, 1), 'd': (-.05, -1, -.05)}
ex('planche', planche_(.335, m={'pos': (.17, -.42, .05), 'c': (0, .4, -1), 't': (-.3, 0, 1), 'd': (-.08, -1, 0)}), planche_(.345, m={'pos': (.17, -.42, .05), 'c': (0, .4, -1), 't': (-.3, 0, 1), 'd': (-.08, -1, 0)}), mode='tenue', n=6, az=62, el=12, poingL=True, poingR=True)
_mc = lambda s: {'pos': (.10, .12, .20), 'g': (0, -1, -.4), 'f': (0, -.3, -1), 'u': (0, -1, .3)}
_ml = lambda a, b: d(planche_(.555, m=_ph()), pL=a, pR=b)
_mt = planche_(.555, m=_ph())['p']
ex('mountain_climbers', _ml(_mc(1), _mt), _ml(_mt, _mc(1)), _ml(_mc(1), _mt), mode='boucle', n=14, pas=48, az=62, el=12, poing=False)
_dc = lambda c: c
ex('superman', {'hip': (0, 0, .135), 'tr': (90, 90, 90, 84, 78), 'p': {'pos': (.12, .81, .075), 'f': (0, .95, -.25), 'u': (0, -.25, -.95), 'g': (0, -.1, -1)}, 'm': {'pos': (.20, -.98, .045), 'c': (1, 0, .4), 't': (-1, 0, .3), 'd': (0, -1, 0)}},
   {'hip': (0, 0, .135), 'tr': (92, 82, 70, 66, 64), 'p': {'pos': (.13, .77, .27), 'f': (0, .95, .1), 'u': (0, .1, -.95), 'g': (0, -.1, -1)}, 'm': {'pos': (.20, -.93, .42), 'c': (1, 0, .4), 't': (-1, 0, .3), 'd': (0, -1, .3)}}, az=64, el=12, poing=False, mode='tenue', n=12)
_yt = lambda x, y, z, c=(.4, .2, 1): {'hip': (0, 0, .135), 'tr': (90, 86, 82, 80, 76), 'p': {'pos': (.12, .81, .075), 'f': (0, .95, -.25), 'u': (0, -.25, -.95), 'g': (0, -.1, -1)}, 'm': {'pos': (x, y, z), 'rel': 1, 't': (0, 0, 1), 'c': c}}
ex('ytw_sol', _yt(.26, -.44, .06), _yt(.52, -.02, .08), _yt(.27, -.05, .06, (.5, 1, .3)), _yt(.52, -.02, .08), _yt(.26, -.44, .06), mode='boucle', n=20, pas=110, az=28, el=30, poing=False)
_q = lambda **k: {'hip': (0, .22, .50), 'tr': (84, 88, 88, 82, 78), 'p': {'pos': (.10, .62, .07), 'g': (0, -.6, -1), **PLAT}, 'm': sol(.19, -.27, .035, (.3, 1, .1)), **k}
_tj = {'pos': (.10, 1.0, .52), 'f': (0, .3, -1), 'u': (0, -1, -.3), 'g': (0, -.1, -1)}
_tb = {'pos': (.17, -.77, .60), 'c': (.4, .3, -1), 't': (0, 0, 1), 'd': (0, -1, .1)}
ex('bird_dog', _q(), _q(mL=_tb, pR=_tj), _q(), _q(mR=_tb, pL=_tj), _q(), mode='boucle', n=24, pas=110, az=66, el=12, poing=False)
_br = {'pos': (.12, .60, .165), 'g': (0, -.8, -1), **ORT}
_be = lambda z=.50, **k: {'hip': (0, .27, z), 'tr': (88, 90, 90, 82, 76), 'p': _br, 'm': sol(.19, -.22, .035, (.3, 1, .1)), **k}
ex('bear_hold', _be(.485), _be(.495), mode='tenue', n=6, az=62, el=12, poing=False)
_bp = lambda y: {'pos': (.12, y, .165), 'g': (0, -.8, -1), **ORT}
_bm = lambda y, z=.035: sol(.19, y, z, (.3, 1, .1))
ex('marche_ours', _be(.60, pL=_bp(.48), pR=_bp(.68), mR=_bm(-.34), mL=_bm(-.12)), _be(.60, pL=_bp(.58), pR={**_bp(.56), 'pos': (.12, .56, .24)}, mR=_bm(-.23), mL=_bm(-.24, .11)), _be(.60, pL=_bp(.68), pR=_bp(.48), mR=_bm(-.12), mL=_bm(-.34)),
   _be(.60, pL={**_bp(.56), 'pos': (.12, .56, .24)}, pR=_bp(.58), mR=_bm(-.24, .11), mL=_bm(-.23)), _be(.60, pL=_bp(.48), pR=_bp(.68), mR=_bm(-.34), mL=_bm(-.12)), mode='boucle', n=20, pas=70, az=62, el=14, poing=False)

# ---------- suspendu ----------
ZB = 2.22
_jp = {'pos': (.02, .10, -.79), 'rel': 1, 'f': (0, -.35, -1), 'u': (0, -1, .35), 'g': (0, -1, .2)}
_sus = lambda hz=1.108, y=.03, tr=-3, p=None, x=.27, **k: {'hip': (0, y, hz), 'tr': cinq(tr), 'p': p or _jp, 'm': {'prise': (x, 0, ZB), 't': (-1, 0, 0), 'd': (0, .05, 1), 'c': (1, -.15, -1)}, **k}
_trh = _sus(1.60, .16, (-16, -14, -12, -14, -20), x=.27)
_bar = lambda g: portique(ZB)
ex('tractions', _sus(), _trh, az=36, el=2, objs=_bar)
ex('tractions_negatives', _trh, _sus(), az=36, el=2, objs=_bar, pas=130)
ex('suspension', _sus(1.098), _sus(1.108), mode='tenue', n=6, az=36, el=2, objs=_bar)
_jh = {'pos': (.03, -.74, .04), 'rel': 1, 'f': (0, -.7, .7), 'u': (0, .7, .7), 'g': (0, 0, 1)}
_jh = {'pos': (.02, -.41, -.33), 'rel': 1, 'f': (0, -.6, -.8), 'u': (0, -.8, .6), 'g': (0, -1, .8)}
_jh2 = {'pos': (.02, -.79, .03), 'rel': 1, 'f': (0, -.75, .6), 'u': (0, .6, .75), 'g': (0, 0, 1)}
ex('releves_jambes', _sus(), _sus(1.18, .06, (-22, -14, -8, 0, 4), p=_jh2), az=62, el=2, objs=_bar)
def _serv(g):
    o = _bar(g)
    for s, q in ((1, g.L), (-1, g.R)):
        o += [C((q[0], -.012, ZB + .01), q + V(0, -.008, -.05), .014, 'tissu'), C((q[0], .014, ZB + .01), q + V(0, .010, -.05), .014, 'tissu'), S((q[0], 0, ZB + .016), .021, 'tissu'), C(q + V(0, 0, .03), q + V(0, .0, -.20), .019, 'tissu')]
    return o
_ser = lambda hz=1.0, y=.03, tr=-3, dz=.25: {'hip': (0, y, hz - .05), 'tr': cinq(tr), 'p': _jp, 'm': {'prise': (.22, 0, ZB - dz), 't': (0, -.1, 1), 'd': (-.55, -.4, .75), 'c': (1, .1, -1)}}
ex('suspension_serviette', _ser(.945), _ser(.955), mode='tenue', n=6, az=40, el=2, objs=_serv)
ex('tractions_serviette', _ser(.950), _ser(1.36, .15, (-14, -12, -10, -12, -16)), az=40, el=2, objs=_serv)

# ---------- sur le dos ----------
Zd = .118
def dos(tr=-90, z=Zd, y=0, **k):
    return {'hip': (0, y, z), 'tr': cinq(tr), **k}


_pg = pied(.13, -.42, 6, g=(0, -.3, 1))                       # pieds à plat, genoux pliés
_bs = {'pos': (.13, -.46, -.085), 'rel': 1, 'c': (1, 0, .3), 't': (-1, 0, 0), 'd': (0, -1, 0)}    # bras le long du corps
_bsw = {'pos': (.32, .02, .04), 'c': (1, 0, .3), 't': (-1, 0, 0), 'd': (0, -1, 0)}
ex('pont_fessier', dos(p=_pg, m=_bsw), {'hip': (0, -.06, .345), 'tr': (-122, -116, -104, -92, -90), 'p': _pg, 'm': _bsw}, az=64, el=10, poing=False)
_ju = {'pos': (.10, -.68, .72), 'f': (0, -.3, 1), 'u': (0, .95, .3), 'g': (0, -.3, 1)}
ex('pont_une_jambe', d(dos(p=_pg, m=_bsw), pL=_pg, pR={**_ju, 'pos': (.10, -.66, .50)}), {'hip': (0, -.06, .345), 'tr': (-122, -116, -104, -92, -90), 'pL': _pg, 'pR': {**_ju, 'pos': (.10, -.68, .80)}, 'p': _pg, 'm': _bsw}, az=64, el=10, poing=False)
_t9 = {'pos': (.11, -.40, .56), 'f': (0, -.9, .4), 'u': (0, .4, .9), 'g': (0, .4, 1)}
_tl = {'pos': (.10, -.80, .17), 'f': (0, -.4, .9), 'u': (0, .9, .4), 'g': (0, -.1, 1)}
_h9 = {'pos': (0, .0, .51), 'rel': 1, 'c': (.4, -1, 0), 't': (0, .3, 0) if 0 else (-.3, 1, 0), 'd': (0, 0, 1)}
_hl = {'pos': (.02, .50, .02), 'rel': 1, 'c': (.6, 0, 1), 't': (0, -.2, 1), 'd': (0, 1, 0)}
_db = lambda **k: dos(p=_t9, m=_h9, **k)
ex('dead_bug', _db(), _db(mL=_hl, pR=_tl), _db(), _db(mR=_hl, pL=_tl), _db(), mode='boucle', n=24, pas=110, az=60, el=14, poing=False)
_ho = lambda b: {'hip': (0, 0, .125), 'tr': (-94, -84 + b, -68 + b, -58 + b, -52 + b), 'p': {'pos': (.07, -.77, .31 + b * .004), 'f': (0, -1, .2), 'u': (0, .2, 1), 'g': (0, 0, 1)}, 'm': {'pos': (.0, .49, .15), 'rel': 1, 'c': (.6, 0, 1), 't': (0, -.2, 1), 'd': (0, 1, .25)}}
ex('hollow', _ho(0), _ho(3), mode='tenue', n=6, az=64, el=9, poing=False)
_te = {'pos': (.10, .10, .12), 'rel': 'buste', 'c': (1, .1, .3), 'crel': 1, 't': (0, -.5, -1), 'trel': 1, 'd': (-.8, .5, .3)}
_te = {'pos': (-.04, -.02, .22), 'rel': 'buste', 'crel': 1, 'trel': 1, 'c': (1, -.2, .2), 't': (0, .3, -1), 'd': (-1, .45, .3)}
_te = {'pos': (-.075, .0, .245), 'rel': 'buste', 'crel': 1, 'trel': 1, 'c': (1, -.15, .1), 't': (0, .6, -.6), 'd': (-.75, .65, .1)}
ex('crunchs', dos(p=_pg, m=_te), {'hip': (0, 0, Zd), 'tr': (-90, -72, -48, -34, -26), 'p': _pg, 'm': _te}, az=62, el=12, poing=False)
_vl = {'pos': (.06, -.81, .08), 'f': (0, -.7, .7), 'u': (0, .7, .7), 'g': (0, 0, 1)}
ex('v_ups', dos(p=_vl, m={'pos': (.0, .51, -.04), 'rel': 1, 'c': (.6, 0, 1), 't': (0, -.2, 1), 'd': (0, 1, 0)}), {'hip': (0, 0, .125), 'tr': (-64, -48, -32, -20, -14), 'p': {'pos': (.06, -.57, .70), 'f': (0, -.3, 1), 'u': (0, 1, .3), 'g': (0, .5, 1)}, 'm': {'pos': (-.06, -.45, .20), 'rel': 1, 'c': (.6, .3, -1), 't': (0, 0, 1), 'd': (0, -1, .5)}}, az=64, el=9, poing=False)
_rt = lambda s: {'hip': (0, .05, .13), 'tr': (-38, -34, -32, -20, -10), 'tw': (s * 6, s * 26, s * 44, s * 40, s * 34), 'p': {'pos': (.09, -.56, .30), 'f': (0, -.9, .5), 'u': (0, .5, .9), 'g': (0, .2, 1)}, 'm': {'pos': (-.17, -.32, -.20), 'rel': 'buste', 'crel': 1, 'trel': 1, 'c': (1, .2, -.6), 't': (0, 0, 1), 'd': (-.35, -.9, -.25)}}
ex('russian_twist', _rt(-1), _rt(1), az=28, el=12, poing=False)
_ci = lambda a, b: d({'hip': (0, 0, Zd), 'tr': (-90, -86, -78, -66, -58), 'm': {'pos': (.13, .03, .045), 'c': (1, .2, .3), 't': (-1, 0, 0), 'd': (-.3, -1, 0)}}, p=_vl, pL={'pos': (.07, -.79, a), 'f': (0, -1, .15), 'u': (0, .15, 1), 'g': (0, 0, 1)}, pR={'pos': (.07, -.79, b), 'f': (0, -1, .15), 'u': (0, .15, 1), 'g': (0, 0, 1)})
ex('ciseaux', _ci(.42, .14), _ci(.14, .42), az=64, el=10, poing=False, pas=38)
_up = lambda b, z, y, tw, m, bd=0: {'hip': (0, y, z), 'tr': b, 'tw': tw, 'p': pied(.15, -.34, 10, g=(0, -.3, 1)), 'm': m}
_gu = {'pos': (-.06, -.24, -.10), 'rel': 'buste', 'crel': 1, 'trel': 1, 'c': (.35, .3, -1), 't': (-.5, .2, 1), 'd': (-.3, -.5, .8)}
ex('pont_rotation', _up((-90,) * 5, Zd, 0, 0, _gu), _up((-124, -118, -106, -84, -80), .39, -.05, 0, _gu),
   {'hip': (.16, -.08, .36), 'tr': (-112, -108, -100, -86, -84), 'tw': (58, 52, 44, 34, 30), 'p': pied(.15, -.34, 10, g=(0, -.3, 1)), 'm': _gu, 'mR': {'pos': (.05, -.10, .42), 'rel': 1, 'c': (.5, -.6, 0), 't': (0, -.4, .5), 'd': (.7, .5, .7)}}, temps=[0, .5, 1], n=18, az=50, el=16, poing=False)
_g1 = {'hip': (-.05, 0, Zd), 'tr': (-90, -86, -80, -66, -58), 'p': pied(.16, -.38, 8, g=(0, -.3, 1)), 'm': _gu}
_sh = lambda s: {'hip': (s * .20, .10, .19), 'tr': (-76, -78, -80, -68, -62), 'tw': (s * 66, s * 62, s * 58, s * 44, s * 38), 'bd': (s * 22, s * 6, s * -14, s * -14, s * -12), ('pL' if s < 0 else 'pR'): {'pos': (.10, -.55, .09), 'ouv': 10, 'g': (0, -.3, 1)}, ('pR' if s < 0 else 'pL'): {'pos': (.05, -.28, .17), 'f': (-.2, -1, 0), 'u': (.6, 0, .8), 'g': (-.3, -.8, .5)}, 'p': _pg, 'm': {'pos': (-.12, -.40, -.18), 'rel': 'buste', 'crel': 1, 'trel': 1, 'c': (1, .3, -.6), 't': (-.3, 0, 1), 'd': (-.2, -.5, 1)}}
ex('shrimps', _g1, _sh(1), _g1, _sh(-1), _g1, mode='boucle', n=24, pas=80, az=38, el=26, poing=False)
# ---------- étirements et mobilité ----------
_oj = {'pL': {'pos': (.36, -.42, .06), 'f': (.7, -.7, 0), 'u': (.7, .7, 0), 'g': (1, .5, 0)}, 'pR': {'pos': (-.38, -.42, .22), 'f': (-.7, -.7, 0), 'u': (-.7, .7, 0), 'g': (-1, .5, 0)}, 'p': _pg}
_ol = {'pos': (.50, .0, -.08), 'rel': 1, 'c': (0, 1, .5), 't': (0, .3, 1), 'd': (1, 0, 0)}
_oo = lambda w, r: {'hip': (0, 0, .175), 'tr': (-90,) * 5, 'tw': (86, 86 - .4 * w, 86 - w, 80 - 1.2 * w, 78 - 1.35 * w), **_oj, 'mL': _ol, 'mR': {'pos': r, 'rel': 1, 'c': (0, 1, .4), 't': (0, .4, 1)}, 'm': _ol}
ex('ouverture_thoracique', _oo(0, (-.50, 0, -.12)), _oo(30, (-.05, .05, .50)), _oo(66, (.49, .10, .02)), n=18, az=62, el=20, poing=False, pas=90)
_e9 = lambda s: {'hip': (0, 0, .13), 'tr': (-8, -4, 0, 0, 0), 'tw': (s * 14, s * 10, s * 6, 0, 0), 'pL': {'pos': (.34 - s * .20 + .02, -.40 + (0 if s > 0 else .02), .07), 'f': (.5, -.86, 0) if s > 0 else (.8, -.5, 0), 'u': (.3, .2, 1), 'g': (1, -.3, .6 - s * .9)}, 'p': _pg}
def _90(s):
    # s = 1 : genoux tombés vers la gauche du perso ; -1 : vers la droite
    ge = {'pos': (.18, -.46, .06), 'f': (.1, -.95, -.1), 'u': (.6, .1, .8), 'g': (1, -.1, .15)}      # jambe avant, ouverte vers l'extérieur
    gi = {'pos': (.52, -.06, .07), 'f': (.6, .75, 0), 'u': (0, 0, -1), 'g': (-.25, -1, .15)}           # jambe arrière, tournée vers l'intérieur
    a, b = ('pL', 'pR') if s > 0 else ('pR', 'pL')
    return {'hip': (0, 0, .15), 'tr': (-4, 0, 2, 0, 0), 'tw': (s * 16, s * 10, s * 4, 0, 0), a: ge, b: gi, 'p': _pg, 'm': {'pos': (.26, .26, .045), 'c': (.4, 1, .2), 't': (0, -1, 0), 'd': (.6, .8, 0)}}


def _90m():
    q = {'pos': (.30, -.38, .085), 'ouv': 12, 'g': (.1, -.3, 1)}
    return {'hip': (0, 0, .14), 'tr': (-12, -6, 0, 0, 0), 'p': q, 'm': {'pos': (.26, .26, .045), 'c': (.4, 1, .2), 't': (0, -1, 0), 'd': (.6, .8, 0)}}


ex('hanches_90_90', _90(1), _90m(), _90(-1), n=18, az=20, el=18, poing=False, pas=85)
_el = lambda z, y, t: ({'prise': (.42, y, z), 'rel': 1, 't': t, 'c': (.3, .3, -.4)})
ex('dislocations_elastique', debout(m={'prise': (.36, -.40, -.26), 'rel': 1, 't': (-1, 0, 0), 'c': (.4, 0, -1)}), debout(m={'prise': (.40, -.05, .44), 'rel': 1, 't': (-1, 0, 0), 'c': (.8, .3, 0)}), debout(tr=(0, 0, 2, 6, 6), m={'prise': (.38, .37, -.28), 'rel': 1, 't': (-1, 0, 0), 'c': (.6, .2, .4)}),
   n=18, az=35, objs=lambda g: [C(g.L, g.R, .011, 'jaune'), C(g.L, g.L + unit(g.L - g.R) * .12, .011, 'jaune'), C(g.R, g.R + unit(g.R - g.L) * .12, .011, 'jaune')], pas=85)
_pgn = lambda tr, m: {'hip': (.0, .10, .20), 'tr': tr, 'tw': 4, 'pL': {'pos': (-.12, -.30, .07), 'f': (-.95, -.3, 0), 'u': (-.1, -.6, .8), 'g': (1, -.7, .2)}, 'pR': {'pos': (.10, .85, .075), **PLAT, 'g': (0, -.2, -1)}, 'p': _pg, 'm': m}
ex('pigeon', _pgn((14, 4, 0, 0, -4), {'pos': (.24, -.32, .04), 'c': (.6, .8, 0), 't': (-1, 0, 0), 'd': (.1, -1, 0)}), _pgn((44, 64, 76, 76, 74), {'pos': (.17, -.74, .05), 'c': (1, .4, .1), 't': (-1, 0, .3), 'd': (-.2, -1, 0)}), az=56, el=16, poing=False, pas=110, mode='tenue', n=12)
_ei = lambda tr, m: {'hip': (0, 0, .125), 'tr': tr, 'pL': {'pos': (.10, -.80, .07), 'f': (0, -.15, 1), 'u': (0, 1, .15), 'g': (0, 0, 1)}, 'pR': {'pos': (-.02, -.36, .07), 'f': (-.5, -.85, .1), 'u': (.7, -.2, .6), 'g': (1, -.2, .1)}, 'p': _pg, 'm': m}
ex('etirement_ischios', _ei((-2, 2, 4, 2, 2), {'pos': (-.05, -.38, .27), 'c': (.6, .2, -.8), 't': (-1, 0, .3), 'd': (0, -1, -.2)}), {**_ei((26, 48, 60, 50, 42), {'pos': (0, -.70, .24), 'c': (1, .1, 0), 't': (-.6, 0, 1), 'd': (0, -1, 0)}), 'mL': {'pos': (.14, -.70, .22), 'c': (1, .1, 0), 't': (-.6, 0, 1), 'd': (-.2, -1, 0)}, 'mR': {'pos': (-.03, -.70, .22), 'c': (1, .1, 0), 't': (-.6, 0, 1), 'd': (-.2, -1, 0)}}, az=58, el=14, poing=False, pas=110, mode='tenue', n=12)
_pc_ = lambda tw: {**debout(.88, m=bras()), 'tw': tw, 'mL': {'pos': (.545, -.03, 1.62), 'c': (1, .1, -1), 't': (0, -.2, 1) if 0 else (0, .3, 0) if 0 else (0, 1, .1), 'd': (.05, 0, 1)}}
_pc_ = lambda tw, x: {**debout(.88, x=x, m=bras()), 'tw': tw, 'pL': pied(.13, -.16, 0), 'pR': pied(.13, .12, 14), 'mL': {'pos': (.46, .05, 1.62), 'c': (1, .2, -1), 't': (0, .7, 0) if 0 else (-.1, 1, 0), 'd': (0, 0, 1)}}
ex('etirement_pectoraux', _pc_(0, 0), _pc_((-22, -34, -42, -44, -46), 0.0), az=24, el=6, poing=False, pas=110, mode='tenue', n=12, objs=lambda g: [B((.54, .06, .98), (.07, .16, 1.96), 'mur', None, .01)])
_pe = lambda hip, tr, m: {'hip': hip, 'tr': tr, 'p': {'pos': (.09, .22, .07), 'g': (0, -1, .2), **PLAT}, 'm': m}
ex('posture_enfant', _pe((0, .20, .20), (4, 2, 0, 0, 0), {'pos': (.12, -.10, .27), 'c': (.6, 1, 0), 't': (-1, 0, 0), 'd': (-.1, -1, -.1)}), _pe((0, .20, .21), (76, 100, 108, 106, 104), {'pos': (.17, -.74, .045), 'c': (1, .2, .3), 't': (-1, 0, 0), 'd': (0, -1, 0)}), az=64, el=14, poing=False, pas=110, mode='tenue', n=12)
_eb = lambda y, z, tr: {'hip': (0, y, z), 'tr': tr, 'p': {'pos': (.10, .62, .07), 'g': (0, -.8, -1), **PLAT}, 'm': {'pos': (.17, -.24, .045), 'c': (.4, 1, .1), 't': (1, 0, 0), 'd': (.1, 1, 0)}}
ex('etirement_avant_bras', _eb(.22, .50, (84, 88, 88, 80, 74)), _eb(.40, .43, (66, 74, 74, 62, 52)), az=60, el=12, poing=False, pas=110, mode='tenue', n=12)
def _ro(a):
    c, s_ = math.cos(a), math.sin(a)
    return {**debout(.875, x=.03 * c, y=.03 * s_, m={'pos': (.30 + .0 * c, -.36 * c, .36 * s_), 'rel': 1, 'c': (1, .3, -.5), 't': (0, -.6, .6)}), 'bd': (4 * c, 0, -3 * c, 4 * s_, 8 * s_), 'tr': (3 * s_, 0, 0, 4 * c, 7 * c)}
ex('rotations', *[_ro(i * math.pi / 4) for i in range(9)], mode='boucle', n=20, lin=1, az=22, poing=False, pas=85)
_iw = [debout(.88, m=bras()), {'hip': (0, .12, .84), 'tr': (100, 128, 140, 150, 155), 'p': pied(.11, 0, 4), 'm': {'pos': (.15, -.24, .04), 'c': (.6, 1, .2), 't': (-1, 0, 0), 'd': (0, -1, 0)}},
       {'hip': (0, -.10, .72), 'tr': (112, 124, 128, 130, 130), 'p': {'pos': (.11, 0, .13), 'f': (0, -.75, -.7), 'u': (0, -.7, .75)}, 'm': {'pos': (.17, -.74, .04), 'c': (.6, 1, .2), 't': (-1, 0, 0), 'd': (0, -1, 0)}},
       {**planche_(.555, y_ch=.02, m={'pos': (.20, -1.215, .035), 'c': (.75, 1, .1), 't': (-1, 0, 0), 'd': (0, -1, 0)})}]
ex('inchworm', *_iw, n=22, az=64, el=9, poing=False, pas=95)

# ---------- côté ----------
def _pl(hz, bd, mR, bas=None):
    e = math.radians(90 - bd)
    ax = V(-.80 * math.cos(e), 0, hz - .80 * math.sin(e))
    j = lambda dz, sg: {'pos': (sg * ax[0], 0, max(.055, ax[2] + dz)), 'f': (0, -1, .1), 'u': (sg * .95, .1, .3), 'g': (0, -1, 0)}
    return {'hip': (0, 0, hz), 'bd': (bd, bd, bd, bd - 8, bd - 14), 'pL': j(-.05, 1), 'pR': j(.05, -1), 'p': _pg, 'm': mR, 'mR': mR,
            'mL': {'pos': (.475 * math.cos(e) + .02 + .2 * math.sin(e) * 0, -.25, .05), 'c': (0, .3, -1), 't': (0, 0, 1), 'd': (-.1, -1, 0)}}
_hr = {'pos': (.03, -.05, .50), 'rel': 1, 'c': (-.4, 1, 0), 't': (0, -1, 0)}
ex('planche_laterale', _pl(.20, 82, _hr), _pl(.36, 73, _hr), az=14, el=9, poingL=True, poing=False, mode='tenue', n=12)
def _cph(hz, bd):
    q = _pl(hz, bd, _hr)
    q['pR'] = {'pos': (.76, 0, .50), 'f': (0, -1, .1), 'u': (-.95, .1, .3), 'g': (0, -1, 0)}
    q['pL'] = {'pos': (-.74, -.02, .12 if hz < .3 else .27), 'f': (0, -1, .1), 'u': (.95, .1, .3), 'g': (0, -1, 0)}
    return q
ex('copenhague', _cph(.20, 82), _cph(.42, 88), az=14, el=9, poingL=True, poing=False, mode='tenue', n=12, objs=lambda g: chaise(-.84, .02, .43, 90, 0))

# ---------- à genoux ----------
_kn = {'pos': (.10, .42, .07), 'g': (0, -1, -.4), **PLAT}
ex('nordic', {'hip': (0, .03, .49), 'tr': (2, 2, 2, 0, 0), 'p': _kn, 'm': {'pos': (.10, -.28, -.14), 'rel': 1, 'c': (.5, .4, -1), 't': (-1, 0, .3), 'd': (0, -.5, 1)}},
   {'hip': (0, -.30, .36), 'tr': (50, 52, 54, 46, 40), 'p': _kn, 'm': {'pos': (.08, -.30, -.18), 'rel': 1, 'c': (.5, .4, -1), 't': (-1, 0, .3), 'd': (0, -.8, .7)}}, az=68, el=9, poing=False, pas=120,
   objs=lambda g: [C((-.32, .46, .135), (.32, .46, .135), .035, 'assise')] + [B((s * .30, .46, .07), (.05, .2, .14), 'cadre', None, .01) for s in (-1, 1)] + [B((0, .22, .012), (.62, .75, .024), 'tapis', None, .01)])
_ra = lambda w: (lambda g: disque(w(g), (1, 0, 0), .085, .045, 'gomme'))
_roue = lambda g: [C(g.L, g.R, .013, 'acier'), disque(mil(g), (1, 0, 0), .095, .05, 'assise'), disque(mil(g), (1, 0, 0), .06, .06, 'gomme')]
ex('roue_abdos', {'hip': (0, .12, .50), 'tr': (50, 74, 88, 84, 80), 'p': _kn, 'm': pw(.11, -.24, .095, c=(.5, 1, .2))}, {'hip': (0, -.20, .33), 'tr': (68, 78, 84, 80, 74), 'p': _kn, 'm': pw(.11, -1.12, .095, c=(1, 0, .4))}, az=64, el=10, objs=_roue)

# ---------- élastique, poulie ----------
def cable(g, y, h, x=0, deux=False, m='gomme', H=2.05, cote=0, bout=None):
    o = poulie(y, h, x, H, cote)
    p0 = V(x, y + (.05 if not cote else 0), h)
    for q in ([g.L, g.R] if deux else [bout if bout is not None else mil(g)]):
        o.append(C(p0, q, .007, m))
    return o


poignee = lambda g: [C(g.L + unit(g.L - g.R) * .06, g.R + unit(g.R - g.L) * .06, .013, 'acier')]
def corde_(g, k=.05):
    """corde à deux brins : les brins partent du milieu et passent dans les mains"""
    m = mil(g)
    return m


def brins(g, n):
    o = [S(n, .022, 'fonte')]
    for q, x in ((g.L, g.xL), (g.R, g.xR)):
        u = x if (n - q) @ x > 0 else -x
        o += [C(n, q + u * .05, .012, 'corde'), C(q + u * .05, q - u * .06, .012, 'corde'), S(q - u * .07, .022, 'gomme')]
    return o


_fp = lambda k: debout(.86, .10, (-4, -5, -5, 0, 0), p={'pos': (.14, .04, .085), 'ouv': 10}, m=k)
_fa, _fb = _fp({'prise': (-.12, -.55, .10), 'rel': 1, 't': (-.2, -.2, 1), 'c': (.6, 0, -1)}), _fp({'prise': (.10, -.15, .16), 'rel': 1, 't': (-.9, -.35, .3), 'd': (-.3, -.3, 1), 'c': (1, .35, .15)})
def _elo(g):
    p0 = V(0, -1.05, 1.52)
    return [C((0, -1.10, .0), (0, -1.10, 1.9), .03, 'cadre'), B((0, -1.10, .02), (.5, .4, .04), 'cadre', None, .012), S(p0, .03, 'jaune'), C(p0, g.L, .012, 'jaune'), C(p0, g.R, .012, 'jaune'), C(g.L - g.xL * .06, g.L + g.xL * .06, .013, 'jaune'), C(g.R - g.xR * .06, g.R + g.xR * .06, .013, 'jaune')]
ex('face_pull', _fa, _fb, az=52, objs=_elo)
def _fpp(g):
    n = mil(g) + V(0, -.16, .01)
    return cable(g, -1.05, 1.50, bout=n) + brins(g, n)
ex('face_pull_poulie', _fa, _fb, az=52, objs=_fpp)
_pal = lambda y: debout(.86, 0, 2, p=pied(.16, ouv=8), m={'prise': (-.175, y, -.10), 'rel': 1, 't': (-.2, -.2, 1), 'c': (.7, .1, -1)})
def _pao(g):
    p0 = V(1.05, 0, 1.22)
    return [C((1.10, 0, .0), (1.10, 0, 1.8), .03, 'cadre'), B((1.10, 0, .02), (.4, .5, .04), 'cadre', None, .012), S(p0, .03, 'jaune'), C(p0, mil(g), .012, 'jaune'), C(mil(g) - UP * .07, mil(g) + UP * .07, .014, 'jaune')]
ex('pallof', _pal(-.19), _pal(-.57), az=-22, objs=_pao)
_curl = lambda a: debout(.875, .02, 0, p=pied(.13, ouv=8), m={'prise': a[0], 'rel': 1, 't': (1, 0, 0), 'c': (.05, .6, -1)})
ex('curl_poulie', _curl([(-.02, -.12, -.565)]), _curl([(-.02, -.27, -.06)]), az=48, objs=lambda g: cable(g, -.85, .12) + poignee(g) + [])
def _tpo(g):
    n = mil(g) + V(0, -.02, .15)
    return cable(g, -.62, 1.98, bout=n, H=2.10) + brins(g, n)
_tri = lambda z, y, x: debout(.865, .06, (10, 12, 12, 8, 6), p=pied(.13, ouv=8), m={'prise': (x, y, z), 'rel': 1, 't': (-.3, -.2, 1), 'c': (.1, 1, -.5)})
ex('triceps_poulie', _tri(-.20, -.31, -.13), _tri(-.565, -.12, -.02), az=52, objs=_tpo)
_plv = lambda y, z, tr: debout(.85, .22, tr, p=pied(.14, .14, 8), m={'prise': (.02, y, z), 'rel': 1, 't': (-1, 0, 0), 'c': (1, .3, -.2)})
ex('pullover_poulie', _plv(-.46, .35, (24, 28, 28, 14, 6)), _plv(-.13, -.555, (12, 14, 14, 8, 4)), az=56, objs=lambda g: cable(g, -.85, 2.0, H=2.10) + [C(g.L + V(.12, 0, 0), g.R - V(.12, 0, 0), .014, 'acier')])
_ecp = lambda k: {'hip': (0, .0, .85), 'tr': (12, 14, 14, 10, 8), 'pL': pied(.12, -.28, 4), 'pR': {'pos': (.12, .28, .13), 'f': (0, -.82, -.57), 'u': (0, -.57, .82)}, 'p': pied(), 'm': k}
def _eco(g):
    o = []
    for s, q in ((1, g.L), (-1, g.R)):
        o += poulie(.34, 1.72, s * 1.0, 1.95, 1) + [C((s * 1.0, .34, 1.72), q, .007, 'gomme'), C(q - UP * 0 - (g.xL if s > 0 else g.xR) * .055, q + (g.xL if s > 0 else g.xR) * .055, .013, 'acier')]
    return o
ex('ecarte_poulie', _ecp({'prise': (.50, -.06, .03), 'rel': 1, 't': (0, -.2, 1), 'c': (.2, .8, -.6)}), _ecp({'prise': (-.15, -.50, -.20), 'rel': 1, 't': (0, -.4, 1), 'c': (1, .2, -.5)}), az=20, el=7, objs=_eco)
_wd = lambda s, z, x: {**debout(.80, 0, (10, 12, 12, 6, 2), p=pied(.24, ouv=14), m=bras()), 'tw': (s * 8, s * 24, s * 42, s * 40, s * 34), 'mL': {'prise': (x, -.44, z), 't': (-.2, -.3, 1), 'c': (.5, 0, -1)}, 'mR': {'prise': (-x + .01, -.44, z - .075), 't': (-.2, -.3, 1), 'c': (.5, 0, -1)}}
ex('woodchop', _wd(1, 1.50, .36), _wd(-1, .72, -.34), az=-18, objs=lambda g: cable(g, 0, 1.85, 1.10, cote=1) + [C(g.R - g.xR * .07, g.L + g.xL * .07, .014, 'acier')])
def _cro(g):
    n = g.tete + g.buste(0, .02, .0) * 0 + V(0, .0, .20) if 0 else mil(g) + V(0, -.02, .17)
    return cable(g, -.62, 1.98, bout=n, H=2.10) + brins(g, n)
_crk = lambda hip, tr: {'hip': hip, 'tr': tr, 'p': _kn, 'm': {'prise': (-.09, -.15, .21), 'rel': 'buste', 'crel': 1, 'trel': 1, 't': (-.1, 0, 1), 'c': (.4, -.6, -1)}}
ex('crunch_poulie', _crk((0, .10, .49), (18, 16, 14, 14, 12)), _crk((0, .14, .47), (30, 62, 92, 104, 108)), az=60, el=8, objs=_cro)

# ---------- machines assises ----------
def siege(y=.0, z=.45, dos_=0, h=.75, w=.42, prof=.44):
    """assise sous le bassin placé en (y, z + .11) ; dossier incliné de dos_ degrés vers l'arrière"""
    R = rot(X, -dos_)
    yb = y + .175
    return [B((0, y - .06, z - .04), (w, prof, .08), 'assise', None, .03), B(V(0, yb, z + .02) + R @ V(0, .035, h / 2), (w * .9, .075, h), 'assise', R, .03),
            B((0, y + .02, (z - .08) / 2), (.09, .12, z - .08), 'cadre', None, .012), B((0, y + .10, .025), (.62, .80, .05), 'cadre', None, .015),
            C((0, y + .30, .04), V(0, yb, z) + R @ V(0, .09, h * .7), .03, 'cadre')]


def bati(y, H=1.75):
    """bâti à charges derrière la machine"""
    return [C((s * .17, y, 0), (s * .17, y, H), .024, 'cadre') for s in (-1, 1)] + [B((0, y, H), (.42, .12, .06), 'cadre', None, .015)] + [B((0, y, .13 + i * .056), (.25, .12, .05), 'fonte', None, .008) for i in range(8)]


ZS = .57
_as = lambda m, p=None, tr=0, **k: {'hip': (0, 0, ZS), 'tr': cinq(tr), 'p': p or pied(.15, -.44, 8, g=(0, -.5, 1)), 'm': m, **k}
_pg_ = {'prise': (.13, -.10, -.36), 'rel': 1, 't': (0, -1, 0), 'c': (.4, 1, 0)}       # mains sur les poignées du siège
pgs = lambda: [C((s * .33, -.19, .685), (s * .33, .02, .685), .015, 'acier') for s in (-1, 1)] + [C((s * .33, .02, .685), (s * .20, .02, .43), .015, 'cadre') for s in (-1, 1)]
def bras_m(g, haut=1.32, y=.42):
    o = []
    for s, q in ((1, g.L), (-1, g.R)):
        x = g.xL if s > 0 else g.xR
        a = q + (V(s, 0, 0)) * .10
        o += [C(q - V(s, 0, 0) * .06, a, .015, 'acier'), C(a, (s * .36, y, haut), .02, 'cadre')]
    return o
ex('chest_press', _as({'prise': (.10, -.13, -.10), 'rel': 1, 't': (-1, 0, 0), 'c': (.8, 1, -.3)}), _as({'prise': (.04, -.575, -.09), 'rel': 1, 't': (-1, 0, 0), 'c': (1, .3, -.4)}), az=48, objs=lambda g: siege() + bati(.50) + bras_m(g, 1.45, .46))
ex('shoulder_press_machine', _as(_dm(.12, .05, -.04)), _as(_dm(.06, .595, .02)), az=36, objs=lambda g: siege() + bati(.50) + bras_m(g, 1.10, .46))
def _pdo(g):
    o = siege() + bati(.50)
    for s, q, e in ((1, g.L, g.eL), (-1, g.R, g.eR)):
        o += [C(q - UP * .10, q + UP * .10, .016, 'acier'), C(q + UP * .10, (s * .22, .30, 1.78), .02, 'cadre'), C((s * .22, .30, 1.78), (s * .15, .50, 1.75), .02, 'cadre')]
    return o
ex('pec_deck', _as({'prise': (.44, -.10, -.02), 'rel': 1, 't': (0, 0, 1), 'c': (.4, 1, -.5)}), _as({'prise': (-.16, -.47, -.02), 'rel': 1, 't': (0, 0, 1), 'c': (1, .2, -.4)}), az=26, objs=_pdo)
_leg = lambda f_, u_, p_: {'pos': p_, 'f': f_, 'u': u_, 'g': (0, -.3, 1)}
def _boud(g, dessus=1):
    m = (g.aL + g.aR) / 2
    k = (g.kL + g.kR) / 2
    b = unit(m - k)
    dr = V(0, b[2], -b[1]) if dessus else -V(0, b[2], -b[1])
    q = m - b * .05 - dr * .10
    return [C(q - V(.24, 0, 0), q + V(.24, 0, 0), .048, 'gomme'), C(q + V(.27, 0, 0), V(.27, k[1], k[2] - .02), .02, 'cadre'), disque(V(.28, k[1], k[2] - .02), (1, 0, 0), .06, .04, 'fonte')]
ex('leg_extension', _as(_pg_, _leg((0, -.9, -.1), (0, -.1, .9), (.12, -.38, .175)), tr=(-6, -6, -6, 0, 0)), _as(_pg_, _leg((0, -.35, .95), (0, .95, .35), (.12, -.81, .60)), tr=(-6, -6, -6, 0, 0)), az=60, objs=lambda g: siege(prof=.52, dos_=6) + pgs() + bati(.55) + _boud(g, 0))
ex('leg_curl_assis', _as(_pg_, _leg((0, -.35, .95), (0, .95, .35), (.12, -.80, .52)), tr=(-6, -6, -6, 0, 0)), _as(_pg_, _leg((0, -.8, -.5), (0, -.5, .8), (.12, -.24, .20)), tr=(-6, -6, -6, 0, 0)), az=60,
   objs=lambda g: siege(prof=.52, dos_=6) + pgs() + bati(.55) + _boud(g, 1) + [C((-.26, -.30, .725), (.26, -.30, .725), .045, 'gomme'), C((.29, -.30, .725), (.29, -.12, .45), .018, 'cadre')])
def _addo(ext):
    def f(g):
        o = siege(prof=.40, dos_=6) + pgs() + bati(.55)
        for s, k in ((1, g.kL), (-1, g.kR)):
            q = k + V(s * (.105 if ext else -.105), .05, .0)
            o += [B(q, (.05, .20, .16), 'gomme', None, .02), C(q - UP * .06, (s * .16, -.10, .36), .02, 'cadre')]
        return o
    return f
_ax = lambda x, g_: _as(_pg_, {'pos': (x, -.42, .15), 'ouv': g_ * 25, 'g': (g_, -.6, .75)}, tr=(-6, -6, -6, 0, 0))
ex('adducteurs_machine', _ax(.42, 1.15), _ax(.15, .08), az=18, el=11, objs=_addo(0))
ex('abducteurs_machine', _ax(.13, .05), _ax(.42, 1.15), az=18, el=11, objs=_addo(1))
_tva = _as({'prise': (.20, -.06, .56), 'rel': 1, 't': (-1, 0, 0), 'c': (1, -.1, -1)}, tr=(-2, -4, -4, -4, -4))
_tvb = _as({'prise': (.24, -.19, -.03), 'rel': 1, 't': (-1, 0, 0), 'd': (0, -.1, 1), 'c': (.7, .5, -1)}, tr=(-8, -14, -16, -12, -10))
def _tvo(g):
    m = mil(g)
    return [B((0, .02, ZS - .15), (.40, .40, .08), 'assise', None, .03), B((0, .02, .2), (.09, .12, .36), 'cadre', None, .012), B((0, -.25, .025), (.60, 1.1, .05), 'cadre', None, .015),
            C((-.24, -.24, .735), (.24, -.24, .735), .05, 'gomme'), C((0, -.30, .72), (0, -.72, .60), .02, 'cadre')] + poulie(-.75, 2.05, 0, 2.10) + [C((0, -.75, 2.12), (0, -.12, 2.12), .03, 'cadre'), C((0, -.13, 2.10), m, .007, 'gomme'),
            C(g.L + V(.14, 0, 0), g.R - V(.14, 0, 0), .015, 'acier')]
ex('tirage_vertical', _tva, _tvb, az=136, el=8, objs=_tvo)
_th = lambda k, tr: {'hip': (0, .16, .42), 'tr': tr, 'p': {'pos': (.13, -.55, .34), 'f': (0, -.45, .9), 'u': (0, .9, .45), 'g': (0, -.2, 1)}, 'm': k}
ex('tirage_horizontal', _th({'prise': (-.14, -.50, -.20), 'rel': 1, 't': (0, -.1, 1), 'c': (.5, .3, -1)}, (12, 16, 18, 8, 2)), _th({'prise': (-.14, -.18, -.33), 'rel': 1, 't': (0, -.1, 1), 'c': (.25, 1, -.2)}, (-4, -4, -4, -2, 0)), az=60,
   objs=lambda g: [B((0, .12, .265), (.34, .62, .08), 'assise', None, .03), B((0, .25, .11), (.08, .1, .22), 'cadre', None, .01), B((0, -.25, .025), (.45, 1.5, .05), 'cadre', None, .015), B((0, -.775, .39), (.46, .04, .34), 'cadre', rot(X, -26), .012)] + poulie(-.98, .52, 0, 1.35) + [C((0, -.93, .52), mil(g) + V(0, -.06, 0), .007, 'gomme'), C(g.L - g.xL * .055, g.L + g.xL * .055, .014, 'acier'), C(g.R - g.xR * .055, g.R + g.xR * .055, .014, 'acier'), C(g.L, mil(g) + V(0, -.06, 0), .012, 'acier'), C(g.R, mil(g) + V(0, -.06, 0), .012, 'acier')])
# presse à cuisses : dossier couché, plateau incliné
def _prs(ex_):
    a = math.radians(42)
    u = V(0, -math.cos(a), math.sin(a))
    c = V(0, .02, .40) + u * ex_
    f = V(0, .30 * 0 - .0, 0) + unit(V(0, math.sin(a), math.cos(a)))
    return {'hip': (0, .02, .40), 'tr': (-50, -48, -46, -36, -28), 'p': {'pos': (.16, *(c[1:])), 'f': tuple(f), 'u': tuple(-u), 'g': (.25, .4, 1)}, 'm': {'prise': (.12, -.24, -.36), 'rel': 1, 't': (0, -1, 0), 'c': (.5, 1, 0)}}
def _pro(g):
    a = math.radians(42)
    u = V(0, -math.cos(a), math.sin(a))
    n = V(0, math.sin(a), math.cos(a))
    c = (g.aL + g.aR) / 2 + u * .115 + n * .05
    c[0] = 0
    R = np.stack([X, n, u * -1], 1)
    R = np.stack([X, n, np.cross(X, n)], 1)
    o = [B(c, (.62, .48, .04), 'cadre', R, .012), B(V(0, .26, .42) , (.46, .09, .78), 'assise', rot(X, -48), .03), B(V(0, -.05, .245), (.44, .36, .08), 'assise', rot(X, 14), .03)]
    o += [C(V(s * .36, .38, .06), V(s * .36, .38, .06) + u * 1.75, .025, 'cadre') for s in (-1, 1)]
    for s in (-1, 1):
        q = c + u * .06 - n * .10
        o += [C(c + V(s * .30, 0, 0) + u * .0, V(s * .36, c[1], c[2]) - n * .18, .02, 'cadre'), disque(V(s * .46, q[1], q[2]), X, .19, .06, 'gomme'), disque(V(s * .50, q[1], q[2]), X, .13, .05, 'rouge')]
    o += [B((0, .30, .025), (.80, .55, .05), 'cadre', None, .015), B((0, -.95, .025), (.80, .12, .05), 'cadre', None, .015), C((.36, -.92, .04), (.36, -.92, 1.2), .025, 'cadre'), C((-.36, -.92, .04), (-.36, -.92, 1.2), .025, 'cadre'),
          C((-.38, .24, .20), (.38, .24, .20), .02, 'cadre')]
    return o
ex('presse_cuisses', _prs(.40), _prs(.79), az=66, el=10, objs=_pro)
# hack squat : dossier incliné qui coulisse, pieds sur un plateau
def _hk(t):
    a = math.radians(24)
    u = V(0, math.sin(a), math.cos(a))
    h = V(0, .10, .30) + u * t
    return {'hip': tuple(h), 'tr': (-24,) * 3 + (-14, -8), 'p': {'pos': (.15, -.30, .19), 'f': (0, -.94, .34), 'u': (0, .34, .94), 'g': (.25, -1, .2)}, 'm': {'prise': (.055, -.19, .09), 'rel': 'buste', 'crel': 1, 'trel': 1, 't': (-1, 0, 0), 'd': (0, .1, 1), 'c': (.5, .1, -1)}}
def _hko(g):
    a = math.radians(24)
    u = V(0, math.sin(a), math.cos(a))
    n = V(0, math.cos(a), -math.sin(a))
    R = np.stack([X, n, u], 1)
    b = g.hip + u * .30 + n * .19
    o = [B(b, (.42, .08, .86), 'assise', R, .03), B(V(0, -.33, .075), (.66, .52, .05), 'cadre', rot(X, -20), .012), B((0, .1, .025), (.86, 1.0, .05), 'cadre', None, .015)]
    for s in (-1, 1):
        o += [C(V(s * .38, .16, .05), V(s * .38, .16, .05) + u * 1.85, .025, 'cadre'), C(b + X * s * .2 + n * .03, b + X * s * .38 + n * .05, .02, 'cadre'),
              B(g.buste(s * .125, -.05, .235), (.09, .24, .06), 'gomme', R, .025), disque(b + X * s * .47 - u * .1, X, .18, .06, 'gomme'), disque(b + X * s * .51 - u * .1, X, .12, .05, 'rouge')]
    return o
ex('hack_squat', _hk(.46), _hk(.09), az=60, el=8, objs=_hko)

# ---------- autres machines ----------
_la = lambda f_, u_, p_: {'hip': (0, 0, .60), 'tr': (90, 88, 86, 74, 66), 'p': {'pos': p_, 'f': f_, 'u': u_, 'g': (0, .1, -1)}, 'm': {'prise': (.17, -.52, .33), 't': (-1, 0, 0) if 0 else (0, -1, 0), 'c': (1, .2, .1)}}
def _lao(g):
    m, k = (g.aL + g.aR) / 2, (g.kL + g.kR) / 2
    b = unit(m - k)
    n = V(0, -b[2], b[1])
    n = n if n[2] > 0 or b[2] > .3 else -n
    n = V(0, -b[2], b[1])
    q = m - b * .06 + n * .095
    return banc(-.80, .30, .49, w=.40) + bati(-1.05, 1.3) + [C(q - X * .24, q + X * .24, .05, 'gomme'), C(q + X * .27, V(.27, .40, .55), .02, 'cadre'), disque(V(.28, .40, .55), X, .06, .04, 'fonte'), C(V(.28, .40, .55), V(.10, .24, .45), .02, 'cadre')] + [C((s * .17, -.60, .33), (s * .17, -.44, .33), .015, 'acier') for s in (-1, 1)]
ex('leg_curl_allonge', _la((0, .9, -.3), (0, -.3, -.9), (.11, .80, .62)), _la((0, -.3, .9), (0, .95, .3), (.11, .40, .98)), az=60, el=10, objs=_lao)
_mo = lambda h: {**debout(.885 + .20 + h, 0, 0, m=_bq), 'p': {**pointe(.11, 0, .10 + h, 4), 'pos': (.11, 0, .085 + .20 + h)}}
def _mk(h):
    a = h / .15
    c = math.sqrt(1 - a * a)
    y = -.15 * (1 - c)
    return {'hip': (0, y, .885 + .20 + h), 'tr': (0,) * 5, 'p': {'pos': (.11, y, .285 + h), 'f': (.05, -c, -a), 'u': (0, -a, c)}, 'm': {'prise': (.05, -.17, .10), 'rel': 'buste', 'crel': 1, 'trel': 1, 't': (-1, 0, 0), 'd': (0, .1, 1), 'c': (.6, .1, -1)}}
def _mko(g):
    o = [B((0, -.17, .10), (.60, .20, .20), 'cadre', None, .02), B((0, .05, .02), (.80, .9, .04), 'cadre', None, .015)] + bati(-.52, 1.95)
    for s, q in ((1, g.L), (-1, g.R)):
        o += [B(g.buste(s * .135, -.01, .245), (.11, .22, .07), 'gomme', None, .03), C(q + V(s * .10, 0, 0), q - V(s * .06, 0, 0), .015, 'acier'), C(g.buste(s * .15, -.05, .27), (s * .17, -.50, 1.62), .025, 'cadre')]
    return o
ex('mollets_machine', _mk(-.045), _mk(.10), az=64, el=5, objs=_mko)
_dj = {'pos': (.03, .22, -.62), 'rel': 1, 'f': (0, .1, -1), 'u': (0, -1, -.1), 'g': (0, -1, 0)}
_dip = lambda hz, tr, y: {'hip': (0, y, hz), 'tr': cinq(tr), 'p': _dj, 'm': {'prise': (.30, 0, 1.14), 't': (0, -1, 0), 'd': (0, 0, -1), 'c': (.3, 1, .1)}}
_par = lambda L=.62, y0=-.42: (lambda g: [C((s * .30, y0, 1.14), (s * .30, y0 + L + .2, 1.14), .019, 'acier') for s in (-1, 1)] + [C((s * .30, y, .03), (s * .30, y, 1.14), .022, 'cadre') for s in (-1, 1) for y in (y0 + .1, y0 + L + .1)] + [B((s * .30, y0 + .10 + L / 2, .02), (.09, L + .3, .04), 'cadre', None, .012) for s in (-1, 1)])
ex('dips', _dip(1.235, 4, .04), _dip(.94, (16, 20, 22, 12, 6), .12), az=40, el=5, objs=_par())
_tas = lambda hz, y, tr: {'hip': (0, y, hz), 'tr': cinq(tr), 'p': {'pos': (.09, .37, -.44), 'rel': 1, **PLAT, 'g': (0, -1, 0)}, 'm': {'prise': (.27, 0, ZB), 't': (-1, 0, 0), 'd': (0, .05, 1), 'c': (1, -.15, -1)}}
def _tao(g):
    k = (g.kL + g.kR) / 2
    return portique(ZB, w=1.0) + bati(-.42, 2.1) + [B((0, k[1] + .14, k[2] - .13), (.42, .48, .07), 'assise', None, .03), C((0, k[1] - .02, k[2] - .17), (0, -.42, k[2] - .17), .025, 'cadre')]
ex('tractions_assistees', _tas(1.108, .06, -2), _tas(1.60, .16, (-14, -12, -10, -12, -16)), az=40, el=3, objs=_tao)
_cr = lambda p_: {'hip': (0, .0, 1.10), 'tr': (0, 0, 0, 0, 2), 'p': p_, 'm': {'prise': (.27, -.32, 1.36), 't': (0, 0, 1), 'd': (0, -1, .05), 'c': (.2, 1, -1)}}
def _cro2(g):
    o = [B((0, .19, 1.33), (.36, .08, .62), 'assise', None, .03)]
    for s in (-1, 1):
        o += [B((s * .27, -.09, 1.235), (.10, .42, .06), 'assise', None, .025), C((s * .27, -.32, 1.22), (s * .27, -.32, 1.44), .016, 'acier'), C((s * .27, .20, .03), (s * .27, .20, 1.70), .025, 'cadre'), B((s * .27, .0, .02), (.09, .9, .04), 'cadre', None, .012), C((s * .27, .20, 1.19), (s * .27, -.30, 1.19), .02, 'cadre')]
    return o + [C((-.27, .22, 1.30), (.27, .22, 1.30), .022, 'cadre')]
ex('chaise_romaine', _cr({'pos': (.03, .02, -.80), 'rel': 1, 'f': (0, -.4, -1), 'u': (0, -1, .4), 'g': (0, -1, .2)}), _cr({'pos': (.03, -.43, -.27), 'rel': 1, 'f': (0, -.7, -.7), 'u': (0, -.7, .7), 'g': (0, -1, 1)}), az=48, el=5, objs=_cro2)
_el2 = lambda tr: {'hip': (0, 0, .88), 'tr': tr, 'p': {'pos': (.12, .57, .33), 'f': (0, -.72, -.70), 'u': (0, -.70, .72), 'g': (0, -1, -.6)}, 'm': {'pos': (-.13, -.17, -.06), 'rel': 'buste', 'crel': 1, 'trel': 1, 'c': (1, .1, -.7), 't': (0, 0, 1), 'd': (-.9, -.1, .5)}}
def _elo2(g):
    return [B((s * .11, -.075, .77), (.17, .20, .12), 'assise', rot(X, 40), .04) for s in (-1, 1)] + [C((-.24, .60, .47), (.24, .60, .47), .05, 'gomme'), C((0, .62, .44), (0, .62, .24), .02, 'cadre'), C((0, -.02, .72), (0, .62, .20), .03, 'cadre'), B((0, .50, .235), (.44, .30, .03), 'cadre', rot(X, 44) if 0 else rot(X, 40), .01),
            C((0, -.03, .70), (0, -.30, .04), .028, 'cadre'), C((0, .62, .22), (0, .72, .04), .028, 'cadre'), B((0, -.30, .02), (.6, .08, .04), 'cadre', None, .012), B((0, .72, .02), (.6, .08, .04), 'cadre', None, .012), C((0, -.30, .04), (0, .72, .04), .022, 'cadre')]
ex('extensions_lombaires', _el2((62, 92, 118, 116, 112)), _el2((48, 48, 48, 42, 38)), az=66, el=8, poing=False, objs=_elo2)
_ass = lambda m, tr=0: {'hip': (0, 0, .56), 'tr': cinq(tr), 'p': pied(.12, -.42, 4, g=(0, -.5, 1)), 'm': m}
_tab = lambda g: [B((0, .02, .41), (.46, .34, .07), 'assise', None, .025)] + [B((s * .18, .02, .19), (.05, .28, .38), 'cadre', None, .01) for s in (-1, 1)]
_wr = lambda dz, dy, d_: _ass({'prise': (.115, -.55 + dy, .665 + dz), 't': (1, 0, 0), 'd': d_, 'c': (.3, 1, .3)}, (30, 38, 40, 30, 24))
ex('curl_poignets', _wr(-.045, -.0, (0, -.75, -.75)), _wr(.075, .02, (0, -.45, 1)), az=46, el=10, objs=lambda g: _tab(g) + deux_halteres(g))
ex('pince_disques', debout(m=ph(.10, 0, -.583)), debout(.888, m=ph(.10, 0, -.578)), mode='tenue', n=6, az=40, objs=lambda g: sum([[disque(q + V(s * .014, 0, -.13), X, .15, .024, 'fonte'), disque(q + V(s * -.014, 0, -.13), X, .15, .024, 'rouge')] for s, q in ((1, g.L), (-1, g.R))], []))

# ---------- cardio ----------
def _rm(y, tr, m):
    return {'hip': (0, y, .42), 'tr': tr, 'p': {'pos': (.12, -.55, .27), 'f': (0, -.62, .8), 'u': (0, .8, .62), 'g': (0, -.3, 1)}, 'm': m}
_rmh = lambda y, z, c: {'prise': (.13, y, z), 't': (-1, 0, 0), 'c': c}
def _rmo(g):
    m = mil(g)
    return [B((0, .05, .22), (.10, 1.9, .06), 'cadre', None, .02), B(g.hip + V(0, .01, -.135), (.32, .26, .05), 'assise', None, .02), B(g.hip + V(0, .01, -.165), (.12, .2, .04), 'gomme', None, .01), disque((0, -1.02, .42), X, .27, .14, 'gomme'), disque((0, -1.02, .42), X, .15, .15, 'cadre'),
            C((-.24, 1.0, .02), (.24, 1.0, .02), .022, 'cadre'), C((0, .97, .22), (0, 1.0, .02), .025, 'cadre'), C((-.26, -.98, .02), (.26, -.98, .02), .022, 'cadre'), C((0, -.86, .45), m, .007, 'gomme'), C(g.L + V(.08, 0, 0), g.R - V(.08, 0, 0), .015, 'acier'),
            B((.12, -.645, .30), (.13, .03, .30), 'cadre', rot(X, -36), .01), B((-.12, -.645, .30), (.13, .03, .30), 'cadre', rot(X, -36), .01)]
ex('rameur', _rm(-.17, (22, 26, 28, 14, 8), _rmh(-.80, .64, (.5, .4, -1))), _rm(.20, (12, 14, 14, 8, 4), _rmh(-.36, .68, (.5, .4, -1))), _rm(.22, (-18, -20, -22, -14, -8), _rmh(.12, .74, (.7, .8, -.4))), temps=[0, .55, 1], n=16, az=66, el=9, objs=_rmo, pas=62)
def _vl_(t):
    a = 2 * math.pi * t
    q = lambda b: {'pos': (.12, -.32 - .16 * math.sin(b), .40 + .16 * math.cos(b)), 'ouv': 0, 'f': (0, -1, -.25 - .2 * math.sin(b)), 'u': (0, -.2, 1), 'g': (0, -1, .5)}
    h = lambda s: {'prise': (.22, -.52 + s * .15 * math.sin(a), 1.28 - .02 * s * math.sin(a)), 't': (-.8, 0, .5), 'c': (.6, .3, -1)}
    return {'hip': (0, .06, .98), 'tr': (14, 18, 20, 10, 4), 'pL': q(a), 'pR': q(a + math.pi), 'p': q(a), 'mL': h(1), 'mR': h(-1), 'm': h(1)}
def _vlo(g):
    c = V(0, -.32, .335)
    o = [disque((0, -.72, .44), X, .33, .08, 'gomme'), disque((0, -.72, .44), X, .27, .09, 'cadre'), disque((0, -.72, .44), X, .06, .11, 'fonte'), B((0, .05, .86), (.24, .27, .06), 'assise', None, .025), C((0, .05, .84), (0, .02, .30), .028, 'cadre'), C((0, .25, .06), (0, -.32, .34), .035, 'cadre'),
         C((0, -.32, .34), (0, -.72, .44), .035, 'cadre'), C((-.27, .27, .04), (.27, .27, .04), .028, 'cadre'), C((-.27, -.92, .04), (.27, -.92, .04), .028, 'cadre'), C((0, -.72, .44), (0, -.92, .05), .03, 'cadre'), disque(c, X, .10, .06, 'fonte')]
    for s, q, an, x in ((1, g.L, g.aL, g.xL), (-1, g.R, g.aR, g.xR)):
        p = V(s * .12, an[1] - .07, an[2] - .095)
        o += [C(q + V(s * .06, 0, 0), q - V(s * .07, 0, 0), .017, 'gomme'), C(q + V(s * .03, 0, 0), (s * .17, -.42, .36), .02, 'cadre'), B(p, (.10, .11, .025), 'gomme', None, .008), C(V(s * .06, *p[1:]), V(s * .06, *c[1:]), .014, 'acier')]
    return o
ex('velo_assault', *[_vl_(i / 12) for i in range(13)], mode='boucle', lin=1, n=16, pas=45, az=66, el=8, objs=_vlo)
def _co(t, amp=.30, h=0.):
    a = 2 * math.pi * t
    def j(b):
        s_, c_ = math.sin(b), math.cos(b)          # c_ > 0 : retour en l'air
        lv = max(0, c_)
        return {'pos': (.09, -amp * s_ * .95 + .06 + .06 * lv, .10 + .30 * lv * (1 if s_ < .4 else .8)), 'f': (0, -1, -.25 - .55 * max(0, -s_)), 'u': (0, -.4, 1), 'g': (0, -1, .15)}
    b_ = lambda s: {'pos': (-.03, -.13 - s * .20 * math.sin(a), -.27 + .05 * abs(math.sin(a))), 'rel': 1, 'c': (.2, 1, -.35), 't': (-.2, 0, 1)}
    return {'hip': (0, 0, .855 + .025 * math.cos(2 * a)), 'tr': (8, 9, 9, 4, 0), 'tw': (6 * math.sin(a), 0, -8 * math.sin(a), 0, 0), 'pL': j(a), 'pR': j(a + math.pi), 'p': pied(), 'mL': b_(-1), 'mR': b_(1), 'm': b_(1)}
def _tpo_(g):
    return [B((0, .02, .045), (.60, 1.55, .09), 'cadre', None, .02), B((0, .02, .092), (.50, 1.50, .02), 'gomme', None, .008)] + [C((s * .29, -.66, .08), (s * .29, -.74, 1.10), .025, 'cadre') for s in (-1, 1)] + [B((0, -.75, 1.14), (.62, .07, .22), 'gomme', rot(X, 20), .02), B((0, -.715, 1.15), (.34, .02, .13), 'vert', rot(X, 20), .006)] + [C((s * .29, -.72, 1.02), (s * .29, -.34, 1.0), .018, 'cadre') for s in (-1, 1)]
def _mont(p, dz):
    q = {**p, 'hip': tuple(V(*p['hip']) + V(0, 0, dz))}
    for k in ('pL', 'pR', 'p'):
        q[k] = {**p[k], 'pos': tuple(V(*p[k]['pos']) + V(0, 0, dz))}
    return q
ex('tapis_fractionne', *[_mont(_co(i / 12, .34), .10) for i in range(13)], mode='boucle', lin=1, n=16, pas=42, az=62, el=7, poingL=True, poingR=True, objs=_tpo_)
def _mg(t):
    a = 2 * math.pi * t
    def j(b):
        k = max(0, math.sin(b)) ** .8
        return {'pos': (.10, -.02 - .26 * k, .10 + .42 * k), 'f': (0, -1, -.15 - .5 * k), 'u': (0, -.3, 1), 'g': (0, -1, .2)}
    b_ = lambda s: {'pos': (-.02, -.16 - s * .17 * math.sin(a), -.24 + .10 * -s * math.sin(a) * -1), 'rel': 1, 'c': (.2, 1, -.35), 't': (-.2, 0, 1)}
    return {'hip': (0, 0, .87 + .02 * abs(math.sin(a))), 'tr': (0, 2, 3, 0, 0), 'pL': j(a), 'pR': j(a + math.pi), 'p': pied(), 'mL': b_(-1), 'mR': b_(1), 'm': b_(1)}
ex('montees_genoux', *[_mg(i / 12) for i in range(13)], mode='boucle', lin=1, n=16, pas=42, az=56, el=7, poing=True)
def _bt(t):
    a = 2 * math.pi * t
    b_ = lambda s: {'prise': (-.02, -.42, -.20 + s * .22 * math.sin(a)), 'rel': 1, 't': (-.3, 0, 1), 'c': (.4, .3, -1)}
    return {**debout(.68, .16, (26, 30, 32, 14, 4), p=pied(.20, .03, 14), m=b_(1)), 'mL': b_(1), 'mR': b_(-1)}
def _bto(g):
    o = [C((-.16, -2.0, .06), (.16, -2.0, .06), .05, 'cadre')]
    a = 2 * math.pi * g.t
    for s, q, sg in ((1, g.L, 1), (-1, g.R, -1)):
        pts = []
        fin = V(s * .10, -1.95, .06)
        for i in range(15):
            u = i / 14
            p = q + (fin - q) * u
            p[2] = max(.022, q[2] * (1 - u) ** 1.7 + .05 * u + sg * .17 * math.sin(a - u * 11) * math.sin(math.pi * min(1, u * 1.0)) * (1 - .6 * u))
            pts.append(p)
        o += ligne(pts, .019, 'fonte')
    return o
ex('battle_ropes', *[_bt(i / 12) for i in range(13)], mode='boucle', lin=1, n=14, pas=42, az=58, el=9, objs=_bto)
def _tr(a, b):
    h = {'prise': (.20, -.62, .90), 't': (0, -.25, 1), 'c': (.4, .3, -1)}
    return {'hip': (0, .10, .70), 'tr': (46, 50, 52, 34, 20), 'pL': a, 'pR': b, 'p': pied(), 'm': h}
_t1, _t2 = {'pos': (.10, .0, .11), 'f': (0, -1, -.2), 'u': (0, -.2, 1)}, {'pos': (.10, .66, .16), 'f': (0, -.55, -.85), 'u': (0, -.85, .55)}
_t3, _t4 = {'pos': (.10, .34, .13), 'f': (0, -.85, -.5), 'u': (0, -.5, .85)}, {'pos': (.10, .30, .26), 'f': (0, -.75, -.65), 'u': (0, -.65, .75)}
ex('traineau', _tr(_t1, _t2), _tr(_t3, _t4), _tr(_t2, _t1), _tr(_t4, _t3), _tr(_t1, _t2), mode='boucle', n=16, pas=55, az=64, el=9,
   objs=lambda g: [B((s * .24, -.92, .045), (.07, .95, .05), 'cadre', None, .015) for s in (-1, 1)] + [B((0, -.92, .10), (.55, .60, .06), 'cadre', None, .015)] + [C((s * .20, -.62, .10), (s * .20, -.62, 1.10), .022, 'acier') for s in (-1, 1)] + [C((0, -.98, .10), (0, -.98, .55), .025, 'acier')] + [disque((0, -.98, .16 + i * .055), UP, .19 - .0 * i, .05, ('gomme', 'rouge')[i % 2]) for i in range(5)])

# ---------- sauts et puissance ----------
_bx = lambda g: [B((0, -.62, .22), (.62, .52, .44), 'bois', None, .02)]
_arr = {'pos': (.12, .16, -.44), 'rel': 1, 'c': (.3, 1, .2), 't': (-.3, -1, 0)}
_avt = {'pos': (.02, -.44, .12), 'rel': 1, 'c': (.6, .2, -1), 't': (-.2, 0, 1)}
_qs = lambda y, z, m, yp=.0, zp=0: debout(z, y, (38, 44, 46, 26, 10), p=pied(.15, yp, 12, z=.085 + zp, genou=14), m=m)
ex('box_jump', debout(.88, .0, 0, p=pied(.15), m=bras()), _qs(.18, .56, _arr), {**debout(1.18, -.22, (14, 14, 12, 6, 4), m=_avt), 'p': {'pos': (.14, -.30, .62), 'f': (0, -1, -.25), 'u': (0, -.25, 1), 'g': (.1, -1, .3)}}, _qs(-.48, .98, _avt, -.62, .44), debout(1.32, -.62, 0, p=pied(.15, -.62, z=.525), m=bras()),
   temps=[0, .28, .52, .72, 1], n=22, az=60, el=7, poing=False, objs=_bx, pas=52)
_poi = lambda h: {'pos': (.13, .0, .20 + h), 'f': (0, -.45, -.9), 'u': (0, -.9, .45)}
ex('squat_saute', debout(.88, .005, p=pied(.15, ouv=14), m=bras()), _qs(.17, .56, _arr), {**debout(1.19, 0, (-2, -2, -2, -4, -4), m={'pos': (.04, -.12, .49), 'rel': 1, 'c': (1, .1, 0), 't': (-.2, -.3, 0) if 0 else (-1, .2, 0)}), 'p': _poi(.18)}, _qs(.14, .62, _avt), temps=[0, .34, .66, 1], n=20, az=50, el=5, poing=False, pas=52, mode='boucle')
EX['squat_saute']['poses'].append(EX['squat_saute']['poses'][0]); EX['squat_saute']['temps'] = [0, .26, .52, .76, 1]
ex('jumping_jacks', debout(.885, 0, 0, p=pied(.07, 0, 8), m={'pos': (.06, -.02, -.51), 'rel': 1, 'c': (.3, .6, 0), 't': (0, -1, 0)}), {**debout(.93, 0, 0, m={'pos': (.42, -.03, .30), 'rel': 1, 'c': (.3, .6, 0), 't': (0, -1, 0)}), 'p': {'pos': (.24, 0, .17), 'f': (.2, -.85, -.5), 'u': (0, -.5, .85)}}, {**debout(.835, 0, 0, m={'pos': (-.10, -.03, .50), 'rel': 1, 'c': (1, .3, 0), 't': (0, -1, 0)}), 'p': pied(.36, 0, 16)}, n=14, az=16, el=5, poing=False, pas=36)
_fs1 = {**debout(.52, 0, 6, m=bras()), 'pL': pied(.10, -.34, 4), 'pR': {**_ar, 'pos': (.10, .38, .19)}, 'mL': {'pos': (.03, .12, -.42), 'rel': 1, 'c': (.3, 1, 0), 't': (-.3, 0, 1)}, 'mR': {'pos': (-.02, -.28, -.18), 'rel': 1, 'c': (.3, .6, -1), 't': (-.3, 0, 1)}}
_fs2 = {**debout(1.08, 0, 2, m={'pos': (.05, -.06, -.40), 'rel': 1, 'c': (.3, 1, 0), 't': (-.3, -1, 0)}), 'p': {'pos': (.10, .02, .34), 'f': (0, -.6, -.8), 'u': (0, -.8, .6), 'g': (0, -1, 0)}}
def _inv(p):
    q = {k: v for k, v in p.items() if k not in ('pL', 'pR', 'mL', 'mR')}
    for k in 'pm':
        q[k + 'L'], q[k + 'R'] = p.get(k + 'R') or p[k], p.get(k + 'L') or p[k]
    for k in ('tw', 'bd'):
        if k in p:
            q[k] = tuple(-x for x in cinq(p[k]))
    q['hip'] = (-p['hip'][0], *p['hip'][1:])
    return q
ex('fentes_sautees', _fs1, _fs2, _inv(_fs1), _fs2, _fs1, mode='boucle', n=20, pas=52, az=60, el=6, poing=True)
_sp = {'hip': (.30, .10, .62), 'tr': (30, 34, 34, 18, 6), 'bd': (4, 0, -4, -4, 0), 'pL': pied(.34, .0, 4, genou=6), 'pR': {'pos': (.02, .42, .22), 'f': (0, -.5, -.85), 'u': (0, -.85, .5), 'g': (.1, -1, -.3)}, 'p': pied(), 'm': bras(), 'mL': {'pos': (.10, .22, -.36), 'rel': 1, 'c': (.3, 1, 0), 't': (-.3, -1, 0)}, 'mR': {'pos': (-.20, -.38, -.12), 'rel': 1, 'c': (.6, .2, -1), 't': (-.3, 0, 1)}}
_sm = {**debout(.90, .04, (14, 16, 16, 8, 2), m={'pos': (.20, -.10, -.38), 'rel': 1, 'c': (.3, 1, 0), 't': (-.3, -1, 0)}), 'pL': {'pos': (.20, .04, .24), 'f': (0, -.75, -.6), 'u': (0, -.6, .75)}, 'pR': {'pos': (.20, .04, .24), 'f': (0, -.75, -.6), 'u': (0, -.6, .75)}}
ex('sauts_patineur', _sp, _sm, _inv(_sp), _sm, _sp, mode='boucle', n=22, pas=62, az=14, el=8, poing=False)
_mb = lambda x: {'pos': x, 'rel': 1, 'c': (1, .1, -.4), 't': (0, -.2, 1)}
def _mbo(g):
    return [S(g.ba, .125, 'rouge'), T(g.ba, (0, 1, 0), .122, .008, 'gomme')]
_md = lambda **k: k
_m1 = debout(.89, 0, (-4, -6, -8, -8, -8), p=pied(.16, ouv=12), m={'pos': (-.075, -.10, .47), 'rel': 1, 'c': (1, .2, 0), 't': (0, 1, .2), 'd': (.05, 0, 1)})
_m2 = debout(.60, .20, (52, 60, 64, 48, 34), p=pied(.18, ouv=16, genou=18), m={'pos': (.125, -.34, .34), 'c': (1, .3, 0), 't': (0, -1, .2), 'd': (0, -.1, -1)})
_m3 = debout(.52, .20, (52, 60, 64, 48, 34), p=pied(.18, ouv=16, genou=18), m={'pos': (.125, -.32, .22), 'c': (1, .3, 0), 't': (0, -1, .2), 'd': (0, -.1, -1)})
def _slm(g):
    q = (g.pL + g.pR) / 2 + (g.yL + g.yR) * .01
    c = q.copy()
    c[2] = max(.125, c[2])
    return [S(c, .125, 'rouge'), T(c, (0, 1, 0), .121, .009, 'gomme'), T(c, (1, 0, 0), .121, .009, 'gomme')]
ex('medball_slam', {**_m1, 'm': {**_m1['m'], 'pos': (-.075, -.10, .47)}}, _m3, az=52, el=6, objs=_slm, poing=False, pas=55)
def _kb(g):
    m = mil(g)
    s = (g.soL + g.soR) / 2
    return kettle(m, X, unit(m - s))
_kbm = lambda y, z: {'prise': (-.15, y, z), 'rel': 1, 't': (-1, 0, 0), 'c': (1, .2, -.6)}
ex('kb_swing', debout(.77, .24, (58, 62, 64, 40, 22), p=pied(.19, .02, 14, genou=14), m=_kbm(.33, -.46)), debout(.885, 0, (-3, -3, -3, 0, 0), p=pied(.19, .02, 14, genou=14), m=_kbm(-.565, -.03)), az=62, el=7, objs=_kb, pas=52)
def _cs(t):
    a = 2 * math.pi * t
    h = max(0, math.sin(a)) * .07
    return {**debout(.875 + h, 0, 0, m={'prise': (.13, -.17 + .015 * math.cos(a), -.40 + .015 * math.sin(a)), 'rel': 1, 't': (1, -.35, .1), 'c': (.2, 1, -.4)}), 'p': {'pos': (.07, 0, .12 + h * 1.2), 'f': (0, -.85, -.35 - h * 5), 'u': (0, -.35, .85)}}
def _cso(g):
    a = 2 * math.pi * g.t - math.pi / 2          # la corde passe sous les pieds quand il est en l'air
    a = 2 * math.pi * (g.t - .25)
    c = V(0, -.10, .98)
    r_ = 1.0
    pts = []
    for i in range(25):
        u = i / 24
        x = .335 * math.cos(math.pi * u) * (1 + .15 * math.sin(math.pi * u))
        q = .96 * math.sin(math.pi * u) ** .55
        hy, hz = math.sin(a), -math.cos(a)
        base_ = g.L * (1 - u) + g.R * u
        pts.append(V(x, base_[1] + q * hy * .95, base_[2] + q * hz * (1.0 if hz < 0 else 1.05)))
    pts[0], pts[-1] = g.L + g.xL * .07, g.R + g.xR * .07
    return ligne(pts, .009, 'jaune') + [C(g.L - g.xL * .06, g.L + g.xL * .08, .015, 'fonte'), C(g.R - g.xR * .06, g.R + g.xR * .08, .015, 'fonte')]
ex('corde', *[_cs(i / 12) for i in range(13)], mode='boucle', lin=1, n=16, pas=36, az=32, el=6, objs=_cso)

# ---------- derniers ----------
_ban = {'pos': (.16, .52, .505), 'g': (0, -1, -.6), **PLAT}
_rh = lambda k, tw: d({'hip': (0, .10, .845), 'tr': (76, 82, 84, 74, 66), 'tw': (0, tw / 2, tw, 0, 0), 'p': _ban, 'm': k}, pL=pied(.17, .16, 8), mR={'pos': (.17, -.36, .465), 'c': (.4, 1, .2), 't': (-1, 0, 0), 'd': (0, -1, 0)})
ex('rowing_haltere', _rh(ph(.02, -.02, -.56), 0), _rh(ph(.05, .20, -.10, c=(.25, .8, .6)), 0), az=62, el=9, poingR=False, objs=lambda g: banc(-.66, .60, .43, x=-.16) + haltere(g.L, g.xL))
def _ri(hs):
    a = math.asin((hs - .10) / 1.33)
    b = math.degrees(a)
    y0 = -1.27
    return {'hip': (0, y0 + .86 * math.cos(a), .10 + .86 * math.sin(a)), 'tr': (-(90 - b),) * 3 + (-(80 - b), -(72 - b)), 'p': {'pos': (.09, y0, .10), 'f': (0, -.35, 1), 'u': (0, 1, .35), 'g': (0, -.1, 1)}, 'm': {'prise': (.25, -.04, 1.02), 't': (0, 1, 0), 'd': (0, .1, 1), 'c': (.5, .5, -1)}}
def _rio(g):
    o = portique(2.12, w=1.15)
    for q in (g.L, g.R):
        o += [T(q + V(0, 0, .095), X, .095, .013, 'bois'), C(q + V(0, 0, .19), (q[0], 0, 2.12), .010, 'jaune')]
    return o
ex('rowing_inverse', _ri(.45), _ri(.80), az=62, el=8, objs=_rio)
_por = lambda a: {'hip': (0, -.50 + .80 * math.sin(math.radians(a)), .085 + .80 * math.cos(math.radians(a))), 'tr': (-a, -a, -a, -a * .6, -a * .3), 'p': {'pos': (.12, -.50, .085), 'ouv': 4}, 'm': {'prise': (.12, -.27, 1.07), 't': (0, 0, 1), 'c': (.4, .8, -1)}}
def _poro(g):
    o = [B((0, -1.22, 1.0), (.05, .86, 2.0), 'bois', None, .012)]
    for s, q in ((1, g.L), (-1, g.R)):
        o += [C((s * .02, -.90, 1.03), (s * .085, -.90, 1.03), .014, 'acier'), C((s * .085, -.90, 1.03), (s * .085, -1.03, 1.03), .014, 'acier'), C((s * .075, -.915, 1.03), q, .021, 'tissu'), C(q, q + V(0, .05, -.13), .021, 'tissu')]
    return o
ex('rowing_porte', _por(37), _por(13), az=60, el=8, objs=_poro)
_dc2 = lambda z, y, t: {'hip': (0, y, z), 'tr': t, 'p': pied(.11, -.68, 4, g=(0, -.4, 1)), 'm': {'pos': (.20, .13, .485), 'c': (.15, 1, .1), 't': (-1, 0, 0), 'd': (0, -.8, -.5)}}
ex('dips_chaise', _dc2(.52, -.09, 2), _dc2(.27, -.10, (6, 8, 8, 4, 0)), az=64, el=9, poing=False, objs=lambda g: chaise(0, .33, .45, 0, 1))
_ga = {'pos': (-.06, -.30, .02), 'rel': 1, 'c': (.4, .2, -1), 't': (-.4, .2, 1), 'd': (-.1, -.5, 1)}
_gd = lambda: {**debout(.78, .06, (16, 18, 18, 8, 2), m=_ga), 'pL': pied(.15, -.14, 6), 'pR': pied(.15, .22, 20)}
_sq2 = lambda y: {'hip': (0, .16, .46), 'tr': (66, 74, 78, 62, 48), 'p': {'pos': (.17, .0, .13), 'f': (.1, -.8, -.6), 'u': (0, -.6, .8), 'g': (.3, -1, .2)}, 'm': sol(.20, y, .035, (.4, 1, .1))}
_bas = lambda h: planche_(h, y_ch=.865, m=sol(.24, -.35, .035, (.75, 1, .1)))
_sau = {**debout(1.10, 0, (-2, -2, -2, -4, -4), m={'pos': (.04, -.12, .49), 'rel': 1, 'c': (1, .1, 0), 't': (-1, .2, 0)}), 'p': _poi(.12)}
ex('burpees', debout(.88, 0, 0, p=pied(.15), m=bras()), _sq2(-.35), _bas(.52), _bas(.20), _bas(.52), _sq2(-.35), _sau, debout(.88, 0, 0, p=pied(.15), m=bras()),
   temps=[0, .16, .30, .44, .57, .72, .88, 1], mode='boucle', n=28, pas=62, az=64, el=9, poing=False)
_spw = {'hip': (0, .10, .15), 'tr': (62, 40, 26, 16, 6), 'p': {'pos': (.22, .93, .13), 'f': (0, -.2, -1), 'u': (0, -1, .2), 'g': (0, -.3, -1)}, 'm': sol(.24, -.33, .035, (.5, 1, .1))}
ex('sprawls', _gd(), _sq2(-.35), _spw, _sq2(-.35), _gd(), temps=[0, .25, .5, .75, 1], mode='boucle', n=22, pas=60, az=64, el=9, poing=False)
_app = {'pos': (.27, .30, .035), 'c': (.5, 1, .3), 't': (-1, 0, 0), 'd': (.3, 1, 0)}
_pr = pied(.14, -.40, 4, g=(.1, -.5, 1))
_rt1 = {'hip': (0, 0, .13), 'tr': (-22, -16, -10, 0, 0), 'pL': {'pos': (.10, -.44, .07), 'f': (.5, -.8, .2), 'u': (.6, .2, .7), 'g': (1, -.2, .5)}, 'pR': _pr, 'mL': _app, 'mR': _ga}
_rt2 = {'hip': (.04, .04, .40), 'tr': (-8, 4, 12, 6, 2), 'bd': (8, 6, 4, -4, -6), 'pL': {'pos': (.10, -.34, .30), 'f': (.1, -.9, .1), 'u': (0, .1, 1), 'g': (.3, -1, .6)}, 'pR': _pr, 'mL': _app, 'mR': _ga}
_rt3 = {'hip': (.04, .10, .50), 'tr': (38, 44, 46, 24, 8), 'bd': (8, 6, 4, -4, -6), 'pL': {'pos': (.10, .46, .17), 'f': (.1, -.5, -.9), 'u': (0, -.9, .5), 'g': (.3, -1, -.5)}, 'pR': _pr, 'mL': {**_app, 'pos': (.24, .06, .035)}, 'mR': _ga}
_rt4 = {**debout(.77, -.10, (16, 18, 18, 8, 2), m=_ga), 'pL': pied(.15, .16, 20), 'pR': pied(.14, -.40, 4)}
for _x in (_rt1, _rt2, _rt3):
    _x['p'], _x['m'] = _pr, _ga
ex('releve_technique', _rt1, _rt2, _rt3, _rt4, temps=[0, .33, .66, 1], n=22, pas=85, az=58, el=11, poing=False)
_hc = {'prise': (.02, -.02, .575), 'rel': 1, 't': (-1, 0, 0), 'c': (1, .2, 0), 'd': (0, 0, 1)}
_tg = lambda hip, tr, pL, pR, mL, bd=0: {'hip': hip, 'tr': tr, 'bd': bd, 'pL': pL, 'pR': pR, 'p': pR, 'mL': mL, 'mR': _hc, 'm': _hc}
_jl = {'pos': (.20, -.80, .07), 'f': (.1, -.2, 1), 'u': (0, 1, .2), 'g': (0, 0, 1)}
_tg1 = _tg((0, 0, Zd), -90, _jl, _pg, {'pos': (.52, .18, .04), 'c': (.3, 0, .6), 't': (0, .4, 0) if 0 else (0, -1, 0), 'd': (1, .1, 0)})
_tg2 = _tg((0, 0, .125), (-34, -30, -26, -12, -16), _jl, _pg, {'pos': (.36, .30, .035), 'c': (.4, 1, .4), 't': (-1, 0, 0), 'd': (.5, 1, 0)}, (6, 6, 4, -2, -4))
_tg3 = _tg((0, -.02, .38), (-28, -20, -12, -8, -14), {**_jl, 'pos': (.16, -.72, .09)}, _pg, {'pos': (.36, .30, .035), 'c': (.4, 1, .4), 't': (-1, 0, 0), 'd': (.5, 1, 0)}, (8, 6, 4, -2, -4))
_tg4 = _tg((0, .02, .48), (4, 4, 2, -4, -10), _ar, pied(.13, -.42, 6), bras(.16, .0, -.49))
_tg5 = _tg((0, -.06, .87), 0, pied(.13, .06, 8), pied(.13, -.16, 8), bras(.14, .0, -.49))
ex('turkish_getup', _tg1, _tg2, _tg3, _tg4, _tg5, temps=[0, .26, .48, .74, 1], n=26, pas=95, az=48, el=12, poing=False, poingR=True, objs=lambda g: haltere(g.R, g.xR))
