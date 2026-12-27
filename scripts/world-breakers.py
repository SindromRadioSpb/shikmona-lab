"""Build a Cycles foam and turbidity field from the in-app rocky foreshore.
Coordinates are site metres, x=-24..104, z=-144..112. No camera projection.
"""
from pathlib import Path
import numpy as np, cv2 as cv, json
folder=Path(__file__).resolve().parents[1]/'build/art'
rows=json.loads((folder/'geometry.json').read_text(encoding='utf8'))
blob=(folder/'geometry.bin').read_bytes()
w,h=2048,4096
raster=np.full((h,w),255,np.uint8)
def read(r,k,n=3,dtype='f'):
 at,count=r[k]
 return np.frombuffer(blob,dtype=dtype,count=count,offset=at).reshape(-1,n)
def segments(tri):
 # Intersect triangle edges with mean sea level. Distance to the resulting
 # polylines is used on both sides of the instantaneous swash.
 delta=tri[:,:,1]-.032
 cross=(delta.max(1)>0)&(delta.min(1)<=0)
 if not cross.any():return
 values=delta[cross]
 verts=tri[cross][:,:,[0,2]]
 nxt=np.roll(verts,1,axis=1)
 previous=np.roll(values,1,axis=1)
 keep=(values>0)!=(previous>0)
 f=values[keep]/(values[keep]-previous[keep])
 xy=verts[keep]*(1-f[:,None])+nxt[keep]*f[:,None]
 paths=np.rint((xy+[24,144])*16).astype('i').reshape(-1,2,2)
 cv.polylines(raster,list(paths),False,0,1)
for r in rows:
 if r['texture']!='landscapeGround.jpg' and not (r['group']=='shore' and r['texture'] in ['shore-kurkar.jpg','rock_face_03-diff.jpg']):continue
 m=np.array(r['world'],dtype='f').reshape(4,4).T
 if 'transforms' in r:m=m@read(r,'transforms',16).reshape(-1,4,4).transpose(0,2,1)
 v=read(r,'positionData')
 ix=read(r,'faces',3,'i') if 'faces' in r else np.arange(len(v)).reshape(-1,3)
 for mat in m.reshape(-1,4,4):
  points=v@mat[:3,:3].T+mat[:3,3]
  segments(points[ix])
assert np.count_nonzero(raster==0)>950
dist=cv.distanceTransform(raster,cv.DIST_L2,5)/16
rng=np.random.default_rng(392)
def swell(scale):
 return cv.resize(rng.standard_normal((h//scale,w//scale),dtype='f'),(w,h),interpolation=cv.INTER_CUBIC)
deep=swell(45)
swirl=swell(13)
bubble=swell(2)
d=np.maximum(.0,dist+.25*deep+.07*swirl+.045*bubble)
tongue=np.exp(-((d-.33)*1.79)**2)+.66*np.exp(-((d-2.4)*1.51)**2)
wash=np.exp(-d*.46)
density=np.clip(.71*tongue+.73*wash+.45*swirl+.18*deep+.32*bubble-.32,0,1)*np.exp(-d*.26)
glints=np.clip(.16+.64*density+.19*bubble,0,1)*np.exp(-d*1.05)
channels=[np.clip(density+glints,0,1),np.exp(-dist*.17),np.exp(-dist*.88)]
# Confine the optical correction to a gentle border on the finite plate.
margin=np.minimum(np.sin(np.linspace(0,np.pi,w))[None,:],np.sin(np.linspace(0,np.pi,h))[:,None])
f=np.clip(margin*16,0,1).astype('f')
out=np.dstack([np.uint8(k*255*f) for k in reversed(channels)])
cv.imwrite(str(folder/'surf.png'),out)
print('Foam',int((raster==0).sum()),'contour samples')
