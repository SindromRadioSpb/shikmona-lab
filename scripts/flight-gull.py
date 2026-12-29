"""Editable gliding gull with three articulated wing poses. Metres in X, height, forward Z."""
from pathlib import Path
import bpy
from math import pi,sin,cos
from mathutils import Vector
from mathutils import Matrix
root=Path(__file__).resolve().parents[1]
dest=root/'authoring'/'flight';dest.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
bpy.context.scene.unit_settings.system='METRIC'
points=[];faces=[];colors=[];wing=[]
def vert(p,c,mobile=False):
 points.append(Vector(p));colors.append((*c,1));wing.append(mobile);return len(points)-1
def pigment(tint,v):
 return tuple(x*v for x in tint)
white=(.79,.79,.73);grey=(.324,.369,.402);black=(.031,.032,.033);beak=(.81,.48,.102)
def spindle(profile,n,tint):
 prev=[]
 for z,y,w,h in profile:
  ring=[]
  for i in range(n):
   u=i*pi*2/n
   color=tint if not callable(tint) else tint(z,u)
   ring.append(vert((w*cos(u),y+h*sin(u),z),color))
  if prev:
   for i in range(n):faces.append([prev[i-1],prev[i],ring[i],ring[i-1]])
  else:faces.append(ring[::-1])
  prev=ring
 faces.append(ring)
def plumage(z,angle):
 tone=grey if z<.07 and sin(angle)>.33 else white
 return pigment(tone,.92+.08*sin(angle))
spindle([(-.247,.016,.007,.006),(-.18,.005,.042,.034),(-.109,.0,.062,.051),(-.037,-.006,.072,.066),(.029,-.007,.075,.07),(.102,.002,.063,.059),(.148,.013,.043,.044),(.183,.039,.041,.043),(.213,.043,.041,.041),(.237,.038,.026,.028),(.242,.036,.006,.009)],14,plumage)
spindle([(.222,.037,.019,.017),(.254,.036,.012,.011),(.281,.036,.008,.008),(.296,.032,.004,.006),(.301,.028,.001,.001)],8,beak)
for side in (-1,1):
 start=len(points)
 spindle([(.204,.05,.001,.001),(.21,.05,.0047,.0053),(.216,.05,.001,.001)],6,black)
 for p in points[start:]:p.x+=side*.039
# Airfoil swept back towards the wrist, with a shallow gull-wing dihedral.
profile=[(.038,.023,.091,-.13),(.09,.028,.089,-.135),(.184,.048,.068,-.134),(.274,.069,.04,-.141),
 (.35,.06,.061,-.123),(.418,.047,.079,-.111),(.493,.025,.057,-.105),(.564,.016,.015,-.106),(.631,.022,-.04,-.102),(.665,.031,-.097,-.101)]
def airfoil(x):
 for a,b in zip(profile,profile[1:]):
  if a[0]<=x<=b[0]:
   t=(x-a[0])/(b[0]-a[0]);return [q*(1-t)+r*t for q,r in zip(a,b)]
 return profile[-1]
for sign in [-1,1]:
 prev=[]
 for x,y,front,rear in profile:
  ring=[]
  for k in range(14):
   u=k*2*pi/14
   chord=(front-rear)/2
   pigmentWing=black if x>.54 else grey if sin(u)>=0 else white
   ring.append(vert((sign*x,y+chord*(.13*sin(u)+.045*(1-cos(u)**2)),(front+rear)/2+chord*cos(u)),pigmentWing,True))
  if prev:
   for j in range(14):
    f=[prev[j-1],prev[j],ring[j],ring[j-1]]
    faces.append(f[::-1] if sign>0 else f)
  prev=ring
 # Individual overlapping secondaries and dark primary tips.
 for j in range(23):
  x=.079+j*.0232
  _,y,front,rear=airfoil(x)
  extent=.034+.045*max(0,(x-.41)/.24)
  swept=max(.002,(x-.33)*.25)
  prev=[]
  for t,w in [(0,.017),(.62,.015),(.90,.012),(1,.001)]:
   pair=[]
   for side in [-1,1]:
    px=min(.665,x+swept*t+w*side)
    _,yy,_,edge=airfoil(px)
    color=black if j>=19 else grey
    if (j<19 and t>.83) or (j>=19 and t>.92):color=white
    pair.append(vert((sign*px,yy-.003*t-.002*side,edge+.019-t*extent),pigment(color,1 if side==1 else .84),True))
   if prev:faces.append([*prev,*pair[::-1]][::sign])
   prev=pair
for k in range(-5,6):
 prev=[]
 for t,w in [(0,.009),(.83,.014),(1,.008)]:
  pair=[vert((k*(.008+.008*t)+side*w,.013+.017*t-.006*(k/5)**2,-.14-.161*t+.022*t*(k/5)**2),pigment(white,1 if side>0 else .84)) for side in [-1,1]]
  if prev:faces.append([*prev,*pair[::-1]])
  prev=pair
def axes(p):return (p.x,-p.z,p.y)
mesh=bpy.data.meshes.new('Gull');mesh.from_pydata(list(map(axes,points)),[],faces);mesh.update()
mesh.polygons.foreach_set('use_smooth',[True]*len(faces))
color=mesh.color_attributes.new(name='Plumage',type='BYTE_COLOR',domain='POINT')
for item,c in zip(color.data,colors):item.color=c
mat=bpy.data.materials.new('Mantle and flight feathers');mat.use_nodes=True
nt=mat.node_tree;bs=nt.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=.86
node=nt.nodes.new('ShaderNodeVertexColor');node.layer_name='Plumage';nt.links.new(node.outputs[0],bs.inputs[0])
mesh.materials.append(mat)
bird=bpy.data.objects.new('Gull',mesh);bpy.context.scene.collection.objects.link(bird)
bird.shape_key_add(name='Glide')
for label,shoulder,wrist in [('Lift',.91,-.61),('Push',-.68,.38),('Fold',.27,-.83)]:
 key=bird.shape_key_add(name=label)
 for i,p in enumerate(points):
  if not wing[i]:continue
  sign=1 if p.x>0 else -1
  q=p.copy()
  for pivot,angle in [(.39,wrist),(.055,shoulder)]:
   if abs(p.x)<pivot:continue
   axis=Vector((sign*pivot,airfoil(pivot)[1],0))
   q=axis+Matrix.Rotation(sign*angle,3,'Z')@(q-axis)
  key.data[i].co=axes(q)
bpy.ops.wm.save_as_mainfile(filepath=str(dest/'gull.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'lab/tide/harbor/gull.glb'),export_format='GLB',export_vertex_color='ACTIVE',export_morph=True,export_yup=True)
