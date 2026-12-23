#!/bin/bash
# rendu.sh largeur echantillons : les 4 images, puis éclat lumineux
cd "$(dirname "$0")"; PY=${PY:-../blender/venv/bin/python}; L=${3:-"a b c d"}
for q in $L; do FILS=${FILS:-1} $PY look.py $q $PWD/t_$q.png $1 $2 2>&1 | grep -iE "error|line |Trace" | tail -5 & done; wait
$PY - $L <<'P'
import sys,numpy as np
from PIL import Image,ImageFilter
L=sys.argv[1:];I=[]
for q in L:
    m=Image.open(f't_{q}.png').convert('RGB');a=np.asarray(m,np.float32)/255;w=m.width
    lum=np.clip((a.max(2,keepdims=True)-.72)/.28,0,1)*np.clip((a[...,2:]-a[...,1:2]*1.03)*5,0,1)   # seulement la lumière violette
    b=0
    for r,k in((.008,.55),(.03,.45),(.09,.40)):
        g=Image.fromarray((np.clip(a*lum,0,1)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(w*r));b=b+np.asarray(g,np.float32)/255*k*np.array([.62,.42,1.])*1.5
    o=1-(1-a)*(1-np.clip(b,0,1))
    y,x=np.mgrid[-1:1:a.shape[0]*1j,-1:1:a.shape[1]*1j];o*=(1-.28*np.clip(x*x+y*y-.5,0,1))[...,None]
    m=Image.fromarray((np.clip(o,0,1)*255).astype('uint8'));m.save(f'l_{q}.png');I.append(m.resize((400,711)))
o=Image.new('RGB',(410*len(I),711))
for i,m in enumerate(I):o.paste(m,(i*410,0))
o.save('t.png')
P
