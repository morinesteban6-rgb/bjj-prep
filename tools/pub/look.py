"""Images de style : look.py <a|b|c|d> sortie.png [largeur] [échantillons]"""
import os, sys
qui, sortie = sys.argv[1], sys.argv[2]
os.environ.update(dict(zip(('LARG', 'ECH'), sys.argv[3:5])))
from briques import *

if qui == 'a':          # le combattant, contre-jour, ceinture lumineuse en spirale
    tatami('#0e1024', 6)
    perso('garde', lac=-14)
    fond()
    lampe((-1.7, 1.7, 2.2), (0, 0, 1.3), .5, 420, CLAIR, 2.2)
    lampe((1.9, 1.5, 1.9), (0, 0, 1.2), .5, 230, (.50, .55, 1), 2.2)
    lampe((1.9, -1.9, 2.7), (0, 0, 1.4), .9, 26, (1, .88, .76))
    q = spirale((0, 0), 1.45, .62, .02, 2.0, 1.78, 215, pz=2.0)
    rubis(q, .085, (0, 1), 11, normale=lambda t, p: (p[0], p[1], .3))
    camera((.55, -2.75, .72), (.0, 0, 1.17), 40, (.05, -.25, 1.5), 2.8, -3)
elif qui == 'b':        # iPhone couché sur le tatami, au ras du sol, la ceinture passe autour
    tatami('#14162e', 1)
    perso(cacher=True)
    R = Matrix.Rotation(math.radians(20), 4, 'Z')
    tel('ceinture', Matrix.Translation((0, 0, .0044)) @ R, 1.7)
    co = [R @ Vector(q) for q in ((.10, .32, .055), (.075, .17, .030), (.062, .05, .016), (.052, -.045, .013), (.012, -.090, .012), (-.040, -.080, .013), (-.056, -.02, .015), (-.066, .05, .024), (-.050, .115, .040))]
    rubis([tuple(c) for c in co], .015, (0, 1), 9, normale=lambda t, p: (p[0] * 6, p[1] * 3, 1), fin=.0007)
    lampe((-.5, .5, .30), (0, 0, 0), .2, 4, CLAIR, .6)
    lampe((.5, .1, .45), (0, 0, 0), .25, 3.2, (1, .74, .52))
    camera((.055, -.205, .150), (-.002, .006, .008), 40, (0, .01, .008), 6.3, 8)
elif qui == 'c':        # iPhone géant debout, le perso devant
    tatami('#0e1024', 6)
    perso('idle', lac=-6)
    fond(z=1.7)
    s = 15.5
    R = Matrix.Rotation(math.radians(14), 4, 'Z') @ Matrix.Rotation(math.radians(90), 4, 'X')
    tel('accueil', Matrix.Translation((-.24, .62, .0748 * s + .01)) @ R @ Matrix.Scale(s, 4), 1.35)
    arm.location = (.60, -.55, 0)
    q = [(1.9, 1.6, .05), (1.55, .3, .08), (1.15, -1.05, .16), (.2, -1.25, .30), (-.75, -.55, .55), (-1.10, .55, .95), (-.5, 1.35, 1.5), (.55, 1.2, 2.0), (.80, .45, 2.42), (.1, .12, 2.62), (-.55, .15, 2.56)]
    rubis(q, .10, (0, 1), 10, normale=lambda t, p: (p[0] - .1, p[1] - .3, .4))
    lampe((-2.2, 1.9, 2.6), (.2, 0, 1.1), .6, 300, CLAIR, 2.2)
    lampe((2.4, .9, 2.2), (.6, -.5, 1.2), .5, 200, (1, .62, .40), 2)
    lampe((2.3, -2.6, 2.4), (.6, -.5, 1.3), 1.0, 45, (1, .94, .88))
    camera((.12, -4.7, .95), (.10, 0, 1.27), 47, (.55, -.6, 1.4), 5)
elif qui == 'd':        # fin : la ceinture forme l'anneau du logo autour de l'iPhone
    tatami('#0b0d1e', 6)
    perso(cacher=True)
    s = 10.8
    fond(z=1.6, f=.22)
    z = 1.5
    R = Matrix.Rotation(math.radians(-14), 4, 'Z') @ Matrix.Rotation(math.radians(94), 4, 'X')
    tel('accueil', Matrix.Translation((0, -.05, z)) @ R @ Matrix.Scale(s, 4), 1.4)
    a = np.radians(np.linspace(-90, 205, 50))
    q = np.c_[.92 * np.cos(a), .16 * np.sin(a * .5 + .8), z + .92 * np.sin(a)]
    rubis(q, .12, (0, 1), 10, normale=lambda t, p: (p[0], -.55, p[2] - z), fin=.006)
    lampe((-1.8, 1.4, 2.8), (0, 0, z), .5, 160, CLAIR, 1.6)
    lampe((2.2, .6, 2.0), (0, 0, z), .5, 90, (1, .66, .45), 1.6)
    lampe((0, 1.8, .9), (0, 1.2, 0), 1.6, 22, CLAIR)
    camera((0, -4.55, 1.3), (0, 0, 1.12), 46)
rendre(sortie)
