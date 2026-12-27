"""Read back the packed scene and render the courtyard light probe and review panoramas."""
from pathlib import Path
import bpy,math,traceback
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
out=root/'build/art'
with (out/'pano.log').open('w') as log:
 try:
  bpy.ops.wm.open_mainfile(filepath=str(out/'Shikmona.blend'),load_ui=False)
  s=bpy.context.scene
  assets=[im for im in bpy.data.images if im.source=='FILE' and not im.packed_file]
  print('cameras',len([o for o in s.objects if o.type=='CAMERA']),'meshes',len(bpy.data.meshes),'unpacked',[i.name for i in assets],file=log,flush=True)
  assert not assets
  prefs=bpy.context.preferences.addons['cycles'].preferences
  prefs.compute_device_type='OPTIX';prefs.get_devices()
  for d in prefs.devices:d.use=d.type=='OPTIX'
  if any(d.use for d in prefs.devices):s.cycles.device='GPU'
  cam=s.camera;cam.data.type='PANO';cam.data.panorama_type='EQUIRECTANGULAR'
  s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG'
  s.render.image_settings.quality=92
  for name,x,y,z,dx,dz,width in [('court-probe',-28.54,4.18,-8.46,-1,0,1536),('entrance',-44.5,3.41,-8.46,1,0,4096),('breakwater',11.715,2,-1.95,.14,-.99,4096),('strand',25.7,2.56,-64,-.21,.98,4096)]:
   cam.location=(x,-z,y);cam.rotation_euler=Vector((dx,-dz,0)).to_track_quat('-Z','Y').to_euler()
   s.render.resolution_x=width;s.render.resolution_y=width//2;s.cycles.samples=12 if width<=1536 else 16
   s.render.filepath=str(out/(name+'.jpg'))
   bpy.ops.render.render(write_still=True)
   print('saved',name,file=log,flush=True)
 except Exception:traceback.print_exc(file=log)
