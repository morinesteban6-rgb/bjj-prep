# rendu rapide depuis squat_pdc.blend : rendu.py resolution echantillons azimut images
import os
import sys,bpy,math
from mathutils import Vector
D=os.path.dirname(os.path.abspath(__file__));os.makedirs(D+'/sq',exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=D+'/squat_pdc.blend')
r,e,az=int(sys.argv[1]),int(sys.argv[2]),float(sys.argv[3]);sc=bpy.context.scene;c=sc.camera
sc.render.resolution_x=sc.render.resolution_y=r;sc.cycles.samples=e
L=1.95;B=85/36*L;a=math.radians(az);c.location=(math.sin(a)*B,-math.cos(a)*B,1.15);c.rotation_euler=(Vector((0,.03,.85))-c.location).to_track_quat('-Z','Y').to_euler()
for f in map(int,sys.argv[4].split(',')):
    sc.frame_set(f);sc.render.filepath=f'{D}/sq/g{int(az):03d}-{f:02d}.png';bpy.ops.render.render(write_still=True)
