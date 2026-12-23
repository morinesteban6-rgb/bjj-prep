"""bande.py <dossier> <sortie> [largeur] : planche de contrôle"""
import sys,glob
from PIL import Image,ImageDraw
f=sorted(x for x in glob.glob(sys.argv[1]+'/*.png') if '.tmp.' not in x);w=int(sys.argv[3]) if len(sys.argv)>3 else 200;h=w*16//9;c=2000//w
o=Image.new('RGB',(c*w,-(-len(f)//c)*h))
for i,x in enumerate(f):
    m=Image.open(x).convert('RGB').resize((w,h));ImageDraw.Draw(m).text((6,6),x[-8:-4],fill='yellow');o.paste(m,(i%c*w,i//c*h))
o.save(sys.argv[2])
