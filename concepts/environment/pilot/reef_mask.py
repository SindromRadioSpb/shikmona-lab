"""Overhead mask of the modelled reef. Used solely for surf shading, in local metres."""
import json,struct
from pathlib import Path
import cv2,numpy as np
d=Path(__file__).resolve().parents[3]/'lab/tide/harbor';b=(d/'shore.glb').read_bytes()
n=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+n]);buf=b[28+n:]
def arr(i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];w={'SCALAR':1,'VEC3':3}[a['type']]
 t=np.dtype({5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']])
 return np.ndarray((a['count'],w),dtype=t,buffer=buf,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',t.itemsize*w),t.itemsize))
size=1024;mask=np.zeros((size,size),np.uint8)
for m in g['meshes']:
 if 'scrub'in m['name'].lower():continue
 for p in m['primitives']:
  vs=arr(p['attributes']['POSITION']);faces=arr(p['indices']).ravel().reshape(-1,3)
  px=np.round((vs[:,[0,2]]-[-80,-150])/[145,295]*size).astype('int32')
  for tri in faces:
   h=vs[tri,1].mean()
   if h>-.24:cv2.fillConvexPoly(mask,px[tri],255)
distance=cv2.distanceTransform(255-mask,cv2.DIST_L2,5)
# Store dry shelf, broad shallow-water envelope and breaking-wave edge.
near=np.exp(-distance/17);edge=np.exp(-distance/5.7)
image=np.stack((mask,255*edge,255*near),axis=2).astype('uint8')
(d/'shallows.png').write_bytes(cv2.imencode('.png',image)[1].tobytes())
