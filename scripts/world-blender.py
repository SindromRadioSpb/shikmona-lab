"""Build a metric, editable Blender scene from the evaluated Shikmona layers."""
import bpy,sys,json,numpy as np,math,traceback,time,struct,zlib
from pathlib import Path
from mathutils import Matrix,Vector
from mathutils.bvhtree import BVHTree
root=Path(__file__).resolve().parents[1]
out=root/'build/art'
lib=root/'lab/tide/harbor'
log=(out/'cycles.log').open('w',encoding='utf8')
def say(*a): print(*a,file=log,flush=True)
def read(r,k,n=3,dtype='f'):
 at,count=r[k]
 return np.frombuffer(blob,dtype=dtype,count=count,offset=at).reshape(-1,n)
def faces(r):
 return read(r,'faces',3,'i') if 'faces' in r else np.arange(r['positionData'][1]//3,dtype='i').reshape(-1,3)
def world(r):
 return np.array(r['world'],dtype='f').reshape(4,4).T
def bake():
 verts=[];tris=[];idx=0
 for r in rows:
  if r['group'] not in ['campus','passage','yard','palms','terrain'] or 'transforms' in r or r['alpha']<.8: continue
  if r['group']=='terrain' and r['texture']!='landscapeGround.jpg':continue
  if 'glass' in r['material'].lower() or r['name']=='Wave-worn_kurkar_apron':continue
  if r['group']=='palms' and 'colorData' in r:continue
  v=read(r,'positionData')@world(r)[:3,:3].T+world(r)[:3,3]
  fi=faces(r)
  sub=v[fi].mean(1)
  mask=(sub[:,0]>-94)&(sub[:,0]<30)&(abs(sub[:,2])<58)
  if mask.any():verts.append(v);tris.append(fi[mask]+idx);idx+=len(v)
 bvh=BVHTree.FromPolygons(np.vstack(verts).tolist(),np.vstack(tris).tolist(),all_triangles=True)
 say('BVH',idx)
 w,h=800,480
 dirs=[]
 for i in range(18):
  y=(i+.5)/18
  dirs.append(Vector((math.cos(i*2.4)*math.sqrt(1-y*y),y,math.sin(i*2.4)*math.sqrt(1-y*y))))
 xyz=np.zeros((h,w,3),dtype='uint8')
 for j in range(h):
  for i in range(w):
   x,z=i*.125-78+.0625,j*.125-36+.0625
   hit,normal,_,dist=bvh.ray_cast((x,3.18,z),(0,-1,0),3.5)
   if not hit or abs(normal.y)<.48:continue
   hit.y+=.045
   occ=0
   for direction in dirs:
    d=bvh.ray_cast(hit,direction,5.5)[3]
    if d is not None:occ+=1/(1+.9*d)
   roof=bvh.ray_cast(hit,(0,1,0),23)[3]
   xyz[j,i]=(int(255*min(1,occ/12)),224 if roof is not None else 0,max(1,min(255,round((hit.y+.25)*72))))
  if j%100==0:say('baked row',j)
 def chunk(t,data):return struct.pack('>I',len(data))+t+data+struct.pack('>I',zlib.crc32(t+data))
 data=b''.join(bytes(1)+row.tobytes() for row in xyz)
 png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(data,9))+chunk(b'IEND',b'')
 (lib/'court-light.png').write_bytes(png)
 say('baked',len(png))

def material(r):
 name=r['material'] or r['name']
 m=bpy.data.materials.new(name);m.use_nodes=True
 nodes=m.node_tree.nodes;link=m.node_tree.links.new
 def make(kind,x,y):
  obj=nodes.new('ShaderNode'+kind);obj.location=x,y;return obj
 bs=nodes.get('Principled BSDF');bs.location=(240,40)
 nodes.get('Material Output').location=(520,40)
 def bsval(k,v):bs.inputs[k].default_value=v
 def mix(a,b,strength,mode,x,y):
  node=make('MixRGB',x,y);node.blend_type=mode;node.inputs[0].default_value=strength
  for off,val in [(1,a),(2,b)]:
   if isinstance(val,tuple):node.inputs[off].default_value=val
   else:link(val,node.inputs[off])
  return node.outputs[0]
 base=(*r['base'],1)
 tex=r['texture']
 glass=any(n in name.lower() for n in ['glass','window','glazing','inland pane'])
 if glass:base=(.055,.095,.12,1)
 bsval('Roughness',.135 if glass else r.get('rough',.8))
 bsval('Metallic',.37 if glass else r.get('metal',0))
 if name=='Foliage':base=(.075,.096,.039,1)
 if name=='Bark':base=(.106,.069,.042,1)
 if 'colorData' in r:
  attr=make('VertexColor',-1050,420);attr.layer_name='Pigment'
  base=mix(base,attr.outputs[0],1,'MULTIPLY',-790,420)
 if 'transforms' in r and 'tints' in r:
  base=mix(base,make('ObjectInfo',-1070,540).outputs['Color'],1,'MULTIPLY',-790,600)
 if r.get('alpha',1)<1:bsval('Alpha',r['alpha'])
 geo=make('NewGeometry',-1400,-190)
 P=geo.outputs['Position']
 if tex and (lib/tex).is_file() and 'uvData' in r:
  im=make('TexImage',-1110,120);im.image=bpy.data.images.load(str(lib/tex),check_existing=True)
  if name=='Washed aggregate':base=(.54,.46,.36,1)
  if name=='IOLR / yard':base=(.32,.30,.26,1)
  elif tex=='landscapeGround.jpg':base=mix((.34,.295,.215,1),im.outputs[0],.57,'MULTIPLY',-550,310)
  else:base=mix(base,im.outputs[0],.88,'MULTIPLY',-550,310)
 def noise(scale,x,y):
  noise=make('TexNoise',x,y);noise.inputs['Scale'].default_value=scale;noise.inputs['Detail'].default_value=4.5
  link(P,noise.inputs['Vector']);return noise.outputs[0]
 if not glass and r.get('metal',0)<.4:
  fine=noise(96,-980,-680)
  macro=noise(1.17,-980,-310)
  stains=make('ValToRGB',-720,-310)
  stains.color_ramp.elements[0].position=.28
  stains.color_ramp.elements[0].color=(.45,.418,.361,1)
  stains.color_ramp.elements[1].position=.68
  link(macro,stains.inputs[0])
  base=mix(base,stains.outputs[0],.41,'MULTIPLY',-295,90)
  if 'IOLR /' in name or 'precast' in name.lower() or 'Washed' in name or 'asphalt' in name:
   tex=make('TexImage',-1090,830);tex.image=bpy.data.images.load(str(lib/'concrete_wall_006-diff.jpg'),check_existing=True)
   tex.projection='BOX';tex.projection_blend=.19
   scale=make('VectorMath',-1380,880);scale.operation='MULTIPLY'
   scale.inputs[1].default_value=(.38,.38,.24)
   link(P,scale.inputs[0]);link(scale.outputs[0],tex.inputs[0])
   base=mix(base,tex.outputs[0],.38,'MULTIPLY',-22,450)
  bump=make('Bump',-150,-410)
  bump.inputs['Strength'].default_value=.53
  bump.inputs['Distance'].default_value=.006
  link(fine,bump.inputs['Height']);link(bump.outputs[0],bs.inputs['Normal'])
  if name in ['Passage / spray tread','Washed aggregate','IOLR / yard','Yard · asphalt','Yard · paving','Terracotta inlay']:
   bsval('Coat Weight',.65)
   bsval('Coat Roughness',.085)
   link(macro,bs.inputs['Roughness'])
 if r['group']=='terrain' and 'colorData' in r and 'uvData' in r and read(r,'uvData',2)[:,1].min() < -1.1:
  # Preserve surveyed facade bay count and storey height, including stepped plots.
  uv=make('TexCoord',-1020,1050)
  frac=make('VectorMath',-790,1050);frac.operation='FRACTION';link(uv.outputs['UV'],frac.inputs[0])
  # Rectangular panes in facade UV coordinates.
  separate=make('SeparateXYZ',-520,1320);link(frac.outputs[0],separate.inputs[0])
  def inside(axis):
   center=make('Math',-270,1150+axis*220);center.operation='SUBTRACT'
   center.inputs[1].default_value=.5;link(separate.outputs[axis],center.inputs[0])
   test=make('Math',-60,1150+axis*220);test.operation='COMPARE';test.inputs[2].default_value=.289
   link(center.outputs[0],test.inputs[0]);return test.outputs[0]
  aperture=make('Math',150,1160);aperture.operation='MULTIPLY'
  link(inside(0),aperture.inputs[0]);link(inside(1),aperture.inputs[1])
  inner=mix(base,(.075,.093,.117,1),.45,'MIX',360,870)
  link(aperture.outputs[0],inner.node.inputs[0]);base=inner
 if isinstance(base,tuple):bsval('Base Color',base)
 else:link(base,bs.inputs['Base Color'])
 return m

def build():
 bpy.ops.wm.read_factory_settings(use_empty=True)
 s=bpy.context.scene
 s.render.engine='CYCLES'
 s.unit_settings.system='METRIC'
 s.cycles.use_denoising=True
 s.cycles.max_bounces=6;s.cycles.sample_clamp_indirect=4
 s.render.resolution_percentage=100
 s.render.resolution_x=1600;s.render.resolution_y=900;s.cycles.samples=32
 s.view_settings.exposure=.24;s.view_settings.view_transform='AgX'
 s.view_settings.look='AgX - Medium High Contrast'
 s.world=bpy.data.worlds.new('Haifa · winter sky');s.world.use_nodes=True
 sky=s.world.node_tree.nodes.new('ShaderNodeTexEnvironment')
 sky.image=bpy.data.images.load(str(lib/'selected-overcast.hdr'));sky.location=(-570,0)
 bg=s.world.node_tree.nodes.get('Background')
 bg.inputs[1].default_value=.76;s.world.node_tree.links.new(sky.outputs[0],bg.inputs[0])
 groups={}
 for k in ['campus','yard','passage','terrain','palms','shore','sea','cameras']:
  groups[k]=bpy.data.collections.new(k.title());s.collection.children.link(groups[k])
 basis=Matrix.Rotation(math.pi/2,4,'X')
 for i,r in enumerate(rows):
  verts=read(r,'positionData')
  ix=faces(r).reshape(-1)
  if not len(ix) or r['name'].startswith('Shingle_and_'):continue
  name=r['name']
  if name==r['group']:name=r['material'] or r['texture'] or name
  mesh=bpy.data.meshes.new(name)
  mesh.vertices.add(len(verts));mesh.vertices.foreach_set('co',verts.flatten())
  mesh.loops.add(len(ix));mesh.loops.foreach_set('vertex_index',ix)
  mesh.polygons.add(len(ix)//3);mesh.polygons.foreach_set('loop_start',np.arange(0,len(ix),3,dtype='i'))
  mesh.update(calc_edges=True)
  if 'uvData' in r:
   uv=read(r,'uvData',2)[ix].copy()
   if r.get('flip')==False:uv[:,1]=1-uv[:,1]
   uv*=r.get('scale',[1,1])
   if r['material']=='IOLR / yard':uv=verts[ix][:,[0,2]]*.54
   layer=mesh.uv_layers.new();layer.data.foreach_set('uv',uv.flatten())
  if 'colorData' in r:
   color=np.ones((len(verts),4),dtype='f');color[:,:3]=read(r,'colorData')
   attr=mesh.color_attributes.new(name='Pigment',domain='POINT',type='FLOAT_COLOR')
   attr.data.foreach_set('color',color.flatten())
  if 'normalData' in r and len(verts)<80000:
   mesh.polygons.foreach_set('use_smooth',np.ones(len(ix)//3,dtype='?'))
   mesh.normals_split_custom_set_from_vertices(read(r,'normalData').tolist())
  mesh.materials.append(material(r))
  transforms=read(r,'transforms',16).reshape(-1,4,4).transpose(0,2,1) if 'transforms' in r else [np.eye(4)]
  tints=read(r,'tints') if 'tints' in r else None
  for j,transform in enumerate(transforms):
   mat=world(r)@transform
   if 'transforms' in r and np.linalg.norm(mat[:3,3])>350:continue
   o=bpy.data.objects.new(name,mesh);groups[r['group']].objects.link(o)
   o.matrix_world=basis@Matrix(mat.tolist())
   if tints is not None:o.color=(*tints[j],1)
   if r['group'] in ['yard','campus'] and len(verts)<1800 and not 'transforms' in r and len(verts)>70 and 'glass' not in name.lower():
    bevel=o.modifiers.new('Edge catchlight','BEVEL');bevel.width=.009;bevel.segments=2;bevel.limit_method='ANGLE';bevel.angle_limit=.78
  if i%30==0:say(i,name,len(verts))
 # Distant game billboards would collapse edge-on in an offline render.
 # Reuse the real crown anchors on the terrain with small 3D canopies.
 import random
 from mathutils.kdtree import KDTree
 from mathutils import Euler
 import bmesh
 dem=next(r for r in rows if r['texture']=='landscapeGround.jpg')
 verts=read(dem,'positionData')
 lookup=KDTree(len(verts))
 for idx,(x,y,z) in enumerate(verts):lookup.insert((x,z,0),idx)
 lookup.balance()
 seed=random.Random(842)
 trees=[]
 for i in range(5):
  bm=bmesh.new()
  for j in range(8):
   ctr=Vector((seed.uniform(-.37,.37),seed.uniform(-.35,.35),seed.uniform(.32,.79)))
   bmesh.ops.create_icosphere(bm,subdivisions=2,radius=seed.uniform(.23,.38),matrix=Matrix.Translation(ctr))
  for v in bm.verts:v.co*=seed.uniform(.84,1.08)
  mesh=bpy.data.meshes.new('Coastal maquis')
  bm.to_mesh(mesh);bm.free()
  mesh.materials.append(material(dict(name='Carmel vegetation',material='',group='terrain',base=(.05+i*.014,.073+i*.015,.032+i*.009),texture='')))
  trees.append(mesh)
 anchors=json.loads((lib/'landscapePlants.json').read_text('utf8'))['crowns']
 for _ in range(840):anchors.append([seed.uniform(-570,-177),seed.uniform(-390,330),seed.uniform(2,5),2])
 for x,z,h,t in anchors:
  if math.hypot(x,z)>760 or math.hypot(x,z)<88:continue
  _,j,_=lookup.find((x,z,0))
  y=verts[j,1]
  if y<.9:continue
  loc=basis@Matrix(world(dem).tolist())@Vector((x,float(y)-.45,z))
  o=bpy.data.objects.new('Carmel shrub',seed.choice(trees));groups['terrain'].objects.link(o)
  o.location=loc;o.scale=(h*1.3,h*1.32,h);o.rotation_euler[2]=seed.random()*6.28
 # The optical simulation is renderer-specific. A multi-scale swell in Cycles
 # shares the sea datum and the real 3D intertidal shelf with the browser.
 v=np.sinh(np.linspace(-3.95,3.95,630))*36
 x,y=np.meshgrid(v,v)
 z=.055*np.sin(x*.69+y*.19+.48*np.sin(y*.68))+.024*np.cos(x*1.83-y*.41)+.016*np.sin(y*3.92+x*2.44)
 n=len(v);a=np.arange(n*n).reshape((n,n))[:-1,:-1].reshape(-1)
 mesh=bpy.data.meshes.new('Swell')
 mesh.from_pydata(np.stack((x,y,z),axis=-1).reshape(-1,3).tolist(),[],np.stack((a,a+1,a+n+1,a+n),axis=-1).tolist())
 mesh.polygons.foreach_set('use_smooth',np.ones(len(a),dtype='?'))
 ocean=bpy.data.objects.new('Mediterranean',mesh);groups['sea'].objects.link(ocean)
 m=bpy.data.materials.new('Wind on the water');m.use_nodes=True
 nt=m.node_tree;bs=nt.nodes.get('Principled BSDF')
 bs.inputs['Base Color'].default_value=(.017,.077,.09,1)
 bs.inputs['IOR'].default_value=1.333;bs.inputs['Roughness'].default_value=.105
 bs.inputs['Transmission Weight'].default_value=.23
 noise=nt.nodes.new('ShaderNodeTexNoise');noise.location=(-660,80)
 geo=nt.nodes.new('ShaderNodeNewGeometry');geo.location=(-920,80)
 nt.links.new(geo.outputs['Position'],noise.inputs['Vector'])
 noise.inputs['Scale'].default_value=4.1;noise.inputs['Detail'].default_value=5
 bump=nt.nodes.new('ShaderNodeBump');bump.location=(-330,80)
 bump.inputs['Distance'].default_value=.044;bump.inputs['Strength'].default_value=.4
 nt.links.new(noise.outputs[0],bump.inputs['Height']);nt.links.new(bump.outputs[0],bs.inputs['Normal'])
 # Wind-driven flecks on the swell.
 foam=nt.nodes.new('ShaderNodeValToRGB');foam.location=(-340,-480)
 foam.color_ramp.elements[0].position=.647;foam.color_ramp.elements[0].color=(.022,.085,.098,1)
 foam.color_ramp.elements[1].position=.83;foam.color_ramp.elements[1].color=(.62,.685,.68,1)
 nt.links.new(noise.outputs[0],foam.inputs[0]);nt.links.new(foam.outputs[0],bs.inputs['Base Color'])
 mesh.materials.append(m)
 sun=bpy.data.lights.new('Cloud break','SUN');sun.energy=1.52;sun.angle=.18;sun.color=(1,.896,.78)
 ob=bpy.data.objects.new('Cloud break',sun);groups['sea'].objects.link(ob)
 ob.rotation_euler=Vector((.78,-.58,-1.25)).to_track_quat('-Z','Y').to_euler()
 def camera(name,eye,target,fov):
  c=bpy.data.cameras.new(name);c.clip_start=.035;c.clip_end=6500
  c.lens=36/(2*math.tan(math.radians(fov)/2)*16/9)
  cam=bpy.data.objects.new(name,c);groups['cameras'].objects.link(cam)
  cam.location=basis@Vector(eye)
  cam.rotation_euler=(basis@Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler()
  return cam
 import re
 for key,eye,aim,fov in re.findall(r'(\w+):\{eye:(\[.*?\]),target:(\[.*?\]),fov:([\d.]+)',(lib/'viewpoints.ts').read_text('utf8')):
  camera(key,json.loads(eye),json.loads(aim),float(fov))
 s.camera=camera('01 Court',(-52,3.41,-8.46),(-24,6,-8.46),54)
 camera('02 Landing',(-39,4.34,-8.46),(-20,5,-8.46),56)
 camera('03 Parking',(-36,4.34,-8.46),(-64,3.5,-8.46),55)
 camera('04 Underneath',(12.08,2,-5.8),(13,1.7,-13),63)
 camera('05 Steps',(-44,3.41,-8.46),(-24,5.2,-8.46),58)
 camera('06 Court return',(-38,3.34,-13),(-22,5,-8),55)
 bpy.context.view_layer.update()
 bpy.ops.file.pack_all()
 say('objects',len(bpy.data.objects),'faces',sum(len(m.polygons) for m in bpy.data.meshes))
 bpy.ops.wm.save_as_mainfile(filepath=str(out/'Shikmona.blend'),compress=True)
 say('saved')
 if '--render' in sys.argv:
  prefs=bpy.context.preferences.addons['cycles'].preferences
  prefs.compute_device_type='OPTIX';prefs.get_devices()
  for d in prefs.devices:
   d.use=d.type=='OPTIX';say(d.name,d.type,d.use)
  if any(d.use for d in prefs.devices):s.cycles.device='GPU'
  s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=95
  s.render.resolution_percentage=90;s.cycles.samples=16
  bpy.app.handlers.render_stats.append(lambda *a:say(str(a)[:100]))
  for cam in ['01 Court','04 Underneath','piers','05 Steps','rear','03 Parking','aerial']:
   say('render',cam)
   s.camera=bpy.data.objects[cam];s.render.filepath=str(out/(cam+'.jpg'))
   bpy.ops.render.render(write_still=True)
try:
 rows=json.loads((out/'geometry.json').read_text('utf8'))
 blob=(out/'geometry.bin').read_bytes()
 if '--bake' in sys.argv:bake()
 if '--bake' not in sys.argv or '--render' in sys.argv:build()
except Exception:traceback.print_exc(file=log)
finally:log.close()
