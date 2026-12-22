"""Ajoute une ombre douce sous les pieds, puis monte la boucle animée (WebP transparent)."""
import glob
from PIL import Image,ImageDraw,ImageFilter
F=[Image.open(f).convert('RGBA') for f in sorted(glob.glob('sq/g045-*.png'))];n=len(F);assert n==24,n
W=F[0].width
def ombre(k):
    o=Image.new('L',(W,W),0);d=ImageDraw.Draw(o);cx=W*.50+W*.03*k;y=W*.925;w=W*(.20+.07*k);h=W*.028
    d.ellipse((cx-w,y-h,cx+w,y+h),fill=int(120+35*k));o=o.filter(ImageFilter.GaussianBlur(W*.02))
    s=Image.new('RGBA',(W,W),(12,16,30,0));s.putalpha(o);return s
G=[]
for i,f in enumerate(F):
    x=i/23;s=ombre(x*x*(3-2*x));s.alpha_composite(f);G.append(s)
seq=G+G[-2:0:-1];dur=[250]+[55]*22+[260]+[42]*22
seq[0].save('squat_pdc.webp',save_all=True,append_images=seq[1:],duration=dur,loop=0,quality=82,method=4,minimize_size=False)
pl=Image.new('RGBA',(W*4,W),(74,88,114,255))
for a,i in enumerate((0,8,15,23)):pl.alpha_composite(G[i],(a*W,0))
pl.convert('RGB').save('m.png');import os;print(os.path.getsize('squat_pdc.webp')//1024,'Ko',sum(dur)/1000,'s')
