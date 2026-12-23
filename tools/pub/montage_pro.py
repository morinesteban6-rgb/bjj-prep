"""montage_pro.py <images> <titres> <son.wav> <sortie.mp4> [n° d'image de contrôle…] : coupes franches, titres, grain, son"""
import sys, os, subprocess, cv2, numpy as np
from PIL import Image, ImageFilter
from multiprocessing import Pool
IM, TX, SON, OUT = sys.argv[1:5]
W, H = (int(v) for v in os.environ.get('TAILLE', '1080x1920').split('x'))
IPS, N = 24, 528
COUPES = (60, 120, 180, 228, 288, 336, 384, 432)
# titre, première ligne, deuxième ligne, sortie (en images)
TITRES = [('chrono', 0, 24, 47), ('seance', 72, 78, 119), ('serie', 124, 130, 179), ('compet', 184, 190, 227), ('jjb', 232, 238, 287), ('cartes', 292, 298, 335), ('nutrition', 340, 346, 383), ('ceinture', 388, 394, 431)]
FIN = (468, 480, 492)
y, x = np.mgrid[-1:1:H * 1j, -1:1:W * 1j]
VIG = (1 - .30 * np.clip(x * x * .8 + y * y - .45, 0, 1))[..., None].astype(np.float32)
HAUT = (np.clip(1 - (y + 1) / .85, 0, 1) ** 1.2)[..., None].astype(np.float32)          # assombrit derrière le titre
img = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8'))
arr = lambda m: np.asarray(m, np.float32) / 255


def file_(a, d):
    """filé vertical : coup de caméra au moment de la coupe"""
    k = max(3, int(d * H) | 1)
    return cv2.blur(np.ascontiguousarray(a, np.float32), (1, k), borderType=cv2.BORDER_REPLICATE)


def titre(n):
    if n >= FIN[0]:
        return 'fin%d' % sum(n >= f for f in FIN), n - max(f for f in FIN if n >= f), 1
    for k, a, b, c in TITRES:
        if a <= n < c:
            return (k + ('2' if n >= b else '1')), n - (b if n >= b else a), 1
    return None


def image(n):
    m = Image.open(f'{IM}/{n:04d}.png').convert('RGB').resize((W, H), 1)
    a = arr(m.filter(ImageFilter.UnsharpMask(W / 1000, 30, 2)))
    f = arr(img(np.clip(a - .62, 0, 1)).resize((W // 4, H // 4)).filter(ImageFilter.GaussianBlur(W / 130)).resize((W, H), 2))
    a = (1 - (1 - a) * (1 - .55 * f)) * VIG
    for c in COUPES:
        d = n - c
        if -2 <= d < 2:
            a = file_(a, (.05, .14, .10, .03)[d + 2])
    t = titre(n)
    if t:
        a = a * (1 - .58 * HAUT) if n < FIN[0] else a * (1 - .66 * min(1, (n - FIN[0] + 1) / 4))
        q = Image.open(f'{TX}/{t[0]}.png').resize((W, H), 1)
        if n >= FIN[0] and n - FIN[0] < 4:                     # le nom claque, comme un tampon
            z = 1 + (.10, .04, .012, 0)[n - FIN[0]]
            q = q.resize((W, H), 2, box=((W - W / z) / 2, (H - H / z) * .42, W - (W - W / z) / 2, H - (H - H / z) * .58))
        q = arr(q)
        a = a * (1 - q[..., 3:]) + q[..., :3] * q[..., 3:]
    a = a * min(1, (N - 1 - n) / 8)
    a += np.random.default_rng(n).normal(0, .006, (H, W, 1)).astype(np.float32)
    return (np.clip(a, 0, 1) * 255 + .5).astype('uint8')


if __name__ == '__main__':
    if len(sys.argv) > 5:
        for n in map(int, sys.argv[5:]):
            Image.fromarray(image(n)).save(f'{OUT}-{n:04d}.png')
        sys.exit()
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(IPS), '-i', '-', '-i', SON, '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
                           '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'scale=out_color_matrix=bt709', '-c:a', 'aac', '-b:a', '192k', '-af', 'loudnorm=I=-14:TP=-1.2:LRA=11,aresample=44100', '-t', '22', '-movflags', '+faststart', OUT], stdin=subprocess.PIPE)
    with Pool(int(os.environ.get('FILS', 4))) as p:
        for a in p.imap(image, range(N), 2):
            ff.stdin.write(a.tobytes())
    ff.stdin.close()
    sys.exit(ff.wait())
