"""Bake short-range ambient occlusion into vertex colours of the HTML tour copy.
Preserve source geometry, facade text, UVs and embedded surface textures."""
import json,struct,math
from pathlib import Path
import numpy as np
from mathutils import Vector,Matrix,Quaternion
from mathutils.bvhtree import BVHTree
D=Path(__file__).resolve().parents[3]/'lab/tide'
try:
    b=(D/'assets/shikmona.glb').read_bytes()
    n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);blob=bytearray(b[28+n:])
    def array(key):
     a=j['accessors'][key];v=j['bufferViews'][a['bufferView']]
     w={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]
     dtype=np.dtype({5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']])
     ar=np.ndarray((a['count'],w),buffer=blob,dtype=dtype,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',w*dtype.itemsize),dtype.itemsize)).copy()
     return ar/np.iinfo(dtype).max if a.get('normalized') else ar
    vertices=[];triangles=[];parts=[]
    for node in j['nodes']:
     if 'mesh' not in node:continue
     rot=node.get('rotation',[0,0,0,1]);rot=Quaternion((rot[3],*rot[:3]))
     m=Matrix.LocRotScale(Vector(node.get('translation',[0,0,0])),rot,Vector(node.get('scale',[1,1,1])))
     for prim in j['meshes'][node['mesh']]['primitives']:
      att=prim['attributes'];vs=[m@Vector(tuple(p)) for p in array(att['POSITION'])]
      ns=[(rot@Vector(tuple(p))).normalized() for p in array(att['NORMAL'])]
      idx=array(prim['indices']).astype(np.int64).ravel().reshape(-1,3)+len(vertices)
      triangles.extend(idx.tolist());vertices.extend(vs);parts.append((prim,vs,ns))
    tree=BVHTree.FromPolygons(vertices,triangles,all_triangles=True)
    rays=[]
    for i in range(32):
     r=math.sqrt((i+.5)/32);a=i*2.39996323
     rays.append(Vector((r*math.cos(a),r*math.sin(a),math.sqrt(1-r*r))))
    memo={}
    for prim,vs,ns in parts:
     att=prim['attributes'];color=array(att['COLOR_0'])[:,:3] if 'COLOR_0' in att else np.ones((len(vs),3))
     for i,(p,norm) in enumerate(zip(vs,ns)):
      key=tuple(round(x,3) for x in (*p,*norm))
      if key not in memo:
       basis=norm.to_track_quat('Z','Y');origin=p+norm*.028
       occ=0
       for ray in rays:
        hit=tree.ray_cast(origin,basis@ray,4.0)[3]
        if hit is not None:occ+=(1.-hit/4.)**1.3
       memo[key]=max(.43,1.-occ*.92/len(rays))
      color[i]*=memo[key]
     while len(blob)%4:blob.append(0)
     data=np.clip(color,0,1).astype('<f4').tobytes();offset=len(blob);blob.extend(data)
     vi=len(j['bufferViews']);j['bufferViews'].append(dict(buffer=0,byteOffset=offset,byteLength=len(data),target=34962))
     att['COLOR_0']=len(j['accessors']);j['accessors'].append(dict(bufferView=vi,componentType=5126,count=len(vs),type='VEC3'))
    j['buffers'][0]['byteLength']=len(blob)
    js=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode('utf8');js+=b' '*(-len(js)%4)
    total=28+len(js)+len(blob)
    (D/'harbor/campus.glb').write_bytes(struct.pack('<III',0x46546c67,2,total)+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(blob),0x004e4942)+blob)
    print(len(memo),'ambient visibility samples')
except Exception:
    import traceback
    (D.parents[1]/'build/harbor-ao-error.log').write_text(traceback.format_exc(),'utf8')
    raise
