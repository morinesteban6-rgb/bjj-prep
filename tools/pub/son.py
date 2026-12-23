"""Musique et bruitages de la vidéo, fabriqués ici (aucun droit à payer) : son.py sortie.wav"""
import sys, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve
SR, D = 44100, 16
N = SR * D
rg = np.random.default_rng(3)
mus, fx, rev = np.zeros((N, 2)), np.zeros((N, 2)), np.zeros((N, 2))
T = lambda d: np.arange(int(d * SR)) / SR
filt = lambda x, f, ty, o=2: sosfilt(butter(o, f, ty, fs=SR, output='sos'), x)
note = lambda m: 440 * 2 ** ((m - 69) / 12)


def pose(b, x, t, g=1, pan=0, r=0):
    i = int(t * SR)
    if i < 0:
        x, i = x[-i:], 0
    x = x[:N - i]
    if x.ndim == 1:
        x = np.c_[x * np.sqrt((1 - pan) / 2), x * np.sqrt((1 + pan) / 2)] * 1.2
    b[i:i + len(x)] += x * g
    if r:
        rev[i:i + len(x)] += x * g * r


def grosse_caisse():
    t = T(.42)
    return np.tanh(2.2 * np.sin(2 * np.pi * (46 * t + 5.2 * (1 - np.exp(-t * 34)))) * np.exp(-t * 8)) + .25 * filt(rg.normal(size=len(t)), 3000, 'hp') * np.exp(-t * 260)


def clap():
    t = T(.35)
    e = sum(np.exp(-np.maximum(t - d, 0) * 90) * (t >= d) for d in (0, .011, .022)) * .5 + np.exp(-t * 17) * .6
    return filt(rg.normal(size=len(t)), (900, 6500), 'bp') * e + .4 * np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30)


def charley(l=.05):
    t = T(l * 3)
    return filt(rg.normal(size=len(t)), 8000, 'hp', 4) * np.exp(-t / l * 1.6)


def basse(m, d):
    t = T(d)
    f = note(m)
    ph = 2 * np.pi * (f * t + 1.4 * (1 - np.exp(-t * 30)))
    return np.tanh(1.9 * np.sin(ph) + .25 * np.sin(2 * ph)) * np.exp(-t * 1.1) * np.minimum(1, (d - t) * 25) * np.minimum(1, t * 300)


def corde(m, d, br=3000):
    t = T(d)
    x = sum(np.mod(note(m) * (1 + c) * t + p, 1) * 2 - 1 for c, p in ((-.004, .1), (0, .5), (.005, .8)))
    return filt(x, br, 'lp') / 3


def pince(m):
    t = T(.5)
    f = note(m)
    return (np.sin(2 * np.pi * f * t + 2.2 * np.exp(-t * 14) * np.sin(2 * np.pi * 2 * f * t))) * np.exp(-t * 9)


def souffle(d, f0, f1, pic=.55):
    """la ceinture qui passe : bruit dont la hauteur glisse, de gauche à droite"""
    n = int(d * SR)
    X, H = rg.normal(size=n), 1024
    X = np.r_[X, np.zeros(H * 4)]
    o, w = np.zeros(n + H * 4), np.hanning(H * 2)
    fr = np.fft.rfftfreq(H * 2, 1 / SR)
    for i in range(0, n, H):
        k = i / n
        fc = f0 * (f1 / f0) ** (k if k < pic else pic + (k - pic) * .3)
        o[i:i + 2 * H] += np.fft.irfft(np.fft.rfft(X[i:i + 2 * H] * w) * np.exp(-(np.log((fr + 1) / fc) / .55) ** 2))
    o = o[:n]
    k = np.linspace(0, 1, n)
    e = np.where(k < pic, (k / pic) ** 2.2, np.clip((1 - k) / (1 - pic), 0, 1) ** 1.6)
    o = o * e / (np.abs(o).max() + 1e-9)
    p = np.clip(k * 2 - 1, -1, 1) * .8
    return np.c_[o * np.sqrt((1 - p) / 2), o * np.sqrt((1 + p) / 2)] * 1.3


def impact(d=1.6):
    t = T(d)
    return np.tanh(2.4 * np.sin(2 * np.pi * (36 * t + 7 * (1 - np.exp(-t * 16)))) * np.exp(-t * 3.2)) + .5 * filt(rg.normal(size=len(t)), 1600, 'lp') * np.exp(-t * 11) + .18 * filt(rg.normal(size=len(t)), 5000, 'hp') * np.exp(-t * 5)


def montee(d):
    t = T(d)
    k = t / d
    f = 180 * 7 ** k
    return (filt(rg.normal(size=len(t)), 2500, 'hp') * .45 + .3 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * k ** 2.6 * np.minimum(1, (d - t) * 60)


# --- musique : fa mineur, 120 à la minute ; mystère, puis le rythme tombe à 4 s, puis le logo
ACC = [(0, 29, (53, 56, 60)), (2, 29, (53, 56, 63)), (4, 29, (53, 56, 60)), (6, 25, (53, 56, 61)), (8, 32, (56, 60, 63)), (10, 27, (55, 58, 63)), (12, 29, (53, 60, 68))]
for i, (t0, b, ac) in enumerate(ACC):
    d = (ACC[i + 1][0] if i + 1 < len(ACC) else 16) - t0
    t = T(d + .15)
    e = np.minimum(1, t * 3) * np.minimum(1, (d + .15 - t) * 7)
    for j, m in enumerate(ac):
        pose(mus, corde(m, d + .15, 700 if t0 < 4 else 1500) * e, t0, .10, (-.6, 0, .6)[j], .5)
    if t0 < 4:
        pose(mus, np.sin(2 * np.pi * note(b + 12) * t) * e, t0, .22)
for b in range(4, 24):                    # 2 s à 12 s
    t = b / 2
    if t < 4:
        if b % 2 == 0:
            pose(mus, grosse_caisse(), t, .55)
    else:
        if b % 4 in (0,) or b % 8 == 5:
            pose(mus, grosse_caisse(), t, .85)
        if b % 4 == 2:
            pose(mus, clap(), t, .42, 0, .25)
        if b % 8 == 7:
            pose(mus, grosse_caisse(), t + .25, .7)
    for k in range(4 if t < 4 else 4):
        pose(mus, charley(.028 if k % 2 else .045), t + k / 8, (.05 if t < 4 else .085) * (1 if k % 2 == 0 else .6), .3)
    if b % 8 == 7:
        for k in range(6):
            pose(mus, charley(.02), t + .25 + k / 24, .06, -.3)
for t0, b, _ in ACC[2:6]:
    pose(mus, basse(b + 0 + 12 * (b < 28), .98), t0, .42)
    pose(mus, basse(b + 12 * (b < 28), .7), t0 + 1.25, .36)
for t0, b, ac in ACC[1:6]:                # petite mélodie qui brille
    for k in range(16):
        m = [ac[0], ac[2], ac[1], ac[2] + 12, ac[0] + 12, ac[2], ac[1] + 12, ac[2]][k % 8] + 12
        g = (.045 if t0 < 4 else .085) * (1.25 if k % 4 == 0 else .8)
        for r_ in range(3):
            pose(mus, pince(m), t0 + k / 8 + r_ * .1875, g * .42 ** r_, (-.5, .5, -.3)[r_], .35)
# creux juste avant chaque changement de plan
env = np.ones(N)
tt = np.arange(N) / SR
for c in (4, 12):
    env *= 1 - .85 * np.clip((tt - (c - .30)) / .05, 0, 1) * (tt < c)
mus *= env[:, None]

# --- bruitages
pose(fx, souffle(2.6, 250, 3200, .7), .05, .34, r=.3)
for c in (2.5, 3.0):                      # directs du gauche
    pose(fx, souffle(.26, 900, 4200, .6), c - .16, .42, r=.1)
    t = T(.16)
    pose(fx, filt(rg.normal(size=len(t)), (500, 5000), 'bp') * np.exp(-t * 55) + np.sin(2 * np.pi * 120 * t) * np.exp(-t * 32), c, .55, 0, .25)
pose(fx, montee(1.0), 3.0, .30, 0, .2)
for c, g in ((4, .85), (7, .6), (10, .7), (12, 1.0)):
    pose(fx, souffle(.62, 350, 5200, .8), c - .50, .36, r=.15)
    pose(fx, impact(2.4 if c == 12 else 1.4), c, g * .5, 0, .3)
pose(fx, souffle(1.7, 400, 2600, .45), 4.1, .24, r=.2)
pose(fx, souffle(1.6, 400, 2800, .45), 7.1, .24, r=.2)
pose(fx, souffle(1.2, 500, 3000, .45), 10.0, .20, r=.2)
pose(fx, montee(1.5), 10.5, .30, 0, .2)
pose(fx, souffle(1.5, 300, 3600, .6), 12.0, .30, r=.4)
for k, m in enumerate((77, 80, 84, 89)):  # le logo s'allume
    pose(fx, pince(m) * 1, 13.0 + k * .07, .15, (-.4, .4, -.2, .2)[k], .9)
pose(fx, impact(1.6), 13.0, .30, 0, .3)

t = T(2.2)
ir = np.c_[rg.normal(size=len(t)), rg.normal(size=len(t))] * (np.exp(-t * 3.2) * np.minimum(1, t * 90))[:, None]
ir = filt(ir.T, (250, 7000), 'bp').T
w = np.c_[fftconvolve(rev[:, 0], ir[:, 0])[:N], fftconvolve(rev[:, 1], ir[:, 1])[:N]]
x = mus * .9 + fx + w * .035
x = filt(x.T, 34, 'hp').T
x = x - .42 * filt(x.T, 110, 'lp', 1).T + .45 * filt(x.T, (700, 5000), 'bp', 1).T        # un haut-parleur de téléphone ne rend pas les graves
x = np.tanh(x * 1.25) / 1.05
x *= (np.minimum(1, tt * 30) * np.clip((15.95 - tt) / 1.3, 0, 1) ** .8)[:, None]
x *= .93 / np.abs(x).max()
sf.write(sys.argv[1], x, SR)
for a in range(0, 16, 2):
    y = x[a * SR:(a + 2) * SR]
    S_ = np.abs(np.fft.rfft(y.mean(1))) ** 2
    f = np.fft.rfftfreq(len(y), 1 / SR)
    q = [S_[(f >= l) & (f < h)].sum() / S_.sum() for l, h in ((0, 120), (120, 500), (500, 2500), (2500, 20000))]
    print(f'{a:2d}-{a+2} s  niveau {20*np.log10(np.sqrt((y**2).mean())+1e-9):6.1f} dB  grave/bas/médium/aigu', ' '.join(f'{v:.0%}' for v in q))
