"""Metric shuttering atlas for Cycles from CC0 mineral and cast scans."""
from pathlib import Path
import numpy as np,cv2 as cv
p=Path(__file__).resolve().parents[1]/'lab/tide/harbor'
def source(name):
 return cv.imread(str(p/name),0).astype('f')/255
dest=p.parents[2]/'build/art'
dest.mkdir(exist_ok=True,parents=True)
cast=source('campus-cast.jpg')
mineral=source('campus-mineral.jpg')
rust=source('breakwater-corrosion.jpg')
wear=source('breakwater-cast.jpg')
def sample(img,x,y):
 return cv.remap(img,x*img.shape[1],y*img.shape[0],cv.INTER_LINEAR,borderMode=cv.BORDER_WRAP)
y,x=np.mgrid[0:1536,0:2048].astype('f')
dx=np.minimum(x%512,512-x%512);dy=np.minimum(y%384,384-y%384)
joint=np.minimum(dx,dy)
rng=np.random.default_rng(149)
coarse=sample(cast,x/807,y/687)
flake=sample(mineral,x/712,y/550)
pock=sample(cast,x/274,y/191)
wet=sample(wear,x/752,y/633)
panel=rng.uniform(.89,1.08,(4,4))[y.astype(int)//384,x.astype(int)//512]
scratch=sample(rust,x/271+coarse*.037,y/1519)-.29
dirt=np.clip((.63-flake)*2.3+.27*(coarse-.5),0,1)
run=sample(wear,x/227+.026*wet,y/1540)
oxide=np.maximum(0.,.38-run)*np.exp(-np.minimum(dx,dy)*.015)*np.clip(.48-scratch,0,1)
a=(.83+.69*(coarse-.49)+.51*(pock-.48)+.12*(wet-.29)-.17*dirt)*panel
a*=1-.32*np.exp(-joint*.96)+.087*np.exp(-np.abs(joint-3.))
a*=1-.12*np.exp(-dx*.13)-.11*np.exp(-dy*.12)
for row in range(4):
 for col in range(4):
  for u in [.09,.91]:
   for v in [.18,.82]:
    cx,cy=round((col+u)*512),round((row+v)*384)
    r=np.hypot(x[cy-12:cy+12,cx-12:cx+12]-cx,y[cy-12:cy+12,cx-12:cx+12]-cy)
    a[cy-12:cy+12,cx-12:cx+12]*=1-.32*np.exp(-r*r*.12)
rgb=a[:,:,None]*np.array([190,195,196])-oxide[:,:,None]*np.array([124,96,52])
cv.imwrite(str(dest/'shutter.jpg'),np.uint8(np.clip(rgb,15,248)),[cv.IMWRITE_JPEG_QUALITY,94])
# High frequency shell signal for Cycles. Remove low-frequency illumination
# already carried by the landscape albedo and keep the original scan scale.
def tile(file):
 a=cv.imread(str(p/file));h,w=a.shape[:2]
 return a[h//64:31*h//64,w//64:31*w//64]
grain=cv.cvtColor(tile('beach-colour.webp'),cv.COLOR_BGR2GRAY).astype('f')
detail=grain-cv.GaussianBlur(grain,(0,0),9)
cv.imwrite(str(dest/'shell-grain.png'),np.uint8(np.clip(128+detail*2.3,14,242)))
cv.imwrite(str(dest/'shell-height.png'),tile('beach-relief.jpg'))
