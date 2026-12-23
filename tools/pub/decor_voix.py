"""Décor de la pub à voix off, vu de dessus : decor_voix.py <sortie.png>   (écran noir, incrusté ensuite par montage_voix.py ; écrit aussi sortie.json)"""
import sys, os, json
sortie = sys.argv[1]
os.environ.setdefault('PRISES', ''); os.environ.setdefault('LARG', '1296'); os.environ.setdefault('ECH', '48'); os.environ.setdefault('FILS', '4')
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pro.py')).read()
sys.argv = ['pro.py', '', '0', '0']
exec(src[:src.index('G = {}')])
from bpy_extras.object_utils import world_to_camera_view as vue
noir = bpy.data.images.new('noir', 4, 4); noir.pixels.foreach_set(np.tile([0, 0, 0, 1], 16).astype('f'))
tatami(dy=-.412)
telephone(noir, 0)
ceinture(MT((.031, .117, 0)) @ rot(150, 'Z'), '#0b0b0d', 4, .16, '#a80f16', 3)
soleil(128, 40, 2.5, pas=.15, plein=.055, dec=.03)
surface((.5, -.3, .8), (0, 0, 0), .5, .5, 3, (.72, .84, 1))
CAM.data.lens = 60
CAM.matrix_world = M = viser((0, .021, .352), (0, .021, 0))
CAM.rotation_quaternion = M.to_quaternion()
bpy.context.view_layer.update()
H = W * 16 // 9
z = .00833
C = [vue(sc, CAM, Vector((x * .0665 / 2, y * .1446 / 2, z))) for x, y in ((-1, 1), (1, -1))]
json.dump([C[0].x, 1 - C[0].y, C[1].x, 1 - C[1].y], open(sortie[:-4] + '.json', 'w'))
print('écran', [round(v * s) for v, s in zip((C[0].x, 1 - C[0].y, C[1].x, 1 - C[1].y), (W, H, W, H))])
sc.render.use_motion_blur = False
sc.render.image_settings.file_format = 'PNG'
sc.render.filepath = sortie
bpy.ops.render.render(write_still=True)
