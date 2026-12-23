"""Vidéo stylée : film.py <dossier> <première> <dernière> [pas]   (24 images/s, 16 s, musique à 120 à la minute)"""
import os, sys, time
dossier, D0, D1 = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
PAS = int(sys.argv[4]) if len(sys.argv) > 4 else 1
from briques import *
IPS = 24
PLANS = (('a', 0, 4), ('b', 4, 7), ('c', 7, 10), ('d', 10, 12), ('e', 12, 16))
MAT = Matrix.Translation
rotx = lambda a, x: Matrix.Rotation(math.radians(a), 4, x)
doux = lambda x: (lambda k: k * k * k * (k * (6 * k - 15) + 10))(min(max(x, 0), 1))       # départ et arrivée en douceur
sortir = lambda x: 1 - (1 - min(max(x, 0), 1)) ** 3                                       # arrive vite puis se pose
va = lambda t, a, b: (t - a) / (b - a)
glisse = lambda t, a, D, part=.22: (1 - part) * sortir(t / a) + part * min(t / D, 1)              # se pose mais ne s'arrête jamais
mel = lambda a, b, k: tuple(np.array(a, float) * (1 - k) + np.array(b, float) * k)
sc.render.use_persistent_data = True
sc.cycles.use_adaptive_sampling, sc.cycles.adaptive_threshold = True, .03
sc.cycles.denoiser, sc.cycles.denoising_prefilter = 'OPENIMAGEDENOISE', 'ACCURATE'
sc.cycles.max_bounces, sc.cycles.diffuse_bounces, sc.cycles.glossy_bounces = 4, 2, 3
FIXES = set(bpy.data.objects.keys())
RUB = []


def vider():
    RUB.clear()
    for o in list(bpy.data.objects):
        if o.name not in FIXES:
            bpy.data.objects.remove(o)
    arm.location = (0, 0, 0)
    for c in (bpy.data.meshes, bpy.data.materials, bpy.data.lights):
        for x in list(c):
            if not x.users:
                c.remove(x)


def ruban(pts, larg, queue, tete, **k):
    """la ceinture entre deux points de sa courbe, bout noir en tête"""
    for o in RUB:
        me, m = o.data, o.data.materials[0]
        bpy.data.objects.remove(o)
        bpy.data.meshes.remove(me)
        bpy.data.materials.remove(m)
    RUB.clear()
    if tete - queue < .02:
        return
    from scipy.interpolate import CubicSpline
    pts = np.array(pts, float)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    p = CubicSpline(d / d[-1], pts)(np.linspace(queue, tete, 90))
    rubis(p, larg, n=360, **k)
    RUB.append(bpy.data.objects[-1] if False else next(o for o in bpy.data.objects if o.name.startswith('ceinture_lum')))


def bras(a, b, k):
    """pose entre deux poses"""
    if k <= 0 or k >= 1:
        return a if k <= 0 else b
    m = lambda q, s: q.get('m' + s) or q['m']
    r = dict(a)
    for s in 'LR':
        r['m' + s] = {'mix': (m(a, s), m(b, s), k)}
    r['tw'] = tuple(np.array(a['tw'], float) * (1 - k) + np.array(b['tw'], float) * k)
    r['hip'] = mel(a['hip'], b['hip'], k)
    return r


def respire(p, t, h=.004):
    return {**p, 'hip': (p['hip'][0], p['hip'][1], p['hip'][2] - h + h * math.sin(t * 3.2)), 'tr': tuple(np.array(p['tr'], float) + np.array([0, .4, .8, 0, 0]) * math.sin(t * 3.2))}


P_ = {k: v[0] for k, v in Ma.POSES.items()}
JAB = {**P_['garde'], 'tw': (0, -8, -20, -4, 4), 'mL': {'prise': (-.12, -.47, .02), 'rel': 1, 'c': (.8, .1, -.6), 't': (-.9, .1, .3), 'd': (-.05, -1, .02)}}


def images(noms):
    return [bpy.data.images.load(f'{O}/i_{n}.png') for n in noms]


def ecran():
    return next(o for o in bpy.data.objects if o.name.startswith('ecran')).data.materials[0].node_tree.nodes


def bouger(M):
    for n in ('corps_tel', 'verre', 'ecran'):
        bpy.data.objects[n].matrix_world = M


def tel_(img, M, lum):
    tel(img, M, lum)
    for o in bpy.data.objects:
        if o.name not in FIXES and o.name.startswith('corps'):
            o.name = 'corps_tel'


# ------------------------------------------------------------------ les plans
def a0():
    tatami('#0e1024', 6)
    fond()
    lampe((-1.7, 1.7, 2.2), (0, 0, 1.3), .5, 420, CLAIR, 2.2)
    lampe((1.9, 1.5, 1.9), (0, 0, 1.2), .5, 230, (.50, .55, 1), 2.2)
    lampe((1.9, -1.9, 2.7), (0, 0, 1.4), .9, 34, (1, .88, .76))
    global LA
    LA = [(o.data, o.data.energy) for o in bpy.data.objects if o.type == 'LIGHT' and o.name not in FIXES]


def a(t):
    for l, e in LA:
        l.energy = e * (.10 + .90 * doux(va(t, .5, 2.0)))
    # direct du gauche, sur les temps 2,5 s et 3 s
    k = max(math.exp(-((t - c) / .085) ** 2) for c in (2.5, 3.0))
    perso((respire(bras(P_['garde'], JAB, k), t), 'LR'), lac=-14 + 5 * k)
    q = spirale((0, 0), 1.45, .62, .02, 2.0, 1.78, 215 - 70 * (1 - glisse(t, 3, 4, .4)), pz=2.0)
    ruban(q, .085, 0, sortir(va(t, .05, 2.7)), force=11, normale=lambda t, p: (p[0], p[1], .3))
    k = glisse(t, 2.8, 4, .25)
    fin = doux(va(t, 3.45, 4.1))
    camera(mel(mel((-1.15, -1.55, .30), (.55, -2.80, .72), k), (.10, -1.35, 1.35), fin), mel(mel((0, 0, .75), (0, 0, 1.17), k), (.0, 0, 1.45), fin), 40, (.05, -.25, 1.4), 3.2, -9 + 6 * k)


def b0():
    tatami('#14162e', 1)
    perso(cacher=True)
    global RB
    RB = Matrix.Rotation(math.radians(20), 4, 'Z')
    tel_('ceinture', MAT((0, 0, .0044)) @ RB, 1.7)
    lampe((-.5, .5, .30), (0, 0, 0), .2, 4, CLAIR, .6)
    lampe((.5, .1, .45), (0, 0, 0), .25, 3.2, (1, .74, .52))


def b(t):
    co = [RB @ Vector(q) for q in ((.10, .32, .055), (.075, .17, .030), (.062, .05, .016), (.052, -.045, .013), (.012, -.090, .012), (-.040, -.080, .013), (-.056, -.02, .015), (-.066, .05, .024), (-.050, .115, .040))]
    ruban([tuple(c) for c in co], .015, 0, sortir(va(t, .0, 2.0)), force=9, normale=lambda t, p: (p[0] * 6, p[1] * 3, 1), fin=.0007)
    k = glisse(t, 1.7, 3, .3)
    f = doux(va(t, 2.5, 3.1))
    pos = mel(mel((-.045, -.120, .070), (.045, -.190, .175), k), (.0, -.02, .10), f)
    camera(pos, mel((.008, .030, .008), (-.002, .012, .008), k), 40, (0, .012, .008), 7.5, 14 - 8 * k)


def c0():
    perso(cacher=True)
    fond(y=.55, z=0, r=.42, f=.30)
    tel_('wo', MAT((0, 0, 0)), 1.35)
    global SEQ, TI
    SEQ = images([f'wo{i}' for i in range(16)])
    TI = next(n for n in ecran() if n.type == 'TEX_IMAGE')
    lampe((-.28, .16, .16), (0, 0, 0), .08, 2.6, CLAIR, .3)
    lampe((.30, .02, .12), (0, 0, 0), .08, 1.2, (1, .68, .45), .3)
    lampe((0, -.4, .30), (0, 0, 0), .2, .5, (1, .95, .9))


def c(t):
    ms = (t * 1000 + 300) % 2378
    f = ms // 70 if ms < 1050 else 15 if ms < 1310 else 15 - (ms - 1310) / 808 * 15 if ms < 2118 else 0
    TI.image = SEQ[int(min(max(f, 0), 15))]
    k = sortir(va(t, 0, 1.5))
    lac = -62 + 74 * k + 7 * va(t, 1.5, 3) * (t > 1.5)
    bouger(MAT((0, 0, .003 * math.sin(t * 2))) @ rotx(lac, 'Z') @ rotx(90 + 4 - 3 * k, 'X'))
    # la ceinture passe sous le téléphone, monte derrière lui et finit au-dessus : l'exercice reste visible
    h = np.linspace(0, 1, 60)
    an = np.radians(172 + 12 * t + h * 425)
    q = np.c_[.060 * np.cos(an), .060 * np.sin(an), -.094 + .192 * h ** 1.9]
    ruban(q, .012, 0, sortir(va(t, .1, 1.7)), force=9, normale=lambda t, p: (p[0], p[1], .0), fin=.0006)
    f = doux(va(t, 2.5, 3.1))
    camera(mel(mel((.05, -.52, .03), (.0, -.405, .006), glisse(t, 1.6, 3, .3)), (0, -.20, .02), f), (0, 0, .016), 62, (0, -.01, .0), 9)


def d0():
    tatami('#0e1024', 6)
    fond(z=1.7)
    s = 15.5
    R = rotx(14, 'Z') @ rotx(90, 'X')
    tel_('accueil', MAT((-.24, .62, .0748 * s + .01)) @ R @ Matrix.Scale(s, 4), 1.35)
    lampe((-2.2, 1.9, 2.6), (.2, 0, 1.1), .6, 300, CLAIR, 2.2)
    lampe((2.4, .9, 2.2), (.6, -.5, 1.2), .5, 200, (1, .62, .40), 2)
    lampe((2.3, -2.6, 2.4), (.6, -.5, 1.3), 1.0, 45, (1, .94, .88))


def d(t):
    arm.location = (.60, -.55, 0)
    k = sortir(va(t, .42, .85))
    perso((respire(bras(P_['idle'], P_['victoire'], k), t), 'LR'), lac=-6)
    q = [(1.9, 1.6, .05), (1.55, .3, .08), (1.15, -1.05, .16), (.2, -1.25, .30), (-.75, -.55, .55), (-1.10, .55, .95), (-.5, 1.35, 1.5), (.55, 1.2, 2.0), (.80, .45, 2.42), (.1, .12, 2.62), (-.55, .15, 2.56)]
    ruban(q, .10, 0, sortir(va(t, -.1, 1.3)), force=10, normale=lambda t, p: (p[0] - .1, p[1] - .3, .4))
    k = glisse(t, 1.3, 2, .3)
    camera(mel((.75, -4.0, .55), (.14, -5.35, .95), k), mel((.25, 0, 1.15), (.15, 0, 1.36), k), 46, (.55, -.6, 1.4), 5, 5 - 5 * k)


def e0():
    tatami('#0b0d1e', 6)
    perso(cacher=True)
    global ZE, SE
    ZE, SE = 1.62, 10.7
    fond(z=ZE, f=.22)
    tel_('accueil', MAT((0, 0, ZE)), 1.4)
    lampe((-1.8, 1.4, 2.8), (0, 0, ZE), .5, 160, CLAIR, 1.6)
    lampe((2.2, .6, 2.0), (0, 0, ZE), .5, 90, (1, .66, .45), 1.6)
    lampe((0, 1.8, .9), (0, 1.2, 0), 1.6, 22, CLAIR)


def e(t):
    k = sortir(va(t, .0, 1.5))
    lac = 170 - 184 * k + 5 * va(t, 1.5, 4) * (t > 1.5)
    bouger(MAT((0, -.05, ZE + .012 * math.sin(t * 1.7))) @ rotx(lac, 'Z') @ rotx(94, 'X') @ Matrix.Scale(SE * (.75 + .25 * k), 4))
    a = np.radians(np.linspace(-90, 235, 60) - 40 * (1 - glisse(t, 2, 4, .5)))
    q = np.c_[.96 * np.cos(a), .16 * np.sin(a * .5 + .8), ZE + .96 * np.sin(a)]
    ruban(q, .13, 0, sortir(va(t, .0, 1.35)), force=10, normale=lambda t, p: (p[0], -.75, p[2] - ZE), fin=.006)
    camera(mel((0, -5.4, 1.2), (0, -4.75, 1.3), glisse(t, 1.8, 4, .4)), (0, 0, 1.12), 46)


cours = None
for n in range(D0, D1, PAS):
    f = f'{dossier}/{n:04d}.png'
    if os.path.exists(f):
        continue
    T = n / IPS
    q, x, y = next(p for p in PLANS if p[1] <= T < p[2])
    if q != cours:
        vider()
        sc.camera.data.dof.use_dof = False
        globals()[q + '0']()
        cours = q
    globals()[q](T - x)
    t0 = time.time()
    rendre(f[:-4] + '.tmp.png')
    os.rename(f[:-4] + '.tmp.png', f)
    print('IMAGE', n, round(time.time() - t0, 1), flush=True)
