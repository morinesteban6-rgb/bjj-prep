"""Rendu des exercices en lot. Usage :
  lot.py apercu ids… : planche de contrôle rapide (sq/ap-<id>.png)
  lot.py final ids…  : planches de l'appli (assets/perso3d) + sq/<id>.json
ids : noms séparés par des virgules, ou i/n pour la part i d'un lot de n."""
import sys, os, json, time, math
import numpy as np
from PIL import Image
import bpy
import moteur as Mo
from exos import EX

quoi, ids = sys.argv[1], sys.argv[2]
if '/' in ids:
    i, n = map(int, ids.split('/'))
    ids = [k for j, k in enumerate(EX) if j % n == i]
    if quoi == 'final':
        ids = [k for k in ids if not os.path.exists(f'{Mo.SORTIE}/{k}.json')]
else:
    ids = ids.split(',')
AP = quoi == 'apercu'
APP = os.environ.get('APPLI', Mo.D + '/../../assets/perso3d')
os.makedirs(Mo.SORTIE, exist_ok=True)
os.makedirs(APP, exist_ok=True)
fils = int(os.environ.get('FILS', 2))
arm = Mo.preparer(neutre=not AP, fils=fils)
sc = bpy.context.scene
sc.cycles.samples = 5 if AP else 20
tmp = f'{Mo.SORTIE}/tmp{os.getpid()}.exr'
sc.render.filepath = tmp
obj = Mo.Objets()
lisse = lambda x: x * x * (3 - 2 * x)


def pose_a(e, t):
    """t de 0 à 1 le long des poses clés"""
    ps = e['poses']
    if len(ps) == 1:
        return ps[0]
    T = e.get('temps') or np.linspace(0, 1, len(ps))
    for i in range(len(ps) - 1):
        if t <= T[i + 1] + 1e-9:
            k = (t - T[i]) / (T[i + 1] - T[i])
            return Mo.mel(ps[i], ps[i + 1], lisse(k) if not e.get('lin') else k)
    return ps[-1]


for ident in ids:
    t0 = time.time()
    try:
        e = EX[ident]
        mode = e.get('mode', 'va')
        N = e.get('n', 16)
        obj.vider()
        ts = np.linspace(0, 1, N) if mode != 'boucle' else np.arange(N) / N
        for s in 'LR':
            f = e.get('poing' + s, e.get('poing', bool(e.get('objs'))))
            bpy.data.objects['main' + s].hide_render, bpy.data.objects['poing' + s].hide_render = bool(f), not f
        pts, gs = [], []

        def place(t):
            g = Mo.poser(arm, pose_a(e, t))
            g.t = t
            if e.get('objs'):
                obj.maj(e['objs'](g))
            return g
        for t in ts:
            g = place(t)
            bpy.context.view_layer.update()
            pts += Mo.points_pose(g, obj)
        W, H, *cam = Mo.cadrer(pts, e.get('az', 55), e.get('el', 9), *((300, 250, 150) if AP else ()))
        sc.render.resolution_x, sc.render.resolution_y = W, H
        im = ts if not AP else ts[[0, N // 4, N // 2, 3 * N // 4] if len(e['poses']) > 2 else [0, N - 1]]
        C, K = [], []
        for t in im:
            place(t)
            bpy.context.view_layer.update()
            sh = Mo.ombre(W, H, *cam)
            bpy.ops.render.render(write_still=True)
            c, m = Mo.lire(tmp)
            a = c[..., 3:]
            ao = a + sh[..., None] * (1 - a)
            rgb = (c[..., :3] * a + np.array([.05, .06, .12]) * sh[..., None] * (1 - a)) / np.maximum(ao, 1e-4)
            C.append((np.dstack([rgb, ao]) * 255 + .5).astype(np.uint8))
            K.append((m * 255 + .5).astype(np.uint8))
        if AP:
            o = Image.new('RGBA', (W * len(C), H), (74, 88, 114, 255))
            for i, c in enumerate(C):
                o.alpha_composite(Image.fromarray(c), (i * W, 0))
            o.convert('RGB').save(f'{Mo.SORTIE}/ap-{ident}.png')
        else:
            cols = 4
            rows = -(-N // cols)
            co = Image.new('RGBA', (W * cols, H * rows))
            ma = Image.new('RGBA', (W * cols, H * rows * 3), (255, 255, 255, 0))
            for i in range(N):
                x, y = (i % cols) * W, (i // cols) * H
                co.paste(Image.fromarray(C[i]), (x, y))
                for j in range(3):
                    q = Image.new('RGBA', (W, H), (255, 255, 255, 0))
                    q.putalpha(Image.fromarray(K[i][..., j]))
                    ma.paste(q, (x, y + j * H * rows))
            co.save(f'{APP}/{ident}-couleur.webp', quality=78, alpha_quality=70, method=6)
            ma.save(f'{APP}/{ident}-masque.webp', quality=30, alpha_quality=60, method=6)
            ko = sum(os.path.getsize(f'{APP}/{ident}-{k}.webp') for k in ('couleur', 'masque')) // 1024
            json.dump({'cols': cols, 'n': N, 'w': W, 'h': H, 'm': mode, 'pas': e.get('pas', 70), 'ko': ko}, open(f'{Mo.SORTIE}/{ident}.json', 'w'))
        print('OK', ident, W, H, round(time.time() - t0, 1), flush=True)
    except Exception as x:
        import traceback
        print('RATE', ident, repr(x), traceback.format_exc().splitlines()[-3:-1], flush=True)
if os.path.exists(tmp):
    os.remove(tmp)
