"""Bake a local spatial field for the distant neighbourhoods, pure CPU.
R = building occlusion on the ground; G = pavement; B = habitat.
Source: existing OSM footprints/streets and the local DEM. No colour photo
is sampled. The light is the day direction used by marineLight.ts.
Dependencies: Python, NumPy and OpenCV.
"""
import json
from pathlib import Path
import cv2
import numpy as np

harbor = Path(__file__).resolve().parents[1]/'lab/tide/harbor'
read = lambda name: json.loads((harbor/name).read_text(encoding='utf8'))
city,geo = read('landscapeCity.json'),read('geography.json')
origin = np.array([-1640.,-1170.])
N = 2048
rng = np.random.default_rng(85041)
def screen(points):
    return np.rint(np.asarray(points)-origin).astype('int32')

# A projected volume, not a dark blob centred on a roof. Take the convex
# sweep of each wall separately to preserve inner courtyards and setbacks.
a = np.deg2rad(38)
sun = np.array([35*np.cos(a)+53*np.sin(a),35*np.sin(a)-53*np.cos(a)])
shadow = np.zeros((N,N),dtype='uint8')
paving = np.zeros_like(shadow)
for h,key,polygon in city:
    pts = screen(polygon)
    if (pts.max(axis=0)<-100).any() or (pts.min(axis=0)>N+100).any():
        continue
    cast=screen(np.array(polygon)-sun*(h/78))
    cv2.fillPoly(shadow,[pts],255)
    for j in range(len(pts)):
        cv2.fillConvexPoly(shadow,np.array([pts[j-1],pts[j],cast[j],cast[j-1]]),239)
    # Ground preparation at the margins of the blocks. Orientation follows
    # the mapped polygon. Number of spaces/entrances is not known.
    cv2.fillPoly(paving,[pts],113)
    cv2.polylines(paving,[pts],True,108+key%48,4+key%9)
    j=np.argmax(np.linalg.norm(pts-np.roll(pts,1,axis=0),axis=1))
    p,q=pts[j-1],pts[j]
    if np.linalg.norm(p-q)>16:
        cv2.line(paving,p,q,144+key%33,10+key%15)
for w,line in geo['roads']:
    if w<3:continue
    pts=screen(line)
    cv2.polylines(paving,[pts],False,155,int(w+3.1))
    cv2.polylines(paving,[pts],False,229,int(w))
shadow=cv2.GaussianBlur(shadow,(5,5),.8)
paving=cv2.GaussianBlur(paving,(5,5),.64)

# Multi-scale drainage, dry rocky patches and wind bands in the same
# physical projection. Each octave is sampled once across the whole site.
y,x=np.mgrid[:N,:N].astype('float32')
terrain=np.reshape(np.array(geo['terrain'],dtype='float32'),(geo['depth'],geo['width']))*.1
dem=cv2.remap(terrain,(x+origin[0]-geo['x0']).astype('float32')/geo['step'],
              (y+origin[1]-geo['z0']).astype('float32')/geo['step'],cv2.INTER_CUBIC)
def noise(size):
    return cv2.resize(rng.standard_normal((size,size),dtype='float32'),(N,N),interpolation=cv2.INTER_CUBIC)
low=cv2.GaussianBlur(dem,(0,0),16)
gradient=np.hypot(*np.gradient(dem))
erosion=np.clip((dem-low)*.48,-1.,1.)
rough=noise(382)
broad=noise(21)
brush=125 + (39*broad+noise(53)*25+noise(136)*19+rough*18+noise(761)*11)
brush+=np.clip(gradient*90,-40,40)+erosion*35
shade=terrain.min()
habitat=np.clip(brush,3,252).astype('uint8')
data=cv2.merge((habitat,paving,shadow))
for name,dim,quality in [('distant-district',N,94),('distant-district-small',1024,92)]:
    path=harbor/(name+'.webp')
    tile=data if dim==N else cv2.resize(data,(dim,dim),interpolation=cv2.INTER_AREA)
    success,encoded=cv2.imencode('.webp',tile,[cv2.IMWRITE_WEBP_QUALITY,quality])
    assert success
    path.write_bytes(encoded.tobytes())
    print(path.name,path.stat().st_size)
