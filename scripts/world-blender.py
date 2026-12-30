"""Build a metric, editable Blender scene from the evaluated Shikmona layers."""
import bpy,sys,json,numpy as np,math,traceback,time,struct,zlib
from pathlib import Path
from mathutils import Matrix,Vector
from mathutils.bvhtree import BVHTree
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'scripts'))
from world_botany import plant_points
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
  if 'glass' in r['material'].lower() or r['name'] in ['Wave-worn_kurkar_apron','Yard · wire']:continue
  if r['group']=='palms' and 'colorData' in r:continue
  v=read(r,'positionData')@world(r)[:3,:3].T+world(r)[:3,3]
  fi=faces(r)
  sub=v[fi].mean(1)
  mask=(sub[:,0]>-94)&(sub[:,0]<30)&(abs(sub[:,2])<58)
  if mask.any():verts.append(v);tris.append(fi[mask]+idx);idx+=len(v)
 bvh=BVHTree.FromPolygons(np.vstack(verts).tolist(),np.vstack(tris).tolist(),all_triangles=True)
 say('BVH',idx)
 density=14
 w,h=100*density,60*density
 dirs=[]
 rays=24
 for i in range(rays):
  y=(i+.5)/rays
  dirs.append(Vector((math.cos(i*2.4)*math.sqrt(1-y*y),y,math.sin(i*2.4)*math.sqrt(1-y*y))))
 xyz=np.zeros((h,w,3),dtype='uint8')
 for j in range(h):
  for i in range(w):
   x,z=(i+.5)/density-78,(j+.5)/density-36
   hit,normal,_,dist=bvh.ray_cast((x,3.18,z),(0,-1,0),3.5)
   if not hit or abs(normal.y)<.48:continue
   hit.y+=.045
   occ=0
   for direction in dirs:
    d=bvh.ray_cast(hit,direction,5.5)[3]
    if d is not None:occ+=1/(1+.9*d)
   roof=bvh.ray_cast(hit,(0,1,0),23)[3]
   xyz[j,i]=(int(255*min(1,occ/(rays*.67))),224 if roof is not None else 0,max(1,min(255,round((hit.y+.25)*72))))
  if j%100==0:say('baked row',j)
 # A porous canopy cuts only a fraction of the sky. Bin the leaf
 # anchors in the same grid as the BVH for a soft basal shadow.
 plants=np.zeros((h,w),dtype='f')
 for row in rows:
  if 'transforms' not in row or not row.get('cutout') or row['group'] not in ['palms','yard','campus']:continue
  sites=world(row)@read(row,'transforms',16).reshape(-1,4,4).transpose(0,2,1)
  for mat in sites:
   x0,z0=(mat[0,3]+78)*density,(mat[2,3]+36)*density
   if not (0<=x0<w and 0<=z0<h):continue
   grid_z,grid_x=np.ogrid[:h,:w]
   a,b=int(z0),int(x0)
   r=round(1.3*density)
   i,j=slice(max(0,a-r),a+r+1),slice(max(0,b-r),b+r+1)
   kernel=np.exp(-.065*(8/density)**2*((grid_z[i]-z0)**2+(grid_x[:,j]-x0)**2))
   plants[i,j]+=kernel
 strength=1-np.exp(-.43*plants)
 xyz[:,:,0]=255-(255-xyz[:,:,0].astype('f'))*(1-.44*strength)
 # A light cone, not a point shadow. Soften occlusion and rain shelter
 # only. Preserve the metric height code in B for discontinuity tests.
 field=xyz[:,:,:2].astype('f')
 for axis in [0,1]:
  field=(np.roll(field,1,axis)+2*field+np.roll(field,-1,axis))*.25
 xyz[:,:,:2]=np.rint(field).astype('uint8')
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
 if name=='Entrance · sheltered light':
  bsval('Emission Color',(1,.73,.43,1));bsval('Emission Strength',3.9)
 if r.get('cutout') and (lib/r['cutout']).is_file():
  opacity=make('TexImage',-490,-995)
  opacity.image=bpy.data.images.load(str(lib/r['cutout']),check_existing=True)
  opacity.image.colorspace_settings.name='Non-Color'
  threshold=make('Math',-170,-940);threshold.operation='GREATER_THAN';threshold.inputs[1].default_value=.36
  link(opacity.outputs[0],threshold.inputs[0]);link(threshold.outputs[0],bs.inputs['Alpha'])
  bsval('Subsurface Weight',.014)
 if glass:
  base=(.064,.098,.11,1)
  bsval('Coat Weight',.54);bsval('Coat Roughness',.085)
 if name.endswith('_Paint') or name.endswith('_Metal'):
  bsval('Coat Weight',.68);bsval('Coat Roughness',.137)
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
  if tex=='foliage.png':
   mask=make('Math',-560,-970);mask.operation='GREATER_THAN'
   mask.inputs[1].default_value=.29
   link(im.outputs['Alpha'],mask.inputs[0])
   link(mask.outputs[0],bs.inputs['Alpha'])
  if name=='Washed aggregate':base=(1.31,1.18,.935,1)
  if name=='IOLR / yard':base=(.42,.39,.34,1)
  elif tex=='landscapeGround.jpg':base=mix((.34,.295,.215,1),im.outputs[0],.57,'MULTIPLY',-550,310)
  else:base=mix(base,im.outputs[0],.88,'MULTIPLY',-550,310)
 def noise(scale,x,y):
  noise=make('TexNoise',x,y);noise.inputs['Scale'].default_value=scale;noise.inputs['Detail'].default_value=4.5
  link(P,noise.inputs['Vector']);return noise.outputs[0]
 if 'tiles' not in r and not r.get('cutout') and not glass and r.get('metal',0)<.4 and not name.endswith('_Paint') and not name.startswith('Hedge') and name!='Bermuda grass':
  fine=noise(96,-980,-680)
  macro=noise(1.17,-980,-310)
  stains=make('ValToRGB',-720,-310)
  stains.color_ramp.elements[0].position=.28
  stains.color_ramp.elements[0].color=(.45,.418,.361,1)
  stains.color_ramp.elements[1].position=.68
  link(macro,stains.inputs[0])
  base=mix(base,stains.outputs[0],.41,'MULTIPLY',-295,90)
  if 'IOLR /' in name or 'precast' in name.lower() or 'Washed' in name or 'asphalt' in name:
   tex=make('TexImage',-1090,830);tex.image=bpy.data.images.load(str(lib/'campus-cast.jpg'),check_existing=True)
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
 # Project formwork in metres, including the side returns of the same pour.
 if name in ['Marine aggregate precast','IOLR / facade','IOLR / panel','IOLR / concrete','IOLR / spandrel','IOLR / under','Salt stained limewash','Yard · concrete','Yard · render','Passage / limewash','Passage / precast']:
  panel=make('TexImage',-1180,1680)
  panel.image=bpy.data.images.load(str(out/'shutter.jpg'),check_existing=True)
  panel.projection='BOX';panel.projection_blend=.035
  metric=make('VectorMath',-1480,1680);metric.operation='MULTIPLY'
  metric.inputs[1].default_value=(1/10.8,1/10.8,1/6.4)
  link(P,metric.inputs[0]);link(metric.outputs[0],panel.inputs[0])
  base=mix(base,panel.outputs[0],.62,'MIX',-14,820)
  if name=='Marine aggregate precast':
   castBump=make('Bump',-340,1660);castBump.inputs['Distance'].default_value=.025
   castBump.inputs['Strength'].default_value=.44
   link(panel.outputs[0],castBump.inputs['Height']);link(castBump.outputs[0],bs.inputs['Normal'])
 if name in ['Washed aggregate','Yard · asphalt','Yard · paving','IOLR / yard','Passage / spray tread']:
  grime=make('TexImage',-1240,1670)
  grime.image=bpy.data.images.load(str(lib/'entry-weather.jpg'),check_existing=True)
  grime.image.colorspace_settings.name='Non-Color'
  grainP=make('VectorMath',-1510,1680);grainP.operation='MULTIPLY'
  grainP.inputs[1].default_value=(.137,.137,.33)
  link(P,grainP.inputs[0]);link(grainP.outputs[0],grime.inputs['Vector'])
  drop=make('SeparateColor',-915,1650)
  link(grime.outputs[0],drop.inputs[0])
  runoff=make('ValToRGB',-621,1640);runoff.color_ramp.elements[0].position=.32
  runoff.color_ramp.elements[0].color=(.084,.072,.054,1)
  runoff.color_ramp.elements[1].position=.70
  runoff.color_ramp.elements[1].color=(.92,.88,.80,1)
  link(drop.outputs[1],runoff.inputs[0])
  base=mix(base,runoff.outputs[0],.58,'MULTIPLY',-155,988)
  link(runoff.outputs[0],bs.inputs['Roughness'])
  link(drop.outputs[2],bs.inputs['Coat Roughness'])
 if name!='Marine aggregate precast' and r.get('normal') and (lib/r['normal']).is_file() and 'uvData' in r and not glass:
  normalTex=make('TexImage',-912,-1240);normalTex.image=bpy.data.images.load(str(lib/r['normal']),check_existing=True)
  normalTex.image.colorspace_settings.name='Non-Color'
  relief=make('NormalMap',-265,-1210);relief.inputs['Strength'].default_value=.46
  link(normalTex.outputs[0],relief.inputs['Color']);link(relief.outputs['Normal'],bs.inputs['Normal'])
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
 # The projected maps transfer the site's albedo from the interactive
 # renderer, not its illumination. RGB is decoded from sRGB by Blender.
 earth=tex=='landscapeGround.jpg'
 paving=name in ['IOLR / yard','Washed aggregate','Yard · asphalt','Yard · paving','Root bed','Yard · soil','Terracotta inlay']
 if (paving or earth) and (out/'surfaces.json').exists():
  for number,(key,u,v,size,_) in enumerate(reversed(json.loads((out/'surfaces.json').read_text()))):
   if (key=='yard')!=paving:continue
   if not (out/f'surface-{key}.jpg').exists():raise FileNotFoundError(key)
   proj=make('VectorMath',-1520,2040+360*number);proj.operation='MULTIPLY_ADD'
   proj.inputs[1].default_value=(1/size,1/size,0)
   proj.inputs[2].default_value=(-u/size,1+v/size,0)
   link(P,proj.inputs[0])
   plate=make('TexImage',-1230,2040+360*number);plate.extension='CLIP'
   plate.image=bpy.data.images.load(str(out/f'surface-{key}.jpg'),check_existing=True)
   link(proj.outputs[0],plate.inputs['Vector'])
   merged=mix(base,plate.outputs[0],1,'MIX',-325,2040+360*number)
   link(plate.outputs['Alpha'],merged.node.inputs[0]);base=merged
  if earth:
   # Reintroduce sand grain below the area represented by a plate pixel.
   # One copy in metres and a second, rotated frequency break up repeats.
   for j,(factor,angle) in enumerate([(.354,0),(.703,1.17)]):
    uv=make('VectorRotate',-1710,3820+440*j);uv.rotation_type='Z_AXIS'
    uv.inputs['Angle'].default_value=angle
    link(P,uv.inputs['Vector'])
    scale=make('VectorMath',-1390,3820+440*j);scale.operation='SCALE'
    scale.inputs['Scale'].default_value=factor;link(uv.outputs[0],scale.inputs[0])
    grain=make('TexImage',-1140,3820+440*j)
    grain.image=bpy.data.images.load(str(out/'shell-grain.png'),check_existing=True)
    grain.image.colorspace_settings.name='Non-Color';link(scale.outputs[0],grain.inputs[0])
    base=mix(base,grain.outputs[0],.66-j*.25,'OVERLAY',-290,3820+440*j)
   height=make('SeparateXYZ',-1180,4670);link(P,height.inputs[0])
   edge=make('MapRange',-850,4670)
   edge.inputs['From Min'].default_value=.015;edge.inputs['From Max'].default_value=.47
   edge.inputs['To Min'].default_value=1;edge.inputs['To Max'].default_value=0
   link(height.outputs[2],edge.inputs['Value'])
   dark=mix(base,(.46,.52,.56,1),1,'MULTIPLY',-390,4670)
   link(edge.outputs[0],dark.node.inputs[0]);base=dark
   texture=make('TexImage',-1000,3420)
   texture.image=bpy.data.images.load(str(out/'shell-height.png'),check_existing=True)
   texture.image.colorspace_settings.name='Non-Color'
   scale=make('VectorMath',-1320,3420);scale.operation='MULTIPLY'
   scale.inputs[1].default_value=(.354,.354,0);link(P,scale.inputs[0]);link(scale.outputs[0],texture.inputs[0])
   power=make('SeparateColor',-745,3420)
   link(texture.outputs[0],power.inputs[0])
   variation=make('Bump',-340,3420)
   variation.inputs['Distance'].default_value=.012
   variation.inputs['Strength'].default_value=.62
   link(power.outputs[2],variation.inputs['Height'])
   link(variation.outputs['Normal'],bs.inputs['Normal'])
 if isinstance(base,tuple):bsval('Base Color',base)
 else:link(base,bs.inputs['Base Color'])
 return m

def linked_cover(r):
 """Collapse the cheap instanced layers into one array per atlas, preserving
 every anchored transform and UV variant. Big meshes stay editable instances."""
 transforms=read(r,'transforms',16).reshape(-1,4,4).transpose(0,2,1)
 positions=read(r,'positionData')
 count=len(positions)
 # Screen-space vegetation is independent of the azimuth of the viewer.
 # Retain real positions, use the same crossed sprays and per-instance tiles.
 limit=520
 mats=world(r)@transforms
 keep=np.isfinite(mats).all(axis=(1,2)) & (np.linalg.norm(mats[:,:3,3],axis=1)<limit)
 mats=mats[keep]
 if not len(mats):return None
 vertices=(positions@mats[:,:3,:3].transpose(0,2,1))+mats[:,None,:3,3]
 tri=faces(r)[None,:,:]+count*np.arange(len(mats),dtype='i')[:,None,None]
 color=np.ones((len(mats),count,3),dtype='f')
 if 'colorData' in r:color*=read(r,'colorData')
 if 'tints' in r:color*=read(r,'tints')[keep,None,:]
 coords=None
 if 'uvData' in r:
  coords=np.tile(read(r,'uvData',2)[None,:,:],(len(mats),1,1))
 norm=None
 if 'normalData' in r and count<=300:
  basis=mats[:,:3,:3]
  norm=read(r,'normalData')@np.linalg.pinv(basis)
  norm/=np.maximum(1e-6,np.linalg.norm(norm,axis=-1,keepdims=True))
 return (vertices.reshape(-1,3),tri.astype('i').reshape(-1),color.reshape(-1,3),None if coords is None else coords.reshape(-1,2),None if norm is None else norm.reshape(-1,3))

def marine_air():
 # Aerial perspective for primary rays only, with no extra volume bounces.
 for m in bpy.data.materials:
  if not m.use_nodes:continue
  nt=m.node_tree
  output=nt.nodes.get('Material Output')
  if not output or not output.inputs['Surface'].links:continue
  start=output.inputs['Surface'].links[0].from_socket
  def node(name,x,y):
   o=nt.nodes.new('ShaderNode'+name);o.location=(x,y);return o
  path=node('LightPath',380,-1380)
  air=node('MapRange',640,-1220)
  air.inputs['From Min'].default_value=36;air.inputs['From Max'].default_value=1620
  air.inputs['To Max'].default_value=.72
  nt.links.new(path.outputs['Ray Length'],air.inputs['Value'])
  eye=node('Math',870,-985);eye.operation='MULTIPLY'
  nt.links.new(path.outputs['Is Camera Ray'],eye.inputs[0]);nt.links.new(air.outputs[0],eye.inputs[1])
  sky=node('Emission',870,-630);sky.inputs[0].default_value=(.385,.439,.49,1)
  mix=node('MixShader',1100,-10);output.location=(1340,-10)
  nt.links.new(eye.outputs[0],mix.inputs[0]);nt.links.new(start,mix.inputs[1]);nt.links.new(sky.outputs[0],mix.inputs[2])
  nt.links.new(mix.outputs[0],output.inputs['Surface'])

def build():
 bpy.ops.wm.read_factory_settings(use_empty=True)
 s=bpy.context.scene
 s.render.engine='CYCLES'
 s.unit_settings.system='METRIC'
 s.cycles.use_denoising=True
 s.cycles.transparent_max_bounces=42;s.cycles.max_bounces=6;s.cycles.sample_clamp_indirect=4
 s.render.resolution_percentage=100
 s.render.resolution_x=1920;s.render.resolution_y=1080;s.cycles.samples=32
 s.view_settings.exposure=.17;s.view_settings.view_transform='AgX'
 s.view_settings.look='AgX - Medium High Contrast'
 # Two packed sky sources. An ordinary scene property drives both the
 # radiance mix and the sun. No embedded executable code is needed.
 s['Daylight']=1.0
 s.id_properties_ui('Daylight').update(min=0.,max=1.,soft_min=0.,soft_max=1.,
     description='0 = overcast sky, 1 = sunlit Mediterranean coast')
 def bind_daylight(target,channel,expression):
  driver=target.driver_add(channel).driver
  value=driver.variables.new();value.name='clear';value.type='SINGLE_PROP'
  value.targets[0].id_type='SCENE';value.targets[0].id=s
  value.targets[0].data_path='["Daylight"]'
  driver.expression=expression
 s.world=bpy.data.worlds.new('Haifa · changing light');s.world.use_nodes=True
 nodes=s.world.node_tree.nodes
 connect=s.world.node_tree.links.new
 direction=nodes.new('ShaderNodeTexCoord');direction.location=(-1130,0)
 blend=nodes.new('ShaderNodeMixRGB');blend.location=(-430,100);blend.label='Overcast ↔ sun'
 bind_daylight(blend.inputs[0],'default_value','clear')
 for i,(filename,yaw) in enumerate([('harbor-cloud.hdr',1.74),('harbor-day.hdr',1.58)]):
  rot=nodes.new('ShaderNodeVectorRotate');rot.rotation_type='Z_AXIS'
  rot.inputs['Angle'].default_value=-yaw;rot.location=(-870,210-380*i)
  connect(direction.outputs['Generated'],rot.inputs['Vector'])
  sky=nodes.new('ShaderNodeTexEnvironment')
  sky.image=bpy.data.images.load(str(lib/filename));sky.location=(-660,200-380*i)
  connect(rot.outputs[0],sky.inputs[0]);connect(sky.outputs[0],blend.inputs[i+1])
 bg=nodes.get('Background')
 bg.inputs[1].default_value=.68;connect(blend.outputs[0],bg.inputs[0])
 groups={}
 for k in ['campus','yard','passage','terrain','palms','shore','sea','cameras']:
  groups[k]=bpy.data.collections.new(k.title());s.collection.children.link(groups[k])
 plant_points(groups['terrain'],rows,read,world,say)
 basis=Matrix.Rotation(math.pi/2,4,'X')
 for i,r in enumerate(rows):
  if 'tiles' in r or r['name'] in ('Dry grass','Salt shrub shoots'):continue
  verts=read(r,'positionData')
  ix=faces(r).reshape(-1)
  combined=None
  if 'transforms' in r and len(verts)<=650 and r['transforms'][1]>=16*24:
   combined=linked_cover(r)
   if combined is None:continue
   verts,ix,instanceColors,instanceUV,instanceNormals=combined
   r={**r,'colorData':True}
   r.pop('tints',None)
   r.pop('transforms',None)
   r['world']=np.eye(4).ravel().tolist()
  if not np.isfinite(verts).all():raise ValueError('Non-finite vertex in '+r['name'])
  if not len(ix) or r['name'].startswith('Shingle_and_'):continue
  name=r['name']
  if name==r['group']:name=r['material'] or r['texture'] or name
  mesh=bpy.data.meshes.new(name)
  mesh.vertices.add(len(verts));mesh.vertices.foreach_set('co',verts.flatten())
  mesh.loops.add(len(ix));mesh.loops.foreach_set('vertex_index',ix)
  mesh.polygons.add(len(ix)//3);mesh.polygons.foreach_set('loop_start',np.arange(0,len(ix),3,dtype='i'))
  mesh.update(calc_edges=True)
  if 'uvData' in r:
   uv=(instanceUV if combined is not None else read(r,'uvData',2))[ix].copy()
   if r.get('flip')==False:uv[:,1]=1-uv[:,1]
   uv*=r.get('scale',[1,1])
   if r['material']=='IOLR / yard':uv=verts[ix][:,[0,2]]*.54
   layer=mesh.uv_layers.new();layer.data.foreach_set('uv',uv.flatten())
  if 'colorData' in r:
   color=np.ones((len(verts),4),dtype='f');color[:,:3]=instanceColors if combined is not None else read(r,'colorData')
   attr=mesh.color_attributes.new(name='Pigment',domain='POINT',type='FLOAT_COLOR')
   attr.data.foreach_set('color',color.flatten())
  if combined is not None and instanceNormals is not None:
   mesh.polygons.foreach_set('use_smooth',np.ones(len(ix)//3,dtype='?'))
   if len(verts)<500000:mesh.normals_split_custom_set_from_vertices(instanceNormals.tolist())
  elif combined is None and 'normalData' in r and len(verts)<80000:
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
 # The mapped ridge, contact areas and standing grass come from the same
 # instance transforms as the browser. No second distribution is added here.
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
 # Site-metric shore break derived from the live bank and reef contours.
 uv=nt.nodes.new('ShaderNodeVectorMath');uv.operation='MULTIPLY_ADD';uv.location=(-1180,-570)
 uv.inputs[1].default_value=(1/128,1/256,0);uv.inputs[2].default_value=(24/128,112/256,0)
 nt.links.new(geo.outputs['Position'],uv.inputs[0])
 water=nt.nodes.new('ShaderNodeTexImage');water.location=(-974,-570)
 water.image=bpy.data.images.load(str(out/'surf.png'),check_existing=True)
 water.image.colorspace_settings.name='Non-Color';water.extension='CLIP'
 nt.links.new(uv.outputs[0],water.inputs[0])
 channels=nt.nodes.new('ShaderNodeSeparateColor');channels.location=(-667,-680)
 nt.links.new(water.outputs[0],channels.inputs[0])
 def tint(source,color,channel,x):
  mix=nt.nodes.new('ShaderNodeMixRGB');mix.location=(x,-650)
  nt.links.new(channels.outputs[channel],mix.inputs[0]);nt.links.new(source,mix.inputs[1])
  mix.inputs[2].default_value=color
  return mix.outputs[0]
 clear=tint(foam.outputs[0],(.067,.176,.153,1),1,-90)
 crest=tint(clear,(.78,.836,.81,1),0,130)
 nt.links.new(crest,bs.inputs['Base Color'])
 def remap(key,a,b,channel,y):
  r=nt.nodes.new('ShaderNodeMapRange');r.location=(140,y)
  r.inputs['To Min'].default_value=a;r.inputs['To Max'].default_value=b
  nt.links.new(channels.outputs[channel],r.inputs['Value'])
  nt.links.new(r.outputs[0],bs.inputs[key])
 remap('Roughness',.073,.53,0,-915)
 remap('Transmission Weight',.12,.48,2,-1280)
 bs.location=(450,120);nt.nodes.get('Material Output').location=(780,120)
 mesh.materials.append(m)
 sun=bpy.data.lights.new('Cloud break','SUN');sun.color=(1,.938,.845)
 bind_daylight(sun,'energy','.59+3.42*clear')
 bind_daylight(sun,'angle','.24-.219*clear')
 ob=bpy.data.objects.new('Cloud break',sun);groups['sea'].objects.link(ob)
 ob.rotation_euler=Vector((-35.,-53.,-78.)).to_track_quat('-Z','Y').to_euler()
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
 camera('07 Delivery lane',(-63,3.26,7.7),(-20,7.8,9.4),47)
 camera('09 Strand',(25.7,2.56,-64),(13,2.8,-5),48)
 camera('10 Shoal',(26,2.1,-74),(23,-.55,-63),54)
 camera('11 Garden',(-50.6,3.41,-8.26),(-56.9,1.05,-5.1),52)
 camera('08 Arrival',(-68,3.30,-6.87),(-24,7.8,-5.3),47)
 camera('12 Service cabinet',(-53,3.369,10.85),(-51,2.7,13.38),55)
 camera('13 Fish boxes',(-14.12,3.2,-28.31),(-15.01,1.91,-26.89),55)
 camera('14 Bulkhead',(12.13,2,-4.44),(11.02,2.815,-5.26),55)
 camera('15 Entrance',(-37,4.336,-8.42),(-25,3.5,-8.49),55)
 camera('16 Hose',(-54.5,3.36,7.6),(-53.19,2.687,6.39),55)
 camera('17 Vestibule',(-29.9,4.34,-8.46),(-28,4,-8.46),55)
 camera('18 Laboratory',(-28.73,3.34,-12.22),(-26.71,3.28,-11.76),55)
 camera('19 Spalling',(11.84,2,-3.22),(11.1,1.36,-4.46),55)
 camera('20 Service doors',(3,2.67,-21),(2.41,2.18,-18.6),55)
 camera('21 Shore exit',(13.05,1.96,-12.8),(14.1,.46,-17.5),55)
 camera('22 Palms',(-63,3.32,8.1),(-48,9.14,3),55)
 camera('06 Court return',(-38,3.34,-13),(-22,5,-8),55)
 camera('23 Service lane',(-60,3.335,8.55),(-39,0,10.35),55)
 camera('24 Slip fence',(-47.7,3.38,10.74),(-46.1,2.92,14.16),52)
 camera('25 Bicycle',(-35.96,3.47,12.71),(-35.15,2.35,14.22),50)
 camera('26 Lock',(-28.60,4.35,-8.69),(-28.2,3.74,-8.465),49)
 camera('27 Optical bench',(-27.21,3.34,-13.175),(-26.28,3.157,-13.44),50)
 camera('28 Toward Carmel',(22,29,22),(-86,8,-26),52)
 camera('29 Pedestrian bridge',(-309,62,169),(-246,11,225),20)
 marine_air()
 bpy.context.view_layer.update()
 credits=bpy.data.texts.new('Sources and licences')
 for path in [lib/'CREDITS.md',root/'docs/WORLD-VEHICLES-RU.md',root/'docs/WORLD-FABRIC-RU.md',root/'docs/WORLD-BEACH-RU.md',root/'docs/WORLD-GARDEN-RU.md',root/'docs/WORLD-RIDGE-RU.md',root/'docs/WORLD-NATURE-RU.md',root/'docs/ARCH-099.md',root/'docs/COAST-099.md',root/'docs/LIGHT-099.md',root/'docs/SEA-0100.md',root/'docs/GLAZING-0100.md',root/'docs/DISTANCE-0100.md',lib/'shore-credits.md',lib/'landscapeSources.md']:
  credits.write(path.read_text(encoding='utf8')+'\n\n')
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
  s.render.resolution_percentage=100;s.cycles.samples=28
  bpy.app.handlers.render_stats.append(lambda *a:say(str(a)[:100]))
  for cam in ['09 Strand','11 Garden','10 Shoal','01 Court','04 Underneath','piers','05 Steps','rear','03 Parking','aerial','07 Delivery lane','08 Arrival']:
   if '--study' in sys.argv:
    if cam not in ['09 Strand','11 Garden','01 Court']:continue
    s.render.resolution_percentage=50;s.cycles.samples=6
   say('render',cam)
   s.camera=bpy.data.objects[cam];s.render.filepath=str(out/(cam+'.jpg'))
   bpy.ops.render.render(write_still=True)
try:
 rows=json.loads((out/'geometry.json').read_text('utf8'))
 blob=(out/'geometry.bin').read_bytes()
 if '--bake' in sys.argv:bake()
 if '--bake' not in sys.argv or '--render' in sys.argv:build()
except Exception:
 traceback.print_exc(file=log)
 raise
finally:log.close()
