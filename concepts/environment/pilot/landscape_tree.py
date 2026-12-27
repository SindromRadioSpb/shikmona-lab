"""Create an instancing LOD from the original Poly Haven Tree Small 02 (CC0).
The trunk uses vertex clustering. Leaf clusters are sampled from the source mesh
and use a cutout of the original leaf scan. Run harbor_foliage.py for the inputs.
"""
from pathlib import Path
import struct,json,io,sys,urllib.request
from PIL import Image
import numpy as np
root=Path(__file__).resolve().parents[3]
asset='island_tree_02' if '--coastal' in sys.argv else 'tree_small_02'
cache=root/'build/harbor-geodata/foliage'/asset
cache.mkdir(parents=True,exist_ok=True)
def fetch(url):
 return urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'MetrologyLab educational visualization'}),timeout=45).read()
if not (cache/'object.gltf').exists() or not (cache/(asset+'.bin')).exists() or not (cache/'textures'/(asset+'_leaves_diff_1k.jpg')).exists():
 entry=json.loads(fetch('https://api.polyhaven.com/files/'+asset))['gltf']['1k']['gltf']
 (cache/'object.gltf').write_bytes(fetch(entry['url']))
 for name,item in entry['include'].items():
  if not (name.endswith('.bin') or '_leaves_diff_' in name):continue
  path=cache/name;path.parent.mkdir(parents=True,exist_ok=True)
  if not path.is_file():path.write_bytes(fetch(item['url']))
g=json.loads((cache/'object.gltf').read_text());src=(cache/g['buffers'][0]['uri']).read_bytes()
def ar(idx):
 a=g['accessors'][idx];v=g['bufferViews'][a['bufferView']];count={'VEC3':3,'VEC2':2,'SCALAR':1}[a['type']]
 dt=np.dtype({5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']])
 return np.ndarray((a['count'],count),dt,src,v.get('byteOffset',0)+a.get('byteOffset',0),(v.get('byteStride',dt.itemsize*count),dt.itemsize))
def packed(a):
 return np.asarray(a,dtype='<f4')
geos=g['meshes'][0]['primitives']
stem=[];faces=[];start=0
for k,step in [(2,.044),(0,.082)]:
 p=geos[k];v=ar(p['attributes']['POSITION']);ids=ar(p['indices']).reshape(-1,3)
 vox,inv=np.unique(np.floor(v/step).astype('i'),return_inverse=True,axis=0)
 counts=np.bincount(inv);vertices=np.column_stack([np.bincount(inv,v[:,i])/counts for i in range(3)])
 ix=inv[ids];ix=ix[(ix[:,0]!=ix[:,1])&(ix[:,1]!=ix[:,2])&(ix[:,2]!=ix[:,0])]
 _,keep=np.unique(np.sort(ix,axis=1),axis=0,return_index=True)
 ix=ix[keep]
 stem.extend(vertices.tolist());faces.extend((ix+start).tolist());start+=len(vertices)
leafpos=ar(geos[1]['attributes']['POSITION'])[::9]
vox,inv=np.unique(np.floor(leafpos/.25).astype('i'),return_inverse=True,axis=0)
counts=np.bincount(inv);leafcenters=np.column_stack([np.bincount(inv,leafpos[:,i])/counts for i in range(3)])
rng=np.random.default_rng(226)
verts=[];uv=[];normals=[];colors=[];leafidx=[]
for (x,y,z),n in zip(leafcenters,counts):
 if n<4:continue
 # Two crossing fronds have depth even at oblique angles. Their actual positions
 # follow the measured shape; inner clusters are darker than exposed surfaces.
 for j in range(2):
  theta=rng.uniform(0,np.pi)+j*np.pi*.5;r=rng.uniform(.13,.23)*min(1,n/14+.34)
  side=np.array([np.cos(theta)*r,.025*rng.normal(),np.sin(theta)*r]);up=np.array([0.,r*1.2,r*.41*rng.normal()])
  center=np.array([x,y,z]);idx=len(verts);tile=int(rng.integers(4));a,b=tile%2,tile//2
  nl=np.array([x-.22,(y-2.7)*.85,z-.81]);nl/=max(.01,np.linalg.norm(nl))
  tint=rng.uniform(.82,1.18)*min(1.1,.69+.13*y)
  for h,w in [(0,0),(1,0),(1,1),(0,1)]:
   verts.append(center+(h*2-1)*up+(w*2-1)*side)
   uv.append(((a+.015+w*.97)/2,(b+.015+(1-h)*.97)/2))
   normals.append(nl);colors.append((tint,tint*.99,tint*.91))
  leafidx.extend((idx,idx+1,idx+2,idx,idx+2,idx+3))
atlas=Image.new('RGBA',(512,512))
tex=Image.open(cache/'textures'/(asset+'_leaves_diff_1k.jpg')).convert('RGB')
leaf_boxes=[(0,0,390,440),(434,12,792,414),(0,396,381,844),(282,403,719,751)]
if asset=='island_tree_02':
 leaf_boxes=[(0,0,168,493),(168,0,341,433),(349,0,493,390),(520,0,678,398)]
for i,b in enumerate(leaf_boxes):
 t=tex.crop(b).resize((256,256),Image.Resampling.LANCZOS);s=np.asarray(t).astype(float)
 gray=s.max(axis=-1);alpha=np.clip((gray-9)*13,0,255);lit=np.clip(s*np.array([1.21,1.26,1.32])+7,0,255)
 card=Image.fromarray(np.dstack((lit,alpha)).astype('uint8'))
 if asset=='island_tree_02':
  leaf=card.resize((45,92),Image.Resampling.LANCZOS);card=Image.new('RGBA',(256,256))
  for j in range(17):
   ang=j*137.5+i*51;rad=18+int(j*.7)**1.55
   off=(int(104+rad*np.cos(np.radians(ang))),int(81+rad*np.sin(np.radians(ang))))
   brush=leaf.rotate(ang,resample=Image.Resampling.BICUBIC,expand=True)
   card.alpha_composite(brush,dest=off)
 atlas.paste(card,(i%2*256,i//2*256))
img=io.BytesIO();atlas.save(img,format='PNG',optimize=True)
buf=bytearray();views=[];attrs=[]
def put(b,target=None):
 while len(buf)%4:buf.append(0)
 offset=len(buf);buf.extend(b)
 view=dict(buffer=0,byteOffset=offset,byteLength=len(b))
 if target:view['target']=target
 views.append(view);return len(views)-1
def acc(a,typ,ind=False,pos=False):
 a=np.asarray(a,dtype='<u2' if ind else '<f4')
 v=put(a.tobytes(),34963 if ind else 34962)
 d=dict(bufferView=v,componentType=5123 if ind else 5126,count=a.size if ind else len(a),type=typ)
 if pos:d.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
 attrs.append(d);return len(attrs)-1
stem=packed(stem);faces=np.array(faces)
n=np.zeros_like(stem);cross=np.cross(stem[faces[:,1]]-stem[faces[:,0]],stem[faces[:,2]]-stem[faces[:,0]])
for k in range(3):np.add.at(n,faces[:,k],cross)
n/=np.maximum(.0001,np.linalg.norm(n,axis=1,keepdims=True))
p1=dict(attributes=dict(POSITION=acc(stem,'VEC3',pos=True),NORMAL=acc(n,'VEC3')),indices=acc(faces,'SCALAR',True),material=0)
p2=dict(attributes=dict(POSITION=acc(verts,'VEC3',pos=True),NORMAL=acc(normals,'VEC3'),TEXCOORD_0=acc(uv,'VEC2'),COLOR_0=acc(colors,'VEC3')),indices=acc(leafidx,'SCALAR',True),material=1)
tree=dict(asset=dict(version='2.0',copyright='Poly Haven CC0; coastal vegetation LOD'),scene=0,scenes=[dict(nodes=[0,1])],nodes=[dict(mesh=0),dict(mesh=1)],meshes=[dict(name='Wood',primitives=[p1]),dict(name='Leaf_clusters',primitives=[p2])],materials=[dict(name='Bark',pbrMetallicRoughness=dict(baseColorFactor=[.118,.095,.066,1],metallicFactor=0,roughnessFactor=.91)),dict(name='Foliage',doubleSided=True,alphaMode='MASK',alphaCutoff=.36,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=.91))],textures=[dict(source=0)],images=[dict(bufferView=put(img.getvalue()),mimeType='image/png')],accessors=attrs,bufferViews=views,buffers=[dict(byteLength=len(buf))])
js=json.dumps(tree,separators=(',',':')).encode();js+=b' '*(-len(js)%4);buf+=b'\0'*(-len(buf)%4)
out=root/'lab/tide/harbor'/('coastalTree.glb' if asset=='island_tree_02' else 'landscapeTree.glb');out.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(buf)+len(js))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
print('Triangles per courtyard tree',len(faces)+len(leafidx)//3,'bytes',out.stat().st_size)
