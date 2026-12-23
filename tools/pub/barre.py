# ajoute la barre d'état iPhone (heure, encoche) aux captures
import sys,glob,os
from PIL import Image,ImageDraw
O=os.path.dirname(os.path.abspath(__file__))
for f in glob.glob(O+'/e_*.png'):
    m=Image.open(f).convert('RGB');k=3;H=62*k
    o=Image.new('RGB',(m.width,874*k));top=m.crop((0,0,m.width,2)).resize((m.width,H));o.paste(top,(0,0));o.paste(m,(0,H))
    d=ImageDraw.Draw(o);cx=m.width//2;d.rounded_rectangle((cx-62*k,13*k,cx+62*k,50*k),19*k,fill=(0,0,0))
    x=m.width-62*k;d.rounded_rectangle((x,26*k,x+27*k,39*k),4*k,outline=(200,200,210),width=k);d.rounded_rectangle((x+2*k,28*k,x+22*k,37*k),2*k,fill='white')
    from PIL import ImageFont
    d.text((38*k,22*k),'9:41',fill='white',font=ImageFont.load_default(17*k))
    o.save(f.replace('/e_','/i_'))
