#!/bin/bash
# aperçu de plusieurs exercices en parallèle, réunis dans une seule image : voir.sh sortie.png id1,id2,…
cd "$(dirname "$0")"; PY=${PY:-venv/bin/python}; o=$1; IFS=, read -ra L <<< "$2"; n=${#L[@]}
for p in 0 1 2 3; do l=""; for ((i=p;i<n;i+=4)); do l="$l,${L[i]}"; done; [ -n "$l" ] && FILS=1 $PY lot.py apercu ${l:1} 2>&1 | grep "RATE" & done; wait
$PY - "$o" "${L[@]}" <<'P'
import sys,os
from PIL import Image,ImageDraw
o,ids=sys.argv[1],sys.argv[2:];im=[(k,Image.open(f'sq/ap-{k}.png')) for k in ids if os.path.exists(f'sq/ap-{k}.png')]
x=y=h=0;pos=[];W=1900
for k,i in im:
    if x+i.width>W:x=0;y+=h+18;h=0
    pos.append((x,y));x+=i.width+8;h=max(h,i.height)
c=Image.new('RGB',(W,y+h+18),(30,34,46));d=ImageDraw.Draw(c)
for (k,i),(x,y) in zip(im,pos):c.paste(i,(x,y+14));d.text((x+2,y+1),k,fill='white')
c.save(o)
P
