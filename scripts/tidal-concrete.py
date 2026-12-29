"""Blender 5.3. Registered exposed face in WebGL metres, stored X, -Z, Y.
The scar outlines follow field-return from photo 152. All depths are estimates.
"""
from pathlib import Path
from math import sin,cos,pi,sqrt
import random
import bpy
from mathutils import Vector as V, geometry
root=Path(__file__).resolve().parents[1]
out=root/'authoring'/'tidal'
out.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
bpy.context.scene.unit_settings.system='METRIC'
rng=random.Random(152)
rand=rng.random
s0,s1=4.60,13.80
y0,y1=-.26,3.74
# centre along wall, vertical limits, eroded half-width, maximum depth
scars=[(4.66,.325,2.12,.040,.032),(6.897,.3,1.65,.068,.039),(8.341,1.682,2.37,.041,.027),
       (7.186,.265,.619,.245,.053),(6.046,.398,.815,.075,.026),(11.713,.47,.925,.113,.030),
       (9.77,2.55,2.84,.055,.016),(10.31,.342,.797,.073,.029)]
def clamp(x):return min(1,max(x,0))
def ramp(x):
    k=clamp(x);return k*k*(3-2*k)
def noise(s,y):
    return (sin(s*119+y*63)+sin(s*45-y*102)+cos(s*85+y*211)+sin(327*s-123*y))*.25
def evaluate(s,y):
    k=0;d=0
    for i,(x,lo,hi,r,loss) in enumerate(scars):
        if abs(s-x)>r*2 or y<lo-.14 or y>hi+.14:continue
        t=(y-lo)/(hi-lo)
        taper=ramp(t*6+.12)*ramp((1-t)*9+.08)
        center=x+sin(y*21)*.007+sin(y*12+i)*.009+(.057*(t-.5) if i>2 else 0)
        half=r*(.89+.14*sin(y*24)+.14*sin(y*63+i)+.29*noise(s,y))*taper
        erode=ramp((half-abs(s-center))/min(.024,r*.62)+.4)
        if erode>k:k=erode;d=loss*erode
    return k,d
def local(s,y,depth):
    t=2.02+depth
    return (11.9+.145*s-.98943*t,-(2.65-.98943*s-.145*t),y)
def make(name,coords,faces,uv,colours,metal):
    data=bpy.data.meshes.new(name)
    data.from_pydata(coords,[],faces);data.update()
    data.polygons.foreach_set('use_smooth',[True]*len(faces))
    tex=data.uv_layers.new(name='Field')
    for loop in data.loops:tex.data[loop.index].uv=uv[loop.vertex_index]
    ca=data.color_attributes.new(name='Patina',type='BYTE_COLOR',domain='POINT')
    for v,c in zip(ca.data,colours):v.color=(*c,1)
    mat=bpy.data.materials.new(name);mat.use_nodes=True
    nt=mat.node_tree;bs=nt.nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=.76
    bs.inputs['Metallic'].default_value=metal
    pigment=nt.nodes.new('ShaderNodeVertexColor');pigment.layer_name='Patina'
    nt.links.new(pigment.outputs[0],bs.inputs['Base Color'])
    data.materials.append(mat)
    ob=bpy.data.objects.new(name,data);bpy.context.scene.collection.objects.link(ob)
    return ob
sites=[(s0,y0),(s1,y0),(s1,y1),(s0,y1)]
for i in range(1,140):
    s=s0+(s1-s0)*i/140
    sites.extend([(s,y0),(s,y1)])
for j in range(1,80):
    y=y0+(y1-y0)*j/80
    sites.extend([(s0,y),(s1,y)])
for _ in range(2700):sites.append((s0+(s1-s0)*rand(),y0+(y1-y0)*rand()))
for x,lo,hi,r,loss in scars:
    for i in range(int((hi-lo)*max(r,.048)*10700)):
        s=x+2*r*(2*rand()-1);y=lo-.047+(hi-lo+.094)*rand()
        if s>s0+.002:sites.append((s,y))
# Additional samples at the tide line and arris.
for _ in range(1010):sites.append((4.608+rand()*9.16,.31+.38*rand()))
points,_,tri,*_=geometry.delaunay_2d_cdt([V(p) for p in sites],[],[],0,.00015)
verts=[];uv=[];cols=[]
for s,y in points:
    k,d=evaluate(s,y)
    n=noise(s,y)
    edge=ramp(min(s-s0,s1-s,y-y0,y1-y)*60)
    z=(d+.0013*n+k*.009*(rand()-.5)+.0009*sin(6*s+y*1.73))*edge
    verts.append(local(s,y,z));uv.append(((s-s0)/9.20,1-(y-y0)/4))
    # Brown-grey exposed cement, brighter broken edge and deep contact.
    pigment=1+k*(.24*n-.57)+.31*sin(k*pi)
    cols.append((pigment,pigment*(1-k*.14),pigment*(1-k*.26)))
wall=make('TidalReturn',verts,tri,uv,cols,0)
verts=[];faces=[];uv=[];cols=[]
for j,(x,lo,hi,r,d) in enumerate(scars[:3]):
    previous=None
    count=round((hi-lo)/.005)
    for k in range(count+1):
        u=k/count;y=lo+(hi-lo)*u
        mid=x+.003*sin(7.3*y)+.0015*cos(23*y)
        back=.012+.041*(1-ramp(11*min(u,1-u)))
        row=[]
        for i in range(10):
            a=i*pi/5
            rib=max(0,cos(2*pi*(y/.018+i*.091)))**2
            radius=.0096+.0018*rib+.0011*noise(y,i)+.00065*rand()
            row.append(len(verts))
            verts.append(local(mid+cos(a)*radius,y,back+sin(a)*radius))
            uv.append((i/10,y*2.26))
            dust=.46+.38*rand()+.24*sin(y*43+i)+rib*.23
            cols.append((.39*dust,.175*dust,.081*dust))
        if previous:
            for i in range(10):faces.append([previous[i-1],previous[i],row[i],row[i-1]])
        previous=row
make('SaltIron',verts,faces,uv,cols,.48)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'tidal-concrete.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'lab/tide/harbor/tidal-concrete.glb'),export_format='GLB',export_vertex_color='ACTIVE',export_yup=True)
