# rendu depuis squat_pdc.blend : rendu.py resolution echantillons azimut images [neutre|masque]
# neutre : tissu blanc, à teinter dans l'appli ; masque : kimono en rouge, ceinture en vert
import os
import sys,bpy,math
from mathutils import Vector
D=os.path.dirname(os.path.abspath(__file__));os.makedirs(D+'/sq',exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=D+'/squat_pdc.blend')
r,e,az=int(sys.argv[1]),int(sys.argv[2]),float(sys.argv[3]);sc=bpy.context.scene;c=sc.camera
sc.render.resolution_x=sc.render.resolution_y=r;sc.cycles.samples=e
L=1.95;B=85/36*L;a=math.radians(az);c.location=(math.sin(a)*B,-math.cos(a)*B,1.15);c.rotation_euler=(Vector((0,.03,.85))-c.location).to_track_quat('-Z','Y').to_euler()
mode=sys.argv[5] if len(sys.argv)>5 else 'g'
if mode=='neutre':
    for n,c_ in (('kimono',.80),('kimono_pantalon',.72),('col',.92),('ceinture',.88)):
        bpy.data.materials[n].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(c_,c_,c_,1)
if mode=='masque':
    sc.cycles.use_denoising=False
    for m in bpy.data.materials:
        if not m.node_tree:continue
        nt=m.node_tree;out=next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL');em=nt.nodes.new('ShaderNodeEmission')
        em.inputs[0].default_value=(1,0,0,1) if m.name in('kimono','kimono_pantalon','col') else (0,1,0,1) if m.name=='ceinture' else (0,0,0,1)
        nt.links.new(em.outputs[0],out.inputs['Surface'])
for f in map(int,sys.argv[4].split(',')):
    sc.frame_set(f);sc.render.filepath=f'{D}/sq/{mode}{int(az):03d}-{f:02d}.png';bpy.ops.render.render(write_still=True)
