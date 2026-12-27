"""Cycles equivalents of the in-app LOD clusters. Scene points and sizes are
from the live terrain. A shared stem library avoids millions of Blender objects.
"""
import bpy, math, random
import numpy as np
from mathutils import Vector
from math import sin,cos,pi
V=Vector
def specimen(kind):
    gen=random.Random(8173+kind*9901);rnd=gen.random
    pos=[];colors=[];faces=[]
    def vertex(p,rgb,f=1):
        pos.append(tuple(p));colors.append((*[x*f for x in rgb],1))
        return len(pos)-1
    def stem(a,b,r,color=(.084,.059,.038)):
        # A triangular stem in a local frame, tapered to the growing tip.
        t=(b-a).normalized()
        u=t.orthogonal().normalized()
        v=t.cross(u)
        i=len(pos)
        for j in range(3):
            n=u*cos(j*2.094395)+v*sin(j*2.094395)
            vertex(a+n*r,color,.59);vertex(b+n*r*.54,color)
        for j in range(3):
            k=i+j*2;l=i+((j+1)%3)*2
            faces.append((k,l,l+1,k+1))
    def blade(root,heading,reach,height,width,tint,glow=1):
        out=V((cos(heading),sin(heading),0))
        side=V((-sin(heading),cos(heading),0))
        mid=root+out*reach*.53+V((0,0,height*.62+.01))
        i=vertex(root,tint,.41*glow)
        vertex(mid-side*width,tint,.96*glow)
        vertex(root+out*reach+V((0,0,height)),tint,1.14*glow)
        vertex(mid+side*width,tint,.86*glow)
        vertex(mid+V((0,0,width*.53)),tint,glow)
        for j in range(4):faces.append((i+j,i+(j+1)%4,i+4))
    if kind<4:
        # Interrupted clustered crowns shaped by prevailing sea wind.
        trunk=V((.06*rnd(),.015,.437))
        stem(V((0,0,0)),trunk,.025)
        for j in range(22):
            a=2.39996*j
            dest=V((.18+cos(a)*(.17+.14*rnd()),sin(a)*(.19+.15*rnd()),.45+.54*(1-j/26)**.72))
            stem(trunk,dest,.008)
            for k in range(78):
                s=2.39996*k;u=rnd()*2-1
                radial=.119+.036*rnd()
                anchor=dest+V((cos(s)*math.sqrt(1-u*u),sin(s)*math.sqrt(1-u*u),u))*radial
                blade(anchor,s,.028+.049*rnd(),.09*(rnd()-.58),.021+.024*rnd(),(.054+kind*.011,.096+kind*.016,.043),(.43+.81*rnd())*dest.z)
    elif kind<12:
        # Low evergreen and drought-stressed salt bushes.
        hue=(kind-4)*.012
        for j in range(35):
            a=j*2.39996;length=.08+.35*rnd();dx=cos(a)*length;dy=sin(a)*length
            end=V((dx,dy,.44+.6*rnd()-.4*length))
            stem(V((dx*.13,dy*.13,0)),end,.005)
            for k in range(13):
                phi=a+(1 if k%2 else -1)*(.78+.6*rnd())
                t=.26+.055*k
                base=V((dx*(.13+.87*t),dy*(.13+.87*t),end.z*t))
                c=(.085+hue,.114+.33*hue,.041) if rnd()<.83 else (.247,.167,.076)
                blade(base,phi,.065+.077*rnd(),.054+.023*rnd(),.019+.021*rnd(),c,t*(.74+.51*rnd()))
    else:
        # Fine seed heads remain separate from the woody plants.
        for i in range(44):
            phi=i*2.39996
            r=.09+.36*rnd()
            root=V((r*.29*cos(phi),r*.29*sin(phi),0))
            h=.31+.68*rnd()
            c=(.34,.223,.115) if kind in (13,15) else (.175,.147,.051)
            blade(root,phi,r*.81,h,.003+.007*rnd(),c,.74+.44*rnd())
            if i%6==0:
                tip=root+V((r*cos(phi),r*sin(phi),h))
                blade(tip,phi,.019,.082,.016,(.457,.32,.16))
    return pos,faces,colors

def plant_points(collection,rows,read,world,log):
    mats=[];kinds=[]
    for row in rows:
        if 'tiles' not in row:continue
        mats.append(world(row)@read(row,'transforms',16).reshape(-1,4,4).transpose(0,2,1))
        kinds.append(read(row,'tiles',1).ravel())
    if not mats:return
    T=np.concatenate(mats);types=np.concatenate(kinds)
    xy=T[:,[0,2,1],3].copy();xy[:,1]*=-1
    dist=np.linalg.norm(xy,axis=1)
    dims=np.linalg.norm(T[:,:3,:3],axis=1)[:,[0,2,1]]
    euler=np.zeros_like(dims)
    euler[:,2]=np.arctan2(-T[:,2,0],T[:,0,0])
    # Culling is radial from the surveyed building, never camera-specific.
    take=dist<np.select([types<4,types<8,types<12],[1550,540,315],210)
    leaf=bpy.data.materials.new('Live growth • seasonal variation')
    leaf.use_nodes=True
    nt=leaf.node_tree;bs=nt.nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=.76
    attr=nt.nodes.new('ShaderNodeVertexColor');attr.layer_name='Pigment';attr.location=(-300,280)
    nt.links.new(attr.outputs[0],bs.inputs['Base Color'])
    # Unlinked source objects are kept alive through the modifier references.
    for kind in range(16):
        select=take & (types==kind)
        if not select.any():continue
        label=['Wind tree','Evergreen','Salt bush','Straw'][kind//4]+f' {kind+1:02}'
        pos,faces,colors=specimen(kind)
        mesh=bpy.data.meshes.new(label)
        mesh.from_pydata(pos,[],faces)
        mesh.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT').data.foreach_set('color',np.asarray(colors,dtype='f').ravel())
        mesh.materials.append(leaf)
        sprig=bpy.data.objects.new(label,mesh)
        field=bpy.data.meshes.new(label+' • roots')
        count=int(select.sum())
        field.vertices.add(count)
        field.vertices.foreach_set('co',xy[select].ravel())
        for key,arr in [('Growth',dims),('Wind',euler)]:
            field.attributes.new(key,'FLOAT_VECTOR','POINT').data.foreach_set('vector',arr[select].ravel())
        field.update()
        planted=bpy.data.objects.new(label+' • distribution',field)
        planted.display_type='BOUNDS';collection.objects.link(planted)
        mod=planted.modifiers.new('Rooted on the slope','NODES')
        tree=bpy.data.node_groups.new(label,'GeometryNodeTree');mod.node_group=tree
        for io in ('INPUT','OUTPUT'):
            tree.interface.new_socket(name='Geometry',in_out=io,socket_type='NodeSocketGeometry')
        def node(name,x,y):
            n=tree.nodes.new(name);n.location=(x,y);return n
        link=tree.links.new
        inst=node('GeometryNodeInstanceOnPoints',120,240)
        link(node('NodeGroupInput',-410,310).outputs['Geometry'],inst.inputs['Points'])
        info=node('GeometryNodeObjectInfo',-410,160)
        info.inputs['Object'].default_value=sprig
        link(info.outputs['Geometry'],inst.inputs['Instance'])
        for key,slot,y in [('Growth','Scale',-300),('Wind','Rotation',-75)]:
            attr=node('GeometryNodeInputNamedAttribute',-150,y)
            attr.data_type='FLOAT_VECTOR';attr.inputs['Name'].default_value=key
            link(attr.outputs['Attribute'],inst.inputs[slot])
        link(inst.outputs['Instances'],node('NodeGroupOutput',420,220).inputs['Geometry'])
        log(label,count)
