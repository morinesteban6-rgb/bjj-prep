"""Fabrique les deux planches de l'appli à partir des images « neutre » et « masque ».
Usage : planches.py id_exercice [dossier de sortie]"""
import glob,os,sys
from PIL import Image,ImageChops,ImageDraw,ImageFilter
D=os.path.dirname(os.path.abspath(__file__));ID=sys.argv[1];OUT=sys.argv[2] if len(sys.argv)>2 else D+'/../../assets/perso3d'
COLS,HAUT=6,400
C=[Image.open(f).convert('RGBA') for f in sorted(glob.glob(D+'/sq/neutre*.png'))]
M=[Image.open(f).convert('RGBA') for f in sorted(glob.glob(D+'/sq/masque*.png'))]
n=len(C);assert n==len(M)==24,(n,len(M));W=C[0].width
def ombre(k):
    o=Image.new('L',(W,W),0);d=ImageDraw.Draw(o);cx=W*.50+W*.03*k;y=W*.925;w=W*(.20+.07*k);h=W*.028
    d.ellipse((cx-w,y-h,cx+w,y+h),fill=int(120+35*k));o=o.filter(ImageFilter.GaussianBlur(W*.02))
    s=Image.new('RGBA',(W,W),(12,16,30,0));s.putalpha(o);return s
G=[]
for i,f in enumerate(C):
    x=i/(n-1);s=ombre(x*x*(3-2*x));s.alpha_composite(f);G.append(s)
# cadre commun à toutes les images, au plus près du perso
b=[g.getchannel('A').point(lambda a:255 if a>8 else 0).getbbox() for g in G]
b=(min(x[0] for x in b),min(x[1] for x in b),max(x[2] for x in b),max(x[3] for x in b))
h=HAUT;w=round((b[2]-b[0])*h/(b[3]-b[1]));R=-(-n//COLS)
col=Image.new('RGBA',(w*COLS,h*R));mas=Image.new('RGBA',(w*COLS,h*R*2),(255,255,255,0))
for i in range(n):
    p=((i%COLS)*w,(i//COLS)*h)
    col.paste(G[i].crop(b).resize((w,h),Image.LANCZOS),p)
    m=M[i].crop(b).resize((w,h),Image.LANCZOS)
    for j in (0,1):
        a=Image.new('RGBA',(w,h),(255,255,255,0));a.putalpha(ImageChops.multiply(m.getchannel(j),m.getchannel('A')));mas.paste(a,(p[0],p[1]+j*h*R))
os.makedirs(OUT,exist_ok=True)
col.save(f'{OUT}/{ID}-couleur.webp',quality=80,alpha_quality=80,method=6)
mas.save(f'{OUT}/{ID}-masque.webp',quality=40,alpha_quality=70,method=6)
print(f'{ID}: {{ cols: {COLS}, n: {n}, w: {w}, h: {h} }}',[os.path.getsize(f'{OUT}/{ID}-{k}.webp')//1024 for k in('couleur','masque')],'Ko')
