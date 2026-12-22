"""Squat au poids du corps : 24 images, jouées à la descente puis à la remontée. Usage : squat.py resolution echantillons image1,image2… [azimut]"""
import sys,math,time
import perso as P,bpy
from numpy.linalg import norm
V=P.V;N=46
def lisse(x):return x*x*x*(x*(6*x-15)+10)
def u(f):          # images 0 à 23 : la descente ; 24 à 46 : le même chemin en remontant
    x=(f if f<=23 else 46-f)/23
    return x*x*(3-2*x)
def pose(k):
    m=lambda a,b:a+(b-a)*k
    t=math.radians(m(6,88));ec=m(.16,-.02);c,s=math.cos(t),math.sin(t)
    d=P.unit(V(ec,-s,-c));p=d*.508
    # le bassin recule tôt, puis descend
    return {'by':m(.005,.225)+.02*math.sin(math.pi*k),'bz':m(.880,.415),'buste':tuple(m(0,a) for a in (30,38,40,20,8)),
     'pied':{'pos':(.165,.015,.085),'ouv':20,'genou':m(20,27)},
     'main':{'pos':tuple(p),'rel':1,'coude':(.15+.45*s,c,-s),'pouce':(0,-c,s),'avance':m(0,.045),'monte':m(-.012,.012)}}
if __name__=='__main__':
    t0=time.time();res,ech=int(sys.argv[1]),int(sys.argv[2]);im=[int(x) for x in sys.argv[3].split(',')];az=float(sys.argv[4]) if len(sys.argv)>4 else 35
    import os;D=os.path.dirname(os.path.abspath(P.__file__));os.makedirs(D+'/sq',exist_ok=True)
    arm=P.construire(h=.0045);sc=bpy.context.scene;sc.frame_start,sc.frame_end=0,N-1
    for f in range(N):
        M=P.poser(arm,pose(u(f)),f)
        if f in(0,12,23):print(f,'hanche z',round(M['thighL'][0][2],3),'genou',M['shinL'][0].round(3),'cheville',M['footL'][0].round(3))
    P.scene(res=res,ech=ech,azim=az,larg=2.05,cible=.86)
    if len(im)==1 or az==35:bpy.ops.wm.save_as_mainfile(filepath=f'{D}/squat_pdc.blend')
    for f in im:sc.frame_set(f);P.rendre(f'{D}/sq/{int(az):03d}-{f:02d}.png')
    print('fin',round(time.time()-t0,1))
