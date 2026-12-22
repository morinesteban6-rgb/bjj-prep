"""Range les couches rendues (sq/mascotte/final-*.npz) en images légères : assets/mascotte/<couche>.webp et <couche>-masque.webp.
Masque : étages empilés (un par zone à teinter), la valeur est dans la transparence."""
import glob, os, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
S = D + '/../../assets/mascotte'
os.makedirs(S, exist_ok=True)
L = {}
for f in sorted(glob.glob(D + '/sq/mascotte/' + (sys.argv[1] if len(sys.argv) > 1 else 'final') + '-*.npz'), key=os.path.getmtime):
    z = np.load(f)
    for k in z.files:
        n, x = k.split('|')
        L.setdefault(n, {})[x] = z[k]
tot = 0
for n, q in sorted(L.items()):
    p = f'{S}/{n}.webp'
    Image.fromarray(q['c']).save(p, quality=84, method=6, alpha_quality=92)
    tot += os.path.getsize(p)
    if q['m'].size:
        m = np.concatenate([q['m'][..., i] for i in range(q['m'].shape[-1])], 0)
        o = np.full((*m.shape, 4), 255, np.uint8)
        o[..., 3] = m
        o[m == 0, :3] = 255
        Image.fromarray(o).save(f'{S}/{n}-masque.webp', quality=60, method=6, alpha_quality=80)
        tot += os.path.getsize(f'{S}/{n}-masque.webp')
print(len(L), 'couches', tot // 1024, 'Ko')
