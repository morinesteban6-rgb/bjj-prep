"""montage_voix.py <décor.png> <écrans> <titres> <son.wav> <sortie.mp4> [n° d'image de contrôle…] : pub à voix off, calée sur les phrases (son.json)"""
import sys, os, json, subprocess, cv2, numpy as np
from multiprocessing import Pool
DEC, EC, TX, SON, OUT = sys.argv[1:6]
W, H, IPS = 1080, 1920, 24
PH = json.load(open(SON[:-4] + '.json'))
import soundfile as sf
SONDE, SR = sf.read(SON); SONDE = np.abs(SONDE).max(1)
N = int(len(SONDE) / SR * IPS)
deb = [round((a - .10) * IPS) for a, _ in PH]
D = cv2.imread(DEC)[..., :3].astype(np.float32) / 255
HD, WD = D.shape[:2]
x0, y0, x1, y1 = (v * s for v, s in zip(json.load(open(DEC[:-4] + '.json')), (WD, HD, WD, HD)))
LE, HE = 1005, round(1005 * 874 / 402)
# prise, première image à l'écran, zoom, point visé (en part du décor)
milieu = deb[4] + 60
SCENES = [('debut', 0, 1.00, .50), ('zone', deb[1], 1.07, .42), ('plan', deb[2], 1.04, .44), ('exo', deb[3], 1.13, .42), ('carnet', deb[4], 1.10, .43), ('progres', milieu, 1.05, .44), ('fatigue', deb[5], 1.12, .43), ('fatigue', deb[6], 1.0, .50)]
NB = {k: len([f for f in os.listdir(EC) if f.startswith(k + '_')]) for k, *_ in SCENES}
DEP = [0, 0, 0, 0, 0, 0, 0, NB['fatigue']]
FIN = deb[6]
doux = lambda x: (lambda k: k * k * k * (k * (6 * k - 15) + 10))(min(max(x, 0), 1))


def coupe(i, k):
    """l'instant le plus silencieux près de la part k de la phrase i"""
    a, b = PH[i]
    c = a + (b - a) * k; j0, j1 = int((c - .35) * SR), int((c + .35) * SR)
    e = np.convolve(SONDE[j0:j1], np.ones(int(.07 * SR)) / int(.07 * SR), 'same')
    m = len(e) // 12
    return (j0 + m + int(e[m:-m].argmin())) / SR


TITRES = []                                     # (image de début, de fin, nom)
j = 0
for i, parts in enumerate(((.42,), (), (.60,), (.62,), (.55,), ())):
    b = [PH[i][0] - .08] + [coupe(i, k) for k in parts] + [PH[i][1] + .25]
    for a_, b_ in zip(b, b[1:]):
        TITRES.append((round(a_ * IPS), round(b_ * IPS), f't{j}')); j += 1
ombre = (np.clip(1 - np.arange(H) / (H * .34), 0, 1) ** .8)[:, None, None].astype(np.float32)
y, x = np.mgrid[-1:1:H * 1j, -1:1:W * 1j].astype(np.float32)
VIG = (1 - .22 * np.clip(x * x * .8 + y * y - .5, 0, 1))[..., None]
MASQ = np.zeros((HE, LE), np.float32); r = round(LE * .0103 / .0665)
cv2.rectangle(MASQ, (r, 0), (LE - r, HE), 1, -1); cv2.rectangle(MASQ, (0, r), (LE, HE - r), 1, -1)
for cx, cy in ((r, r), (LE - r, r), (r, HE - r), (LE - r, HE - r)):
    cv2.circle(MASQ, (cx, cy), r, 1, -1, cv2.LINE_AA)


def lire(i, n):
    k, a, *_ = SCENES[i]
    m = min(max(n - a + DEP[i], 0), NB[k] - 1)
    return cv2.resize(cv2.imread(f'{EC}/{k}_{m:03d}.jpg'), (LE, HE), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


def calque(a, nom, op=1, dy=0):
    q = cv2.imread(f'{TX}/{nom}.png', -1).astype(np.float32) / 255
    if dy:
        q = cv2.warpAffine(q, np.float32([[1, 0, 0], [0, 1, dy]]), (W, H))
    al = q[..., 3:] * op
    return a * (1 - al) + q[..., :3] * al


def image(n):
    i = max(j for j, s in enumerate(SCENES) if n >= s[1])
    e = lire(i, n)
    d = n - SCENES[i][1]
    if i and d < 5:
        k = (d + 1) / 6
        e = e * k + lire(i - 1, n) * (1 - k)
    # caméra : va doucement d'un cadrage à l'autre, sans jamais s'arrêter
    s = SCENES[i]; p = SCENES[i - 1] if i else SCENES[0]
    k = doux(d / 26)
    z = p[2] + (s[2] - p[2]) * k + .00022 * d; v = p[3] + (s[3] - p[3]) * k
    t = n / IPS
    z *= 1.012; ox, oy = 2.2 * np.sin(t * .9) + 1.2 * np.sin(t * 2.3 + 1), 2.2 * np.sin(t * .7 + 2) + 1.1 * np.sin(t * 1.9)
    q = W / WD * z
    # même point de l'image fixe pendant le zoom
    A = np.float32([[q, 0, W / 2 - WD / 2 * q + ox], [0, q, H * v - HD * v * q + oy]])
    a = cv2.warpAffine(D, A, (W, H), flags=cv2.INTER_AREA if q < 1 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    kx, ky = (x1 - x0) / LE, (y1 - y0) / HE
    B = np.float32([[A[0, 0] * kx, 0, A[0, 0] * x0 + A[0, 2]], [0, A[1, 1] * ky, A[1, 1] * y0 + A[1, 2]]])
    # l'écran est réduit : on le rend 2 fois plus grand puis on moyenne
    G = lambda m: cv2.resize(cv2.warpAffine(m, np.float32([[2, 0, .5], [0, 2, .5]]) @ np.vstack([B, [0, 0, 1]]).astype(np.float32), (2 * W, 2 * H), flags=cv2.INTER_LINEAR), (W, H), interpolation=cv2.INTER_AREA)
    m = G(MASQ)[..., None]
    a = a * (1 - m) + (1 - (1 - np.clip(a, 0, 1) * .5) * (1 - G(e) * .98)) * m
    a = a * VIG
    if n >= FIN:
        k = doux((n - FIN + 2) / 9)
        a = (a * (1 - k) + cv2.GaussianBlur(a, (0, 0), 14) * k) * (1 - .72 * k)
        a = calque(a, 'fin2' if n >= deb[7] else 'fin1', min(1, (n - FIN + 1) / 5))
    else:
        a = a * (1 - .74 * ombre)
        for b0, b1, nom in TITRES:
            if b0 <= n < b1:
                k = min(1, (n - b0 + 1) / 4)
                a = calque(a, nom, k * min(1, (b1 - n) / 2), 16 * (1 - k) ** 2)
    a = a * min(1, (N - 1 - n) / 8)
    a = a + np.random.default_rng(n).normal(0, .005, (H, W, 1)).astype(np.float32)
    return (np.clip(a, 0, 1) * 255 + .5).astype('uint8')


if __name__ == '__main__':
    print(N, 'images', [(s[0], s[1]) for s in SCENES], TITRES)
    if len(sys.argv) > 6:
        for n in map(int, sys.argv[6:]):
            cv2.imwrite(f'{OUT}-{n:04d}.png', image(n))
        sys.exit()
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(IPS), '-i', '-', '-i', SON, '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p',
                           '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'scale=out_color_matrix=bt709', '-c:a', 'aac', '-b:a', '192k', '-af', 'acompressor=threshold=-20dB:ratio=3:attack=6:release=140:makeup=6dB,alimiter=limit=0.8,loudnorm=I=-14.5:TP=-1.2:LRA=11,aresample=44100', '-movflags', '+faststart', '-shortest', OUT], stdin=subprocess.PIPE)
    cv2.setNumThreads(1)
    with Pool(4) as p:
        for a in p.imap(image, range(N), 4):
            ff.stdin.write(a.tobytes())
    ff.stdin.close()
    sys.exit(ff.wait())
