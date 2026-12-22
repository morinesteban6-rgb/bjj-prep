import sys,time;t=time.time()
import perso as P,bpy
arm=P.construire(h=.0045);print('modele',round(time.time()-t,1))
P.poser(arm,P.DEBOUT)
res=int(sys.argv[1]) if len(sys.argv)>1 else 700
P.scene(res=res,ech=24,azim=0,larg=1.92);P.rendre(P.__file__.rsplit('/',1)[0]+'/debout-face.png');print('face',round(time.time()-t,1))
c=bpy.context.scene.camera
import math;from mathutils import Vector
def vise(az,cz,larg,haut):
    D=85/36*larg;a=math.radians(az);c.location=(math.sin(a)*D,-math.cos(a)*D,haut);c.rotation_euler=(Vector((0,0,cz))-c.location).to_track_quat('-Z','Y').to_euler()
D_=P.__file__.rsplit('/',1)[0]
vise(35,.88,1.92,1.15);P.rendre(D_+'/debout-34.png')
vise(22,1.60,.55,1.66);P.rendre(D_+'/debout-tete.png');bpy.data.objects['mainL'].hide_render=True;bpy.data.objects['poingL'].hide_render=False;vise(60,.86,.35,.95);c.location.x+=.35;P.rendre(D_+'/debout-poing.png')
bpy.ops.wm.save_as_mainfile(filepath=D_+'/perso.blend');print('fin',round(time.time()-t,1))
