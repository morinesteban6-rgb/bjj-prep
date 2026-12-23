"""barres.py <dossier> : ajoute la barre d'état iPhone à toutes les prises (.jpg)"""
import sys, glob, os
from multiprocessing import Pool
from PIL import Image, ImageDraw, ImageFont
def f(x):
    m = Image.open(x).convert('RGB'); k = m.width / 402
    if m.height / m.width > 2.1: return
    o = Image.new('RGB', (m.width, int(874 * k))); H = o.height - m.height
    o.paste(m.crop((0, 0, m.width, 2)).resize((m.width, H)), (0, 0)); o.paste(m, (0, H)); d = ImageDraw.Draw(o); R = lambda *v: tuple(a * k for a in v)
    d.rounded_rectangle(R(139, 13, 263, 50), 18.5 * k, fill=(0, 0, 0)); d.rounded_rectangle(R(340, 26, 367, 39), 4 * k, outline=(200, 200, 210), width=int(k)); d.rounded_rectangle(R(342, 28, 362, 37), 2 * k, fill='white')
    d.text(R(38, 22), '9:41', fill='white', font=ImageFont.load_default(17 * k)); o.save(x + '.tmp', 'JPEG', quality=93); os.replace(x + '.tmp', x)
if __name__ == '__main__':
    with Pool(4) as p: p.map(f, glob.glob(sys.argv[1] + '/*.jpg'))
