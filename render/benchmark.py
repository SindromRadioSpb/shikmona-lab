"""Background only. Open the accepted plate without modifying the source .blend."""
import bpy, json, time, sys, traceback
from pathlib import Path
from mathutils import Vector
root=Path.cwd()
out=root/'build'/'bench'
out.mkdir(parents=True,exist_ok=True)
log=out/'progress.txt'
def note(s):
    with log.open('a',encoding='utf8') as f: print(s,file=f)
def run():
    bpy.ops.wm.open_mainfile(filepath=str(root/'render/plate.blend'))
    scene=bpy.context.scene
    cam=scene.camera
    prefs=bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type='OPTIX'
    prefs.refresh_devices()
    for dev in prefs.devices: dev.use=dev.type=='OPTIX'
    devices=[dev.name for dev in prefs.devices if dev.use]
    assert devices
    scene.cycles.device='GPU'
    scene.cycles.samples=12
    scene.cycles.use_denoising=True
    scene.eevee.taa_render_samples=12
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.image_settings.color_mode='RGB'
    scene.render.image_settings.compression=15
    scene.render.fps=30
    scene.render.use_persistent_data=True
    plate=bpy.data.objects['Plate']
    probe=[bpy.data.objects[n] for n in ['Ruby tip','Stylus','Head','Holder']]
    tip=probe[0].location.copy()
    start=[p.location.copy() for p in probe]
    alpha=plate.data.materials[0]
    shader=alpha.node_tree.nodes.get('Principled BSDF')
    zone=bpy.data.materials.new('Teaching overlay')
    zone.diffuse_color=(.02,.74,.36,1)
    bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=.003,depth=.008,location=(.015,.015,-.004))
    cylinder=bpy.context.object
    cylinder.data.materials.append(zone)
    def pose(name,t):
        cut=name=='section'
        cylinder.hide_render=not cut
        shader.inputs['Alpha'].default_value=.32 if cut else 1
        for p,pos in zip(probe,start):
            p.hide_render=cut
            p.location=pos+Vector((.00428*t*t*(3-2*t),0,-.006))
        if name=='wide': eye=(57+3*t,-92,85); target=(0,0,-2)
        elif cut: eye=(38+2*t,-14,16); target=(15,15,-4)
        else: eye=(21+2*t,1,30); target=(tip.x*1000,tip.y*1000,-1)
        cam.location=Vector(eye)*.001
        cam.rotation_euler=(Vector(target)*.001-cam.location).to_track_quat('-Z','Y').to_euler()
    motion='--motion' in sys.argv
    info=dict(version=bpy.app.version_string,device=devices,view=scene.view_settings.view_transform,
              samples=12,cyclesDenoise=True,compression=15,persistent=True,frames=[])
    filename=root/'checks'/('motion.json' if motion else 'benchmark.json')
    if filename.exists(): info=json.loads(filename.read_text())
    for engine in (['CYCLES' if '--cycles' in sys.argv else 'BLENDER_EEVEE'] if motion else ['BLENDER_EEVEE','CYCLES']):
        scene.render.engine=engine
        for w in ([3840] if motion else [1920,3840]):
            scene.render.resolution_x=w
            scene.render.resolution_y=w*9//16
            for name in (['macro'] if motion else ['warm','wide','section','macro']):
                for i in range(60 if motion else 1 if name=='warm' else 3):
                    f=('motion-%03d'%i if motion else f'{engine}-{w}-{name}-{i}')+'.png'
                    path=out/f
                    if path.exists() and any(r['file']==f for r in info['frames']): continue
                    pose('wide' if name=='warm' else name,i/59)
                    scene.render.filepath=str(path)
                    before=time.perf_counter()
                    bpy.ops.render.render(write_still=True)
                    row=dict(engine=engine,width=w,shot=name,file=f,seconds=round(time.perf_counter()-before,3),bytes=path.stat().st_size)
                    info['frames']=[r for r in info['frames'] if r['file']!=f]+[row]
                    filename.write_text(json.dumps(info,indent=2))
                    note(row)
    note('Complete')
try: run()
except Exception:
    note(traceback.format_exc())
    raise
