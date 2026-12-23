"""Musique douce sous la voix (faite ici, sans droits) : son_voix.py <voix.wav> <voix.json> <sortie.wav>   (écrit aussi sortie.json : début et fin de chaque phrase)"""
import sys, os, json
from math import gcd
from scipy.signal import resample_poly
voix, durees, sortie = sys.argv[1:4]
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'son.py')).read()
L, DEB = json.load(open(durees)), .15
DUREE = DEB + sum(L) + 1.0
exec(src[:src.index('# --- musique')].replace('SR, D = 44100, 16', f'SR, D = 44100, {int(DUREE + 1)}'))
v, sv = sf.read(voix, dtype='float64')
g = gcd(SR, sv); v = resample_poly(v, SR // g, sv // g)
v = filt(v, 70, 'hp')
v = v / np.sqrt(np.mean(v[np.abs(v) > .02] ** 2)) * .15
v = np.tanh(v * 1.5) / 1.5
t, PH = DEB, []
for i in range(0, len(L), 2):
    PH.append((t, t + L[i])); t += L[i] + L[i + 1]
json.dump(PH, open(sortie[:-4] + '.json', 'w'))


def piano(m, d, vel=1):
    """piano électrique feutré"""
    t = T(d); f = note(m)
    x = np.sin(2 * np.pi * f * t + .9 * vel * np.exp(-t * 5) * np.sin(2 * np.pi * f * t)) + .10 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t * 16)
    return x * np.exp(-t * 1.3) * np.minimum(1, t * 220) * np.minimum(1, (d - t) * 12)


B = 60 / 84                                     # 84 à la minute
AC = ([53, 60, 64, 67, 72], [57, 60, 64, 67, 71], [50, 57, 60, 65, 69], [48, 55, 58, 62, 65])   # fa, la mineur, ré mineur, do : chaud, posé
n = 0
while n * B < DUREE - 1.6:
    a, k = AC[(n // 4) % 4], n % 4
    if k == 0:
        for j, m in enumerate(a):
            pose(mus, piano(m, 4 * B, .8), n * B + j * .018, .10, (-.4, -.2, 0, .2, .4)[j], .5)
        pose(mus, corde(a[0] - 12, 4 * B, 500) * np.minimum(1, T(4 * B) * 3) * np.minimum(1, (4 * B - T(4 * B)) * 3), n * B, .16)
    for e, m in ((0, a[4]), (.5, a[2])) if k in (1, 3) else ((.5, a[3]),):
        pose(mus, piano(m + 12, 1.4, .6), (n + e) * B, .045, .3 if e else -.3, .6)
    if n >= 8:                                  # une pulsation discrète, après « No pressure »
        if k in (0, 2):
            pose(mus, filt(grosse_caisse(), 180, 'lp'), n * B, .30)
        pose(mus, charley(.03), (n + .5) * B, .025, .2)
    n += 1
ri = rg.normal(size=(int(1.8 * SR), 2)) * np.exp(-np.arange(int(1.8 * SR)) / SR * 3.2)[:, None]
r = np.stack([filt(fftconvolve(rev[:, c], ri[:, c])[:N], (250, 5000), 'bp') for c in (0, 1)], 1)
mus = mus + r / (np.abs(r).max() + 1e-9) * .10
# la musique s'efface sous la voix
e = np.zeros(N); i0 = int(DEB * SR); e[i0:i0 + len(v)] = np.abs(v)[:N - i0]
e = filt((filt(e, 4, 'lp', 1) > .012).astype(float), 2.5, 'lp', 1)
mus *= (1 - .45 * np.clip(e, 0, 1))[:, None]
o = mus * .62
o[i0:i0 + len(v)] += v[:N - i0, None]
o = o[:int(DUREE * SR)]
o *= np.minimum(1, (len(o) - np.arange(len(o))) / (1.1 * SR))[:, None]
sf.write(sortie, o / np.abs(o).max() * .89, SR)
parle = np.zeros(N, bool); parle[i0:i0 + len(v)] = np.abs(v)[:N - i0] > .02
print('durée', round(len(o) / SR, 2), 'voix/musique dB', round(20 * np.log10(np.sqrt(np.mean(v[np.abs(v) > .02] ** 2)) / np.sqrt(np.mean((mus[parle] * .62) ** 2))), 1), PH)
