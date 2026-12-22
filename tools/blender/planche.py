import sys
from PIL import Image
o,*f=sys.argv[1:];a=[Image.open(x) for x in f];w=a[0].width
b=Image.new('RGBA',(w*len(a),a[0].height),(74,88,114,255))
for i,x in enumerate(a):b.alpha_composite(x.convert('RGBA'),(i*w,0))
b.convert('RGB').save(o)
