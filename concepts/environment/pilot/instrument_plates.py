"""Render station plates and camera calibration in the measuring rig's millimetre coordinates."""
import bpy, math, json, sys
from mathutils import Vector, Matrix
from pathlib import Path
root=Path(__file__).resolve().parents[3]
dest=root/'lab/tide/instrument';dest.mkdir(parents=True,exist_ok=True)
s=bpy.context.scene
rig=bpy.data.objects['Working shaft and indicator']
s.frame_set(1)
for name in ['Needle','SmallHand','Plunger','Shaft']:
    node=bpy.data.objects[name]
    for obj in [node,*node.children_recursive]: obj.hide_render=True
prefs=bpy.context.preferences.addons['cycles'].preferences
try:
    prefs.compute_device_type='OPTIX';prefs.refresh_devices()
    for dev in prefs.devices:dev.use=dev.type=='OPTIX'
    s.cycles.device='GPU' if any(dev.use for dev in prefs.devices) else 'CPU'
except Exception: pass
s.render.engine='CYCLES';s.cycles.samples=18;s.cycles.use_denoising=True
s.render.use_persistent_data=True;s.render.resolution_percentage=100
quality=sys.argv[-1]
width=840 if quality=='preview' else 1920
def near(name,local,target,lens):
    c=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,c);s.collection.objects.link(o)
    o.location=rig.matrix_world@Vector(local)
    aim=rig.matrix_world@Vector(target)
    o.rotation_euler=(aim-o.location).to_track_quat('-Z','Y').to_euler()
    c.lens=lens;c.clip_start=.001;c.clip_end=550
    c.dof.use_dof=True;c.dof.focus_distance=math.dist(local,target)/1000;c.dof.aperture_fstop=22 if name.startswith('Dial') else 17;c.dof.aperture_blades=9
    return o
def get(prefix):return next(o for o in s.objects if o.type=='CAMERA' and o.name.startswith(prefix))
poses={'hall':get('05 ·'),'whole':get('02 ·'),'contact':near('Contact in situ',(111,-267,205),(0,-44,161),88),'dial':near('Dial in situ',(49,-297,249),(0,-44,222),77)}
if quality=='water':
    exec(compile((Path(__file__).parent/'water_mattes.py').read_text('utf8'),'water_mattes.py','exec'))
    sys.exit(0)
cal={}
B=Matrix(((1,0,0,0),(0,0,1,0),(0,-1,0,0),(0,0,0,1)))
def cols(m):return [m[i][j] for j in range(4) for i in range(4)]
for key,cam in poses.items():
    if quality=='optics' and key not in ('contact','dial'):continue
    s.camera=cam;s.render.resolution_x=width;s.render.resolution_y=round(width*1912/3840) if key=='hall' else round(width*9/16)
    bpy.context.view_layer.update()
    m=B @ rig.matrix_world.inverted() @ cam.matrix_world
    a,r,q=m.decompose(); world=Matrix.LocRotScale(a,r,Vector((1,1,1)))
    deps=bpy.context.evaluated_depsgraph_get()
    proj=cam.calc_matrix_camera(deps,x=s.render.resolution_x,y=s.render.resolution_y)
    # Project in mm. Blender camera near/far are in metres.
    proj[2][3]*=1000
    cal[key]={'world':cols(world),'projection':cols(proj),'aspect':s.render.resolution_x/s.render.resolution_y}
    s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=96
    s.render.filepath=str(dest/(key+'.jpg'));bpy.ops.render.render(write_still=True)
if quality=='optics':sys.exit(0)
(dest/'cameras.json').write_text(json.dumps(cal,indent=1),'utf8')
# Capture the workshop for the moving steel and glass. +X right, +Z initially forward in Blender panorama.
for o in rig.children_recursive:o.hide_render=True
cam=near('Workshop reflections',(0,-44,175),(0,200,175),35)
cam.rotation_euler=(math.pi/2,0,0);cam.data.type='PANO';cam.data.panorama_type='EQUIRECTANGULAR'
s.camera=cam;s.render.resolution_x=1024;s.render.resolution_y=512
s.render.image_settings.file_format='HDR';s.render.filepath=str(dest/'workshop.hdr')
bpy.ops.render.render(write_still=True)
