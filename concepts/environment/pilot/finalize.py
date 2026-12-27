import bpy
s=bpy.context.scene
bpy.context.preferences.filepaths.save_version=0
s.camera=next(o for o in s.objects if o.type=='CAMERA' and o.name.startswith('05 ·'))
s.frame_set(1);s.render.resolution_x=3840;s.render.resolution_y=1912
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
bpy.ops.file.pack_all()
missing=[im.name for im in bpy.data.images if im.source=='FILE' and im.filepath and not im.packed_file]
if missing:raise RuntimeError(missing)
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
