"""Écrit ../../perso3d-data.js : les mesures de chaque planche, lues dans sq/<id>.json (laissés par lot.py final)."""
import glob, json, os
D = os.path.dirname(os.path.abspath(__file__))
L = []
for f in sorted(glob.glob(D + '/sq/*.json')):
    j = json.load(open(f))
    L.append(f"  {os.path.basename(f)[:-5]}: {{ mode: '{j['m']}', n: {j['n']}, w: {j['w']}, h: {j['h']}, pas: {j['pas']} }},")
open(D + '/../../perso3d-data.js', 'w').write(
    '/* Mesures des planches du perso 3D (écrit par tools/blender/donnees.py, ne pas modifier à la main).\n'
    "   mode : façon de jouer le mouvement ; n : nombre d'images ; w × h : taille d'une image ; pas : ms par image. */\n"
    'const PERSO3D = {\n' + '\n'.join(L) + '\n};\n')
print(len(L), 'exercices')

# Vignettes des listes : le moment le plus parlant de chaque exercice, recadré au carré, dans deux petites planches.
import numpy as np
from PIL import Image
S, COLS, ids = 112, 12, [os.path.basename(f)[:-5] for f in sorted(glob.glob(D + '/sq/*.json'))]
rows = -(-len(ids) // COLS)
coul, masq = Image.new('RGBA', (COLS * S, rows * S)), Image.new('RGBA', (COLS * S, rows * S * 3))
for i, x in enumerate(ids):
    j = json.load(open(f'{D}/sq/{x}.json')); w, h, n = j['w'], j['h'], j['n']
    f = n // 4 if j['m'] == 'boucle' else n - 1
    a = Image.open(f'{D}/../../assets/perso3d/{x}-couleur.webp').convert('RGBA')
    m = Image.open(f'{D}/../../assets/perso3d/{x}-masque.webp').convert('RGBA')
    px, py, et = f % j['cols'] * w, f // j['cols'] * h, m.height // 3
    im = a.crop((px, py, px + w, py + h))
    ys, xs = np.where(np.asarray(im)[..., 3] > 40)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    c = max(x1 - x0, y1 - y0) * 1.04; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    box = (round(cx - c / 2), round(cy - c / 2), round(cx + c / 2), round(cy + c / 2))
    pos = (i % COLS * S, i // COLS * S)
    coul.paste(im.crop(box).resize((S, S), Image.LANCZOS), pos)
    for k in range(3):
        e = m.crop((px, py + k * et, px + w, py + k * et + h)).crop(box).resize((S, S), Image.LANCZOS)
        masq.paste(e, (pos[0], pos[1] + k * rows * S))
for im, nom in ((coul, 'couleur'), (masq, 'masque')):
    p = f'{D}/../../assets/perso3d/vignettes-{nom}.webp'
    im.save(p, quality=80, method=6, exact=False); print(nom, im.size, os.path.getsize(p) // 1024, 'Ko')
