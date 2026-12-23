"""montage.py <images> <textes> <son.wav> <sortie.mp4> [n° d'image de contrôle…] : éclat violet, transitions, textes, son"""
import sys, os, subprocess, numpy as np
from PIL import Image, ImageFilter
from multiprocessing import Pool
IM, TX, SON, OUT = sys.argv[1:5]
W, H, IPS, N = 1080, 1920, 24, 384
COUPES = (96, 168, 240, 288)
y, x = np.mgrid[-1:1:H * 1j, -1:1:W * 1j]
VIG = (1 - .28 * np.clip(x * x + y * y - .5, 0, 1))[..., None].astype(np.float32)
flou = lambda a, r: np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).resize((W // 4, H // 4)).filter(ImageFilter.GaussianBlur(r / 4)).resize((W, H), 2), np.float32) / 255


def zoom(a, f, n=16):
    """flou de zoom : on fonce dans l'image"""
    m, o = Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')), 0
    for i in range(n):
        k = 1 / (1 + f * i / (n - 1))
        w, h = W * k, H * k
        o = o + np.asarray(m.resize((W, H), 2, box=((W - w) / 2, (H - h) / 2, (W + w) / 2, (H + h) / 2)), np.float32) / 255
    return o / n


def image(n):
    m = Image.open(f'{IM}/{n:04d}.png').convert('RGB').resize((W, H), 1).filter(ImageFilter.UnsharpMask(1.6, 45, 2))
    a = np.asarray(m, np.float32) / 255
    lum = np.clip((a.max(2, keepdims=True) - .72) / .28, 0, 1) * np.clip((a[..., 2:] - a[..., 1:2] * 1.03) * 5, 0, 1)
    b = sum(flou(a * lum, W * r) * k for r, k in ((.008, .55), (.03, .45), (.09, .40))) * np.array([.62, .42, 1.], np.float32) * 1.5
    a = (1 - (1 - a) * (1 - np.clip(b, 0, 1))) * VIG
    for c in COUPES:
        d = n - c
        if -4 <= d < 0:
            a = zoom(a, (.05, .12, .25, .45)[d + 4])
        elif 0 <= d < 4:
            a = zoom(a, (.30, .16, .08, .03)[d])
        if -2 <= d < 5:                    # éclair violet au changement de plan
            e = {-2: .10, -1: .32, 0: .55, 1: .34, 2: .19, 3: .09, 4: .04}[d]
            a = 1 - (1 - a) * (1 - e * np.array([.50, .36, 1.], np.float32))
    for c in (60, 72, 312):                # petit choc sur les directs et sur le logo
        if 0 <= n - c < 3:
            a = zoom(a, (.045, .025, .01)[n - c], 14)
    a = 1 - (1 - np.clip(a, 0, 1)) ** (1 + 1.5 * max(0, 1 - n / 34))      # début plus clair : c'est la première seconde qui retient
    a = a * min(1, (n + 1) / 3) * min(1, (N - 1 - n) / 9)
    t = Image.open(f'{TX}/{n:04d}.png').convert('RGBA')
    q = np.asarray(t, np.float32) / 255
    k = q[..., 3:] * min(1, (N - 1 - n) / 9)
    a = a * (1 - k) + q[..., :3] * k
    a += np.random.default_rng(n).normal(0, .006, (H, W, 1)).astype(np.float32)      # grain fin : évite les bandes dans les dégradés
    return (np.clip(a, 0, 1) * 255 + .5).astype('uint8')


if __name__ == '__main__':
    if len(sys.argv) > 5:
        for n in map(int, sys.argv[5:]):
            Image.fromarray(image(n)).save(f'{OUT}-{n:04d}.png')
        sys.exit()
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(IPS), '-i', '-', '-i', SON, '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p',
                           '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'scale=out_color_matrix=bt709', '-c:a', 'aac', '-b:a', '192k', '-af', 'loudnorm=I=-14:TP=-1.2:LRA=11,aresample=44100', '-t', '16', '-movflags', '+faststart', OUT], stdin=subprocess.PIPE)
    with Pool(int(os.environ.get('FILS', 4))) as p:
        for a in p.imap(image, range(N), 2):
            ff.stdin.write(a.tobytes())
    ff.stdin.close()
    sys.exit(ff.wait())
