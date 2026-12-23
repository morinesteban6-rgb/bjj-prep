"""Bande-son sport de la pub pro (faite ici, sans droits) : son_pro.py sortie.wav"""
import sys, os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'son.py')).read()
exec(src[:src.index('# --- musique')].replace('SR, D = 44100, 16', 'SR, D = 44100, 22'))
tt = np.arange(N) / SR


def bip(f, d):
    t = T(d)
    return (np.sin(2 * np.pi * f * t) + .25 * np.sin(6 * np.pi * f * t)) * np.minimum(1, t * 400) * np.minimum(1, (d - t) * 60)


def metal(d=1.1, h=1.0):
    """fonte qui tape"""
    t = T(d)
    x = sum(a * np.sin(2 * np.pi * f * h * t + p) * np.exp(-t * k) for f, a, k, p in ((212, 1, 9, 0), (487, .8, 7, 1), (811, .55, 8, 2), (1263, .5, 9, .4), (1890, .35, 12, 1.7), (2711, .3, 16, 3), (3907, .2, 22, 2.2)))
    return x * .5 + filt(rg.normal(size=len(t)), (1500, 7000), 'bp') * np.exp(-t * 90)


def tom(f, d=.5):
    t = T(d)
    return np.tanh(1.7 * np.sin(2 * np.pi * (f * t + 1.1 * (1 - np.exp(-t * 26)))) * np.exp(-t * 8.5)) + .3 * filt(rg.normal(size=len(t)), (300, 2400), 'bp') * np.exp(-t * 60)


def clic():
    t = T(.05)
    return filt(rg.normal(size=len(t)), (1500, 6000), 'bp') * np.exp(-t * 160) + .7 * np.sin(2 * np.pi * 1700 * t) * np.exp(-t * 120)


def grosse_basse(m, d):
    t = T(d)
    x = sum(np.mod(note(m) * (1 + c) * t, 1) * 2 - 1 for c in (-.006, 0, .007))
    x = np.tanh(2.4 * filt(x, 420, 'lp', 2)) + .22 * np.tanh(3 * filt(x, (600, 2200), 'bp'))
    return x * np.minimum(1, t * 200) * np.minimum(1, (d - t) * 60)


CUTS = (2.5, 5, 7.5, 9.5, 12, 14, 16, 18)
# ouverture : le chrono, une nappe grave, le souffle
t = T(2.5)
pose(mus, (np.sin(2 * np.pi * note(29) * t) + .5 * grosse_basse(29, 2.5) * (t / 2.5) ** 2) * np.minimum(1, t * 3) * np.minimum(1, (2.5 - t) * 40), 0, .28)
for c in (0.02, 1.0):
    pose(fx, bip(880, .13), c, .24, 0, .35)
pose(fx, bip(1320, .42), 2.0, .27, 0, .35)
pose(fx, montee(1.4), .6, .20, 0, .2)
pose(mus, tom(62), 0, .8, 0, .3); pose(mus, tom(62), 1.0, .8, 0, .3)
# le rythme : 2,5 s à 18 s, toms de salle, clap, basse sale
k0 = 5
for b in range(5, 36):
    t0 = b / 2
    i = (b - 5) % 8
    pose(mus, grosse_caisse(), t0, .80 if i % 2 == 0 else .62)
    if i in (2, 6):
        pose(mus, grosse_caisse(), t0 + .25, .55)
    if i % 2 == 1:
        pose(mus, clap(), t0, .50, 0, .28)
    if i in (3, 7):
        for k, f in ((.125, 118), (.25, 96), (.375, 78)):
            pose(mus, tom(f), t0 + k, .42, (.4, 0, -.4)[int(k * 8) - 1], .2)
    for k in range(4):
        pose(mus, charley(.05 if k == 2 else .024), t0 + k / 8, .10 if k == 2 else .055, .25)
suite = [29, 29, 32, 27]
for j in range(16):
    t0 = 2.5 + j
    if t0 >= 18:
        break
    m = suite[(j // 2) % 4]
    for a_, d_, g in ((0, .34, 1), (.375, .11, .8), (.5, .22, .9), (.75, .11, .8), (.875, .11, .85)):
        if t0 + a_ < 17.95:
            pose(mus, grosse_basse(m + (12 if a_ in (.375, .875) else 0), d_), t0 + a_, .17 * g)
# la basse s'efface sous chaque grosse caisse
duck = np.ones(N)
for b in range(5, 36):
    duck *= 1 - .35 * np.exp(-np.maximum(tt - b / 2, 0) * 16) * (tt >= b / 2)
mus *= duck[:, None]
# bruitages calés sur l'image
for c in CUTS:
    pose(fx, souffle(.42, 500, 6000, .82), c - .35, .30, r=.1)
    pose(fx, metal(1.0, 1 + .06 * (c % 3)), c, .20, .1 * (-1) ** int(c), .35)
pose(fx, tom(54, .5) + .4 * np.pad(clic(), (0, len(T(.5)) - len(clic()))), 2.70, .75, 0, .25)      # le téléphone touche le sol
for c in (4.83, 6.54) + tuple(7.5 + k / 24 for k in (4, 13, 22, 31, 40)) + tuple(9.5 + k / 24 for k in (14, 18, 22, 26, 30, 38, 43, 48)):       # le doigt sur l'écran
    pose(fx, clic(), c, .42)
pose(fx, bip(1175, .07), 6.62, .10, 0, .3); pose(fx, bip(1568, .11), 6.70, .11, 0, .4)
pose(fx, souffle(.5, 700, 4500, .5), 12.40, .36, r=.2)                   # la carte sort de l'écran
for m, d in ((74, 0), (81, .09), (86, .18)):
    pose(fx, corde(m, .9, 5000), 12.85 + d, .10, 0, .6)
for k in range(14):                                                      # les compteurs qui montent
    pose(fx, clic(), 14.25 + k * .10, .10, .2); pose(fx, clic(), 16.25 + k * .10, .10, -.2)
pose(fx, souffle(1.7, 300, 3800, .5), 18.0, .32, r=.3)
pose(fx, montee(1.35), 18.15, .20, 0, .2)
pose(fx, impact(2.4), 19.5, .55, 0, .3); pose(fx, metal(2.0, .72), 19.5, .32, 0, .6); pose(mus, grosse_caisse(), 19.5, .9)
t = T(2.5)
for m in (29, 41, 48, 53):
    pose(mus, corde(m, 2.5, 900) * np.minimum(1, t * 60) * np.exp(-t * 1.1), 19.5, .13, 0, .4)
for c in (20.0, 20.5):
    pose(mus, tom(62), c, .45, 0, .4)

t = T(1.3)
ir = np.c_[rg.normal(size=len(t)), rg.normal(size=len(t))] * (np.exp(-t * 6) * np.minimum(1, t * 200))[:, None]
ir = filt(ir.T, (300, 6000), 'bp').T
w = np.c_[fftconvolve(rev[:, 0], ir[:, 0])[:N], fftconvolve(rev[:, 1], ir[:, 1])[:N]]
x = mus * .85 + fx + w * .045
x = filt(x.T, 34, 'hp').T
x = x - .38 * filt(x.T, 110, 'lp', 1).T + .35 * filt(x.T, (700, 5000), 'bp', 1).T
x = np.tanh(x * 1.3) / 1.05
x *= (np.minimum(1, tt * 200) * np.clip((21.97 - tt) / .9, 0, 1) ** .8)[:, None]
x *= .93 / np.abs(x).max()
sf.write(sys.argv[1], x, SR)
for a in range(0, 22, 2):
    y = x[a * SR:(a + 2) * SR]; S_ = np.abs(np.fft.rfft(y.mean(1))) ** 2; f = np.fft.rfftfreq(len(y), 1 / SR)
    print(f'{a:2d} s {20*np.log10(np.sqrt((y**2).mean())+1e-9):6.1f} dB', ' '.join(f'{S_[(f >= l) & (f < h)].sum() / S_.sum():.0%}' for l, h in ((0, 120), (120, 500), (500, 2500), (2500, 20000))))
