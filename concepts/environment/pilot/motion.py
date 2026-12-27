"""Render pilot animation from the assembled, packed .blend using its animated shot."""
import bpy,sys,random
from pathlib import Path
d=Path(__file__).resolve().parent
s=bpy.context.scene
s.render.engine='CYCLES'
pref=bpy.context.preferences.addons['cycles'].preferences
try:
    pref.compute_device_type='OPTIX';pref.refresh_devices()
    for device in pref.devices:device.use=device.type=='OPTIX'
    s.cycles.device='GPU' if any(x.use for x in pref.devices) else 'CPU'
except Exception:s.cycles.device='CPU'
s.render.use_persistent_data=True
s.cycles.samples=5;s.cycles.use_denoising=True;s.cycles.max_bounces=4
s.render.resolution_x=1280;s.render.resolution_y=720;s.render.resolution_percentage=100
s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=95
frames=d.parents[2]/'build'/'tide-atmosphere'
frames.mkdir(parents=True,exist_ok=True)
rng=random.Random(916)
for o in (ob for ob in s.objects if ob.name.startswith('Bead')):
    if rng.random()>.052:continue
    x,y,z=o.location
    start=rng.randint(3,194);travel=rng.uniform(.025,.095)
    o.keyframe_insert(data_path='location',frame=start)
    o.location.x+=rng.uniform(-.002,.002);o.location.z-=travel*.2
    o.keyframe_insert(data_path='location',frame=start+10)
    o.location.x+=rng.uniform(-.002,.002);o.location.z=max(.855,z-travel)
    o.keyframe_insert(data_path='location',frame=start+34)
s.frame_step=1
s.render.filepath=str(frames/'shot-')
s.frame_end=144
s.camera=next(o for o in s.objects if o.name.startswith('01 ·'))
if sys.argv[-1]=='probe':s.frame_end=3
bpy.ops.render.render(animation=True)
