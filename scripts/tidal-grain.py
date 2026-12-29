"""Seeded one-metre material sample. Red = aggregate relief, green = pore
occlusion, blue = connected fissures. No downloaded or photographic inputs."""
from pathlib import Path
import numpy as np
import cv2 as cv
n=1024
rng=np.random.default_rng(15299)
y,x=np.mgrid[0:n,0:n].astype('float32')
def field(grid):
 return cv.remap(rng.standard_normal((grid,grid)).astype('float32'),x*(grid/n),y*(grid/n),cv.INTER_CUBIC,borderMode=cv.BORDER_WRAP)
# A split grain ends on opposite edges of the same material tile.
chips=np.zeros((n,n),np.uint8)+128
holes=np.zeros_like(chips)
for target,count,diam in [(chips,4400,8.7),(holes,1290,5.2)]:
 for k in range(count):
  cx,cy=rng.uniform(0,n,2);r=.68+diam*rng.random()**2.6
  t=rng.uniform(0,2*np.pi)
  a=t+np.linspace(0,6.283,7,endpoint=False);width=r*rng.uniform(.48,1,7)
  tile=np.column_stack([cx+np.cos(a)*width,cy+np.sin(a)*width*rng.uniform(.44,1.04)]).round().astype('int32')
  color=int(rng.uniform(22,239) if target is chips else rng.uniform(82,253))
  for u in ([0,n] if cx<12 else [0,-n] if cx>n-12 else [0]):
   for v in ([0,n] if cy<12 else [0,-n] if cy>n-12 else [0]):
    cv.fillPoly(target,[tile+(u,v)],color,cv.LINE_AA)
cracks=np.zeros_like(holes)
def fracture(start,end,width,depth):
 delta=end-start
 length=np.linalg.norm(delta)
 if length<4:
  cv.line(cracks,tuple(start.astype('int32')),tuple(end.astype('int32')),int(235-30*depth),width,cv.LINE_AA);return
 mid=(start+end)*.5+np.array([-delta[1],delta[0]])*rng.normal(0,.087)
 if depth<3 and length>36 and rng.random()<.2:
  fracture(mid,mid+delta*.45+np.array([-delta[1],delta[0]])*rng.uniform(-.39,.4),1,depth+1)
 fracture(start,mid,width,depth);fracture(mid,end,max(1,width-int(rng.random()<.08)),depth)
for a,b in [((84,158),(478,473)),((478,473),(756,349)),((323,341),(210,653)),((923,897),(688,667)),((219,896),(531,768))]:
 fracture(np.array(a),np.array(b),2,0)
def blur(arr,s):
 return cv.GaussianBlur(arr.astype('float32'),(0,0),s)
red=blur(chips,.52)+field(80)*11+field(512)*13+field(1024)*9
green=blur(holes,.6)+.26*blur(holes,2)
blue=blur(cracks,.56)+.28*blur(cracks,2.6)
target=Path(__file__).resolve().parents[1]/'lab/tide/harbor/tidal-grain.webp'
cv.imwrite(str(target),np.clip(np.stack([blue,green,red],axis=2),0,255).astype('uint8'),[cv.IMWRITE_WEBP_QUALITY,89])
print(target.stat().st_size)
